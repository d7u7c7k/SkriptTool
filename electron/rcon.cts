/**
 * Minecraft 서버 RCON 클라이언트 (순수 Node `net` 기반).
 *
 * 외부 패키지를 쓰지 않고 Source RCON 패킷을 직접 주고받습니다.
 * 패킷 인코딩·디코딩 규칙은 electron/rconProtocol.cts 에 있고, 이 파일은
 *   연결 → 인증(type 3) → 명령(type 2) → 응답 수집(type 0) → 종료
 * 순서만 맡습니다.
 *
 * 왜 main 프로세스에 두는가
 *  - 렌더러에는 Node 소켓이 없고, 서버 비밀번호를 렌더러 상태에 오래 두지 않으려고
 *    인증은 userData 에 safeStorage 로 저장한 값을 main 이 직접 읽어 씁니다.
 */
import net from "node:net";
import {
  RCON_TYPE_AUTH,
  RCON_TYPE_COMMAND,
  buildReloadCommand,
  encodeRconPacket,
  formatRconResponse,
  isAuthFailure,
  isAuthSuccess,
  takeRconPackets,
  type RconPacket
} from "./rconProtocol.cjs";

export type RconCommandResult = {
  ok: boolean;
  /** 실제로 보낸 명령 (화면 표시용) */
  command: string;
  /** 서버가 돌려준 본문 (색상 코드 제거·길이 제한) */
  response: string;
  /** 실패했을 때 이유 (한국어) */
  message?: string;
  /** 요청을 시작한 뒤 응답까지 걸린 시간(ms) */
  elapsedMs?: number;
};

/** 응답이 끊기지 않았는지 확인하려고 잠깐 더 기다리는 시간 */
const RESPONSE_IDLE_MS = 80;
const DEFAULT_TIMEOUT_MS = 5000;

function errorText(error: unknown): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return typeof error === "string" && error.trim() ? error : "알 수 없는 오류가 발생했습니다.";
}

type PendingRequest = {
  id: number;
  resolve: (packets: RconPacket[]) => void;
  reject: (error: Error) => void;
  timer: NodeJS.Timeout;
  idle: NodeJS.Timeout | null;
  packets: RconPacket[];
};

/** 서버가 응답을 안 보낼 때(인증 실패·방화벽) 걸리는 시간을 제한합니다. */
class RconSession {
  private socket: net.Socket | null = null;
  private buffer: Buffer<ArrayBufferLike> = Buffer.alloc(0);
  private nextId = 1;
  private pending: PendingRequest | null = null;

  constructor(
    private readonly host: string,
    private readonly port: number,
    private readonly timeoutMs: number
  ) {}

  connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      const socket = net.createConnection({ host: this.host, port: this.port });
      this.socket = socket;
      const connectTimer = setTimeout(() => {
        socket.destroy();
        reject(new Error(`${this.host}:${this.port} 에 연결하지 못했습니다. (시간 초과)`));
      }, this.timeoutMs);

      socket.once("connect", () => {
        clearTimeout(connectTimer);
        resolve();
      });
      socket.once("error", (error) => {
        clearTimeout(connectTimer);
        reject(
          new Error(
            `${this.host}:${this.port} 에 연결하지 못했습니다: ${errorText(error)} — 서버가 켜져 있고 enable-rcon=true 인지 확인해 주세요.`
          )
        );
      });
      // 연결 뒤에 나는 오류(서버 종료·EPIPE 등)로 프로세스가 죽지 않게 받아 두되,
      // 기다리는 요청이 있으면 실패로 돌려줍니다. (그냥 삼키면 응답 없음이 '성공'이 됩니다)
      socket.on("error", (error) => {
        const pending = this.pending;
        if (!pending) {
          return;
        }
        this.pending = null;
        clearTimeout(pending.timer);
        if (pending.idle) {
          clearTimeout(pending.idle);
          pending.idle = null;
        }
        pending.reject(new Error(`${this.host}:${this.port} RCON 연결이 끊겼습니다: ${errorText(error)}`));
      });
      socket.on("data", (chunk) => this.handleData(chunk));
      socket.on("close", () => {
        const pending = this.pending;
        if (!pending) {
          return;
        }
        this.pending = null;
        clearTimeout(pending.timer);
        if (pending.idle) {
          clearTimeout(pending.idle);
        }
        pending.resolve(pending.packets);
      });
    });
  }

  private settle(packets: RconPacket[]) {
    const pending = this.pending;
    if (!pending) {
      return;
    }
    this.pending = null;
    clearTimeout(pending.timer);
    if (pending.idle) {
      clearTimeout(pending.idle);
      pending.idle = null;
    }
    pending.resolve(packets);
  }

  private handleData(chunk: Buffer) {
    this.buffer = Buffer.concat([this.buffer, chunk]);
    let parsed: { packets: RconPacket[]; rest: Buffer };
    try {
      parsed = takeRconPackets(this.buffer);
    } catch (error) {
      this.buffer = Buffer.alloc(0);
      const pending = this.pending;
      if (pending) {
        this.pending = null;
        clearTimeout(pending.timer);
        pending.reject(new Error(errorText(error)));
      }
      return;
    }
    this.buffer = parsed.rest;
    if (parsed.packets.length === 0) {
      return;
    }
    const pending = this.pending;
    if (!pending) {
      return;
    }
    // 서버가 응답을 여러 패킷으로 나눠 보낼 때 이어지는 조각은 id 0 으로 옵니다.
    pending.packets.push(...parsed.packets);
    if (pending.idle) {
      clearTimeout(pending.idle);
    }
    // 마지막 패킷 뒤에 조각이 더 올 수 있으니 잠깐 기다린 뒤 확정합니다.
    pending.idle = setTimeout(() => this.settle(pending.packets), RESPONSE_IDLE_MS);
  }

  send(type: number, body: string): Promise<{ id: number; packets: RconPacket[] }> {
    const socket = this.socket;
    if (!socket || socket.destroyed) {
      return Promise.reject(new Error("RCON 연결이 닫혀 있습니다."));
    }
    if (this.pending) {
      return Promise.reject(new Error("앞선 RCON 요청이 아직 끝나지 않았습니다."));
    }
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        // 패킷이 하나도 오지 않았다면 인증 실패가 아니라 '응답 없음'입니다.
        // (방화벽·잘못된 포트·멈춘 서버) 그대로 성공으로 넘기면 빈 응답이 성공처럼 보입니다.
        const pending = this.pending;
        if (pending && pending.packets.length === 0) {
          this.pending = null;
          clearTimeout(pending.timer);
          pending.reject(
            new Error(
              `${this.host}:${this.port} RCON 응답이 없습니다. (${this.timeoutMs}ms) 포트가 열려 있는지, 서버가 켜져 있는지 확인해 주세요.`
            )
          );
          return;
        }
        this.settle(this.pending?.packets ?? []);
      }, this.timeoutMs);
      this.pending = {
        id,
        resolve: (packets) => resolve({ id, packets }),
        reject,
        timer,
        idle: null,
        packets: []
      };
      socket.write(encodeRconPacket(id, type, body));
    });
  }

  close() {
    const pending = this.pending;
    if (pending) {
      this.pending = null;
      clearTimeout(pending.timer);
      if (pending.idle) {
        clearTimeout(pending.idle);
        pending.idle = null;
      }
    }
    this.socket?.destroy();
    this.socket = null;
  }
}

/**
 * RCON 서버에 붙어 인증하고, 명령을 보낸 뒤 응답을 돌려줍니다.
 * 인증에 실패하면 명령은 보내지 않습니다.
 */
export async function runRconCommand(options: {
  host: string;
  port: number;
  password: string;
  command: string;
  timeoutMs?: number;
}): Promise<RconCommandResult> {
  const startedAt = Date.now();
  const session = new RconSession(options.host, options.port, options.timeoutMs ?? DEFAULT_TIMEOUT_MS);
  try {
    await session.connect();
    const auth = await session.send(RCON_TYPE_AUTH, options.password);
    const authFailure = auth.packets.some((packet) => isAuthFailure(packet));
    const authOk = auth.packets.some((packet) => isAuthSuccess(packet, auth.id));
    if (authFailure || !authOk) {
      return {
        ok: false,
        command: options.command,
        response: "",
        message:
          "RCON 인증에 실패했습니다. server.properties 의 rcon.password 와 같은 비밀번호인지 확인해 주세요.",
        elapsedMs: Date.now() - startedAt
      };
    }
    if (!options.command.trim()) {
      return { ok: true, command: "", response: "인증 성공", elapsedMs: Date.now() - startedAt };
    }
    const reply = await session.send(RCON_TYPE_COMMAND, options.command);
    // 나뉘어 온 응답 조각은 그대로 이어 붙입니다(조각 사이에 줄바꿈을 넣지 않습니다).
    const response = formatRconResponse(reply.packets.map((packet) => packet.body).join(""));
    return { ok: true, command: options.command, response, elapsedMs: Date.now() - startedAt };
  } catch (error) {
    return {
      ok: false,
      command: options.command,
      response: "",
      message: errorText(error),
      elapsedMs: Date.now() - startedAt
    };
  } finally {
    session.close();
  }
}

/** 연결·인증만 확인하고 `list` 로 응답까지 받아 봅니다. (읽기 전용) */
export async function testRconConnection(options: {
  host: string;
  port: number;
  password: string;
}): Promise<RconCommandResult> {
  const result = await runRconCommand({ ...options, command: "list" });
  if (!result.ok) {
    return result;
  }
  return {
    ...result,
    response: result.response || "연결·인증 성공",
    message: "연결과 인증이 정상입니다."
  };
}

/** 파일 하나를 `sk reload` 로 다시 읽게 합니다. 이름이 없으면 전체 리로드입니다. */
export async function reloadSkript(options: {
  host: string;
  port: number;
  password: string;
  scriptPath?: string | null;
}): Promise<RconCommandResult> {
  return runRconCommand({
    host: options.host,
    port: options.port,
    password: options.password,
    command: buildReloadCommand(options.scriptPath ?? null)
  });
}
