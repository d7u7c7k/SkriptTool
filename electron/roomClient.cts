/**
 * 원격 방 참가자(B·C컴) — 호스트가 연 방에 HTTP 로 붙어 파일을 읽고 씁니다.
 *
 * - 외부 패키지 없이 Node 표준 `http`/`https` 만 씁니다(터널 주소는 https).
 * - 파일 작업은 그대로 HTTP 요청이고, 다른 참가자의 변경은 롱폴링으로 받아
 *   `startWatching` 의 콜백(→ main → 렌더러)으로 넘깁니다.
 * - 세션 토큰은 메모리에만 둡니다. 앱을 끄면 사라집니다.
 */
import http from "node:http";
import https from "node:https";
import { Buffer } from "node:buffer";
import { decodeRoomCode, formatRoomAddress, normalizeNickname, type RoomAddress, type RoomPermission } from "./roomProtocol.cjs";

export type RoomSelf = {
  id: string;
  nickname: string;
  permission: RoomPermission;
  joinedAt: string;
};

export type RoomParticipantInfo = {
  id: string;
  nickname: string;
  permission: RoomPermission;
  joinedAt: string;
  lastSeen: string;
  isHost: boolean;
};

export type RoomEventDto = {
  seq: number;
  type: string;
  at: string;
  by?: string;
  nickname?: string;
  path?: string;
  from?: string;
  to?: string;
  permission?: RoomPermission;
  participants?: RoomParticipantInfo[];
  message?: string;
};

export type RoomSnapshotDto = {
  room: { id: string; name: string; rootName: string };
  self: RoomSelf;
  entries: string[];
  config: string | null;
  participants: RoomParticipantInfo[];
};

export type RoomJoinResult =
  | ({ ok: true; address: RoomAddress; code: string } & RoomSnapshotDto)
  | { ok: false; message: string };

type RequestOptions = {
  method: "GET" | "POST" | "PUT";
  path: string;
  body?: unknown;
  token?: string;
  timeoutMs?: number;
};

type RawResponse = { status: number; json: Record<string, unknown> };

const DEFAULT_TIMEOUT_MS = 8_000;

/**
 * trycloudflare 임시 주소는 방이 막 열린 직후 DNS 전파가 늦어 ENOTFOUND/EAI_AGAIN 이
 * 잠깐 납니다. 입장 요청은 이 오류일 때만 2초 간격으로 최대 4회 다시 시도합니다.
 * (최초 1회 + 재시도 4회, 실패로 끝날 때까지 약 8초 대기)
 */
export const JOIN_DNS_RETRY_COUNT = 4;
export const JOIN_DNS_RETRY_DELAY_MS = 2_000;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** DNS 가 아직 주소를 못 찾은 경우(전파 지연)인지 — 이 오류만 다시 시도합니다. */
function isDnsLookupError(error: unknown): boolean {
  const code = (error as NodeJS.ErrnoException)?.code ?? "";
  return code === "ENOTFOUND" || code === "EAI_AGAIN";
}

/** 네트워크 오류를 화면에 그대로 보여 줄 수 있는 문장으로 바꿉니다. */
function describeNetworkError(error: unknown, address: RoomAddress): string {
  const code = (error as NodeJS.ErrnoException)?.code ?? "";
  const target = formatRoomAddress(address);
  switch (code) {
    case "ECONNREFUSED":
      return `방에 연결하지 못했습니다 (${target}). 호스트 컴퓨터에서 방이 열려 있는지, 주소·포트가 맞는지 확인해 주세요.`;
    case "ENOTFOUND":
    case "EAI_AGAIN":
      return `주소를 찾지 못했습니다 (${target}). 방 코드의 주소를 다시 확인해 주세요.`;
    case "ETIMEDOUT":
    case "ETIMEDOUT_":
      return `응답이 없습니다 (${target}). 같은 와이파이인지, 방화벽이 막고 있지 않은지 확인해 주세요.`;
    case "ECONNRESET":
      return `연결이 끊겼습니다 (${target}). 방장이 방을 닫았거나 네트워크가 끊겼을 수 있습니다.`;
    default: {
      const message = error instanceof Error ? error.message : String(error ?? "");
      if (/timeout/i.test(message)) {
        return `응답이 없습니다 (${target}). 호스트 컴퓨터와 같은 네트워크인지 확인해 주세요.`;
      }
      return `방에 연결하지 못했습니다 (${target}). ${message}`.trim();
    }
  }
}

export class RoomClient {
  private address: RoomAddress | null = null;
  private token: string | null = null;
  private roomId: string | null = null;
  private roomName = "";
  private rootName = "";
  private self: RoomSelf | null = null;
  private code = "";
  private since = 0;
  private watching = false;
  private watchGeneration = 0;

  get connected(): boolean {
    return Boolean(this.token && this.address && this.self);
  }

  get session(): RoomSelf | null {
    return this.self;
  }

  /** 방 상태 (화면 표시용) */
  state(): {
    connected: boolean;
    roomId: string | null;
    roomName: string;
    rootName: string;
    code: string;
    address: string | null;
    nickname: string;
    permission: RoomPermission;
  } {
    return {
      connected: this.connected,
      roomId: this.roomId,
      roomName: this.roomName,
      rootName: this.rootName,
      code: this.code,
      address: this.address ? formatRoomAddress(this.address) : null,
      nickname: this.self?.nickname ?? "",
      permission: this.self?.permission ?? "read"
    };
  }

  /**
   * 방 코드 + 비밀번호로 입장합니다.
   * 코드에 담긴 방 식별자와 서버의 방이 다르면(방을 다시 연 경우) 옛 코드로 들어오지 못하게 막습니다.
   * 주소를 아직 찾지 못한 경우(ENOTFOUND·EAI_AGAIN)에는 2초 간격으로 최대 4회 자동 재시도합니다.
   */
  async join(input: { code: string; password: string; nickname: string; timeoutMs?: number }): Promise<RoomJoinResult> {
    const decoded = decodeRoomCode(input.code);
    if (!decoded.ok) {
      return { ok: false, message: decoded.message };
    }
    if (typeof input.password !== "string" || !input.password) {
      return { ok: false, message: "방 비밀번호를 입력해 주세요." };
    }
    this.address = decoded.address;
    let response: RawResponse | null = null;
    let failure: unknown = null;
    for (let attempt = 0; attempt <= JOIN_DNS_RETRY_COUNT; attempt += 1) {
      try {
        response = await this.request({
          method: "POST",
          path: "/api/join",
          body: { password: input.password, nickname: normalizeNickname(input.nickname, "참가자") },
          timeoutMs: input.timeoutMs ?? DEFAULT_TIMEOUT_MS
        });
        break;
      } catch (error) {
        failure = error;
        // DNS 전파 지연(ENOTFOUND·EAI_AGAIN)만 잠시 기다렸다가 다시 시도합니다.
        if (!isDnsLookupError(error) || attempt >= JOIN_DNS_RETRY_COUNT) {
          break;
        }
        await sleep(JOIN_DNS_RETRY_DELAY_MS);
      }
    }
    if (!response) {
      this.address = null;
      return { ok: false, message: describeNetworkError(failure, decoded.address) };
    }

    if (response.status !== 200 || response.json.ok !== true) {
      const message = typeof response.json.message === "string" ? response.json.message : "방에 들어가지 못했습니다.";
      // 실패하면 주소만 남기지 않고 초기화합니다.
      this.address = null;
      return { ok: false, message };
    }

    const room = (response.json.room ?? {}) as { id?: string; name?: string; rootName?: string };
    if (decoded.payload.r && room.id && decoded.payload.r !== room.id) {
      this.address = null;
      return {
        ok: false,
        message: "이 방 코드는 지난 방의 코드입니다. 방장에게 새 방 코드를 받아 주세요."
      };
    }

    this.token = String(response.json.token ?? "");
    this.roomId = room.id ?? null;
    this.roomName = room.name ?? "원격 방";
    this.rootName = room.rootName ?? "공유 폴더";
    this.self = (response.json.self ?? null) as RoomSelf | null;
    this.code = input.code.trim();
    this.since = Number(response.json.seq ?? 0) || 0;
    return {
      ok: true,
      room: { id: this.roomId ?? "", name: this.roomName, rootName: this.rootName },
      self: this.self ?? { id: "", nickname: "참가자", permission: "read", joinedAt: new Date().toISOString() },
      entries: Array.isArray(response.json.entries) ? (response.json.entries as string[]) : [],
      config: typeof response.json.config === "string" ? response.json.config : null,
      participants: Array.isArray(response.json.participants) ? (response.json.participants as RoomParticipantInfo[]) : [],
      address: decoded.address,
      code: this.code
    };
  }

  private requireSession(): { address: RoomAddress; token: string } {
    if (!this.address || !this.token) {
      throw new Error("방에 연결되어 있지 않습니다. 방 코드로 다시 입장해 주세요.");
    }
    return { address: this.address, token: this.token };
  }

  private async request(options: RequestOptions): Promise<RawResponse> {
    const address = this.address;
    if (!address || !address.host) {
      throw new Error("방 주소가 없습니다.");
    }
    const token = options.token ?? "";
    const transport = address.secure ? https : http;
    const bodyText = options.body === undefined ? null : JSON.stringify(options.body);
    const headers: Record<string, string | number> = {
      Accept: "application/json"
    };
    if (bodyText) {
      headers["Content-Type"] = "application/json; charset=utf-8";
      headers["Content-Length"] = Buffer.byteLength(bodyText, "utf8");
    }
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    return await new Promise<RawResponse>((resolve, reject) => {
      const request = transport.request(
        {
          host: address.host,
          port: address.port,
          path: options.path,
          method: options.method,
          headers,
          timeout: options.timeoutMs ?? DEFAULT_TIMEOUT_MS
        },
        (response) => {
          const chunks: Buffer[] = [];
          response.on("data", (chunk: Buffer) => chunks.push(chunk));
          response.on("end", () => {
            const text = Buffer.concat(chunks).toString("utf8");
            let json: Record<string, unknown> = {};
            if (text.trim()) {
              try {
                const parsed = JSON.parse(text) as unknown;
                json = parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : {};
              } catch {
                json = { ok: false, message: "서버 응답을 읽지 못했습니다." };
              }
            }
            resolve({ status: response.statusCode ?? 0, json });
          });
          response.on("error", reject);
        }
      );
      request.on("timeout", () => {
        request.destroy(Object.assign(new Error("timeout"), { code: "ETIMEDOUT" }));
      });
      request.on("error", reject);
      if (bodyText) {
        request.write(bodyText);
      }
      request.end();
    });
  }

  /** 인증이 필요한 요청 — 실패하면 서버가 준 문장을 그대로 예외로 올립니다. */
  private async authed(method: "GET" | "POST" | "PUT", path: string, body?: unknown, timeoutMs?: number): Promise<Record<string, unknown>> {
    const { token } = this.requireSession();
    let response: RawResponse;
    try {
      response = await this.request({ method, path, body, token, timeoutMs });
    } catch (error) {
      throw new Error(describeNetworkError(error, this.address as RoomAddress));
    }
    if (response.status === 401) {
      throw new Error(
        typeof response.json.message === "string"
          ? response.json.message
          : "방 연결이 끊겼습니다. 방 코드로 다시 입장해 주세요."
      );
    }
    if (response.status !== 200 || response.json.ok !== true) {
      throw new Error(typeof response.json.message === "string" ? response.json.message : "요청을 처리하지 못했습니다.");
    }
    return response.json;
  }

  async snapshot(): Promise<RoomSnapshotDto> {
    const json = await this.authed("GET", "/api/snapshot");
    const room = (json.room ?? {}) as { id?: string; name?: string; rootName?: string };
    if (json.self) {
      this.self = json.self as RoomSelf;
    }
    this.roomName = room.name ?? this.roomName;
    this.rootName = room.rootName ?? this.rootName;
    return {
      room: { id: room.id ?? this.roomId ?? "", name: this.roomName, rootName: this.rootName },
      self: this.self ?? { id: "", nickname: "참가자", permission: "read", joinedAt: new Date().toISOString() },
      entries: Array.isArray(json.entries) ? (json.entries as string[]) : [],
      config: typeof json.config === "string" ? json.config : null,
      participants: Array.isArray(json.participants) ? (json.participants as RoomParticipantInfo[]) : []
    };
  }

  async readFile(relativePath: string): Promise<{ content: string; mtime: string | null }> {
    const json = await this.authed("GET", `/api/file?path=${encodeURIComponent(relativePath)}`);
    return {
      content: typeof json.content === "string" ? json.content : "",
      mtime: typeof json.mtime === "string" ? json.mtime : null
    };
  }

  async writeFile(relativePath: string, content: string): Promise<void> {
    await this.authed("PUT", "/api/file", { path: relativePath, content });
  }

  async createFile(relativePath: string, content: string): Promise<void> {
    await this.authed("POST", "/api/file", { path: relativePath, content });
  }

  async createFolder(relativePath: string): Promise<void> {
    await this.authed("POST", "/api/folder", { path: relativePath });
  }

  async rename(from: string, to: string): Promise<void> {
    await this.authed("POST", "/api/rename", { from, to });
  }

  async remove(relativePath: string): Promise<void> {
    await this.authed("POST", "/api/delete", { path: relativePath });
  }

  /**
   * 다른 참가자의 변경을 계속 받아 옵니다 (롱폴링).
   * - `onEvent` : 받은 이벤트 하나씩
   * - `onDrop`  : 연결이 끊겼을 때 (강퇴·만료·네트워크)
   * 반환값을 부르면 감시를 멈춥니다.
   */
  startWatching(onEvent: (event: RoomEventDto) => void, onDrop: (message: string) => void): () => void {
    this.watching = true;
    this.watchGeneration += 1;
    const generation = this.watchGeneration;
    void this.watchLoop(generation, onEvent, onDrop);
    return () => {
      if (this.watchGeneration === generation) {
        this.watching = false;
      }
    };
  }

  private async watchLoop(
    generation: number,
    onEvent: (event: RoomEventDto) => void,
    onDrop: (message: string) => void
  ): Promise<void> {
    let failures = 0;
    while (this.watching && this.watchGeneration === generation && this.token) {
      let response: RawResponse;
      try {
        response = await this.request({
          method: "GET",
          path: `/api/events?since=${this.since}&wait=20`,
          token: this.token,
          timeoutMs: 30_000
        });
      } catch (error) {
        failures += 1;
        if (failures >= 2) {
          onDrop(describeNetworkError(error, this.address as RoomAddress));
          return;
        }
        await sleep(800);
        continue;
      }
      if (this.watchGeneration !== generation) {
        return;
      }
      if (response.status === 401) {
        onDrop(
          typeof response.json.message === "string"
            ? response.json.message
            : "방 연결이 만료되었습니다. 방 코드로 다시 입장해 주세요."
        );
        return;
      }
      if (response.status === 403) {
        onDrop(typeof response.json.message === "string" ? response.json.message : "방에서 내보내졌습니다.");
        return;
      }
      if (response.status !== 200) {
        failures += 1;
        if (failures >= 3) {
          onDrop("방 연결이 불안정합니다. 잠시 뒤 다시 입장해 주세요.");
          return;
        }
        await sleep(1000);
        continue;
      }
      failures = 0;
      const events = Array.isArray(response.json.events) ? (response.json.events as RoomEventDto[]) : [];
      for (const event of events) {
        if (typeof event?.seq === "number" && event.seq > this.since) {
          this.since = event.seq;
        }
        // 내가 한 일(내 저장·내 파일 생성)은 다시 알릴 필요가 없습니다.
        if (event.by && this.self && event.by === this.self.id) {
          continue;
        }
        onEvent(event);
        if (event.type === "kicked" || event.type === "closed") {
          this.token = null;
          this.self = null;
          onDrop(
            event.message ??
              (event.type === "kicked" ? "방장이 방에서 내보냈습니다." : "방장이 방을 닫았습니다.")
          );
          return;
        }
      }
    }
  }

  /** 스스로 나가기 — 감시를 멈추고 호스트에 알립니다(실패해도 그냥 정리). */
  async leave(): Promise<void> {
    this.watching = false;
    this.watchGeneration += 1;
    const token = this.token;
    const address = this.address;
    this.token = null;
    this.self = null;
    this.since = 0;
    this.address = null;
    this.roomId = null;
    if (token && address) {
      try {
        await this.request({ method: "POST", path: "/api/leave", token, timeoutMs: 3000 });
      } catch {
        /* 방장이 이미 닫았으면 그냥 넘어갑니다. */
      }
    }
  }
}

/** 입장 전에 방 이름만 미리 확인합니다(비밀번호 없이 ping). */
export async function pingRoom(code: string): Promise<{ ok: boolean; message?: string; room?: { id: string; name: string; rootName: string } }> {
  const decoded = decodeRoomCode(code);
  if (!decoded.ok) {
    return { ok: false, message: decoded.message };
  }
  const address = decoded.address;
  const transport = address.secure ? https : http;
  return await new Promise((resolve) => {
    const request = transport.request(
      { host: address.host, port: address.port, path: "/api/ping", method: "GET", timeout: 4000 },
      (response) => {
        const chunks: Buffer[] = [];
        response.on("data", (chunk: Buffer) => chunks.push(chunk));
        response.on("end", () => {
          try {
            const json = JSON.parse(Buffer.concat(chunks).toString("utf8")) as Record<string, unknown>;
            if (json.ok === true) {
              const room = (json.room ?? {}) as { id?: string; name?: string; rootName?: string };
              resolve({
                ok: true,
                room: { id: room.id ?? "", name: room.name ?? "원격 방", rootName: room.rootName ?? "공유 폴더" }
              });
              return;
            }
            resolve({ ok: false, message: typeof json.message === "string" ? json.message : "방을 찾지 못했습니다." });
          } catch {
            resolve({ ok: false, message: "방 응답을 읽지 못했습니다." });
          }
        });
      }
    );
    request.on("timeout", () => request.destroy(Object.assign(new Error("timeout"), { code: "ETIMEDOUT" })));
    request.on("error", (error) => resolve({ ok: false, message: describeNetworkError(error, address) }));
    request.end();
  });
}
