/**
 * 원격 방 외부 접속용 cloudflared 자동 터널 (v2.15.1)
 *
 * 정우님 요구: "방 열기할 때 외부 주소를 어떻게 해야 할지 모르겠음. 사용자는 대부분 코딩을 모르는 유입인데
 * 임시 터널 주소를 만드는 법을 모르잖아 / cloudflared.exe 사용자가 따로 설치해야 해?"
 * → 사용자가 설치하거나 터미널을 열지 않도록, 앱이 필요할 때 Cloudflare 공식 릴리스에서 도구를
 *   `userData/bin/` 으로 자동으로 내려받고 실행해 `https://<무작위>.trycloudflare.com` 주소를 받아 옵니다.
 *
 * - 외부 패키지 없이 Node 표준 모듈(`child_process`·`fs`·`zlib`)과 내장 `fetch` 만 씁니다.
 * - 바이너리는 한 번 받아 두면 다시 씁니다(있으면 다운로드 상태를 거치지 않고 바로 실행).
 * - 방을 닫거나 앱을 종료할 때 자식 프로세스를 반드시 정리합니다(좀비 프로세스 방지).
 * - `fetchImpl` · `spawnImpl` 을 바꿔 끼울 수 있어 `verify:completion` 이 실제 다운로드/실행 없이
 *   상태 전환·URL 파싱·종료 처리를 시험합니다.
 */
import { spawn as spawnChild, type ChildProcess } from "node:child_process";
import fsSync from "node:fs";
import fs from "node:fs/promises";
import path from "node:path";
import zlib from "node:zlib";

/** Cloudflare 공식 cloudflared GitHub Releases 최신 다운로드 주소 (리디렉션은 fetch 가 따라갑니다) */
export const CLOUDFLARED_DOWNLOAD_BASE = "https://github.com/cloudflare/cloudflared/releases/latest/download/";

/** cloudflared 가 알려 주는 임시 터널 주소 모양 */
export const QUICK_TUNNEL_URL_PATTERN = /https:\/\/[a-z0-9-]+\.trycloudflare\.com/gi;

/** 상태별로 화면에 보여 줄 기본 문구 */
export const TUNNEL_STATUS_MESSAGES = {
  idle: "자동 터널이 꺼져 있습니다.",
  downloading: "터널 도구 준비 중…",
  starting: "외부 주소 만드는 중…",
  ready: "외부 접속 가능"
} as const;

export type TunnelStatus = "idle" | "downloading" | "starting" | "ready" | "error";

export type RoomTunnelState = {
  status: TunnelStatus;
  /** ready 일 때만 값이 있습니다. 예: https://abc-def.trycloudflare.com */
  url: string | null;
  /** 진행 문구 또는 오류 안내 */
  message: string | null;
};

export type TunnelBinaryInfo =
  | {
      supported: true;
      /** `userData/bin/` 안에 저장할 파일 이름 */
      fileName: string;
      /** Cloudflare 릴리스에 올라온 파일 이름 */
      assetName: string;
      downloadUrl: string;
      /** 압축을 풀어야 하는지 (macOS 는 .tgz 안에 cloudflared 가 들어 있습니다) */
      archive: "none" | "tar.gz";
    }
  | { supported: false; message: string };

export type SpawnLike = (
  command: string,
  args: string[],
  options: { windowsHide?: boolean; stdio?: Array<"ignore" | "pipe"> }
) => ChildProcess;

export type RoomTunnelOptions = {
  /** 바이너리를 저장할 폴더 (main 은 `app.getPath("userData")/bin`) */
  binDir: string;
  platform?: NodeJS.Platform | string;
  arch?: string;
  /** 검증용 — 가짜 fetch */
  fetchImpl?: typeof fetch;
  /** 검증용 — 가짜 spawn */
  spawnImpl?: SpawnLike;
  downloadTimeoutMs?: number;
  startupTimeoutMs?: number;
  killTimeoutMs?: number;
};

/** 운영체제·아키텍처에 맞는 cloudflared 파일 이름과 다운로드 주소 */
export function resolveTunnelBinary(
  platform: string = process.platform,
  arch: string = process.arch
): TunnelBinaryInfo {
  const make = (fileName: string, assetName = fileName, archive: "none" | "tar.gz" = "none"): TunnelBinaryInfo => ({
    supported: true,
    fileName,
    assetName,
    downloadUrl: `${CLOUDFLARED_DOWNLOAD_BASE}${assetName}`,
    archive
  });
  switch (`${platform}-${arch}`) {
    case "win32-x64":
      return make("cloudflared-windows-amd64.exe");
    case "win32-ia32":
      return make("cloudflared-windows-386.exe");
    case "win32-arm64":
      // Windows ARM 도 amd64 에뮬레이션으로 동작하는 공식 빌드를 씁니다.
      return make("cloudflared-windows-amd64.exe", "cloudflared-windows-amd64.exe");
    case "linux-x64":
      return make("cloudflared-linux-amd64");
    case "linux-arm64":
      return make("cloudflared-linux-arm64");
    case "linux-arm":
      return make("cloudflared-linux-arm");
    case "linux-ia32":
      return make("cloudflared-linux-386");
    case "darwin-x64":
      return make("cloudflared-darwin-amd64", "cloudflared-darwin-amd64.tgz", "tar.gz");
    case "darwin-arm64":
      return make("cloudflared-darwin-arm64", "cloudflared-darwin-arm64.tgz", "tar.gz");
    default:
      return {
        supported: false,
        message: `이 운영체제(${platform}/${arch})에서는 자동 터널을 쓸 수 없습니다. 외부 주소를 직접 준비해 고급 항목에 넣어 주세요.`
      };
  }
}

/**
 * cloudflared 출력에서 임시 터널 주소를 찾습니다.
 * - `https://abc-def-123.trycloudflare.com` 모양만 인정합니다(http·다른 도메인 무시).
 * - 오류 로그에 찍히는 API 주소(`https://api.trycloudflare.com/tunnel`)는 터널 주소가 아니므로 뺍니다.
 */
export function parseQuickTunnelUrl(text: unknown): string | null {
  if (typeof text !== "string" || !text) {
    return null;
  }
  const matches = text.match(QUICK_TUNNEL_URL_PATTERN);
  if (!matches) {
    return null;
  }
  for (const candidate of matches) {
    const host = candidate.replace(/^https:\/\//i, "").replace(/\.trycloudflare\.com$/i, "").toLowerCase();
    if (!host || host === "api" || host === "www") {
      continue;
    }
    return `https://${host}.trycloudflare.com`;
  }
  return null;
}

/** tar.gz 안에서 `cloudflared` 실행 파일을 꺼냅니다 (macOS .tgz 용, 외부 패키지 없이 최소 tar 해석) */
export function extractCloudflaredFromTarGz(archive: Buffer): Buffer | null {
  let tar: Buffer;
  try {
    tar = zlib.gunzipSync(archive);
  } catch {
    return null;
  }
  const readText = (buffer: Buffer, start: number, length: number): string => {
    const slice = buffer.subarray(start, start + length);
    const nul = slice.indexOf(0);
    return slice.subarray(0, nul >= 0 ? nul : slice.length).toString("utf8").trim();
  };
  let offset = 0;
  while (offset + 512 <= tar.length) {
    const header = tar.subarray(offset, offset + 512);
    if (header.every((byte) => byte === 0)) {
      break;
    }
    const name = readText(header, 0, 100);
    const prefix = readText(header, 345, 155);
    const fullName = prefix ? `${prefix}/${name}` : name;
    const size = Number.parseInt(readText(header, 124, 12), 8);
    if (!Number.isFinite(size) || size < 0) {
      return null;
    }
    const contentStart = offset + 512;
    if (path.posix.basename(fullName) === "cloudflared" && size > 0) {
      if (contentStart + size > tar.length) {
        return null;
      }
      return Buffer.from(tar.subarray(contentStart, contentStart + size));
    }
    offset = contentStart + Math.ceil(size / 512) * 512;
  }
  return null;
}

/** 오류 안내에 덧붙일 로그 마지막 한 줄 (너무 길거나 제어문자가 있으면 생략) */
export function tunnelLogHint(output: string): string {
  const lines = output
    .split(/\r?\n/)
    .map((line) => line.replace(/\x1b\[[0-9;]*m/g, "").trim())
    .filter((line) => line.length > 0 && !/^[+\-|\s]*$/.test(line));
  const last = lines[lines.length - 1] ?? "";
  const cleaned = last.replace(/[\u0000-\u001f\u007f]/g, " ").trim();
  if (!cleaned) {
    return "";
  }
  return cleaned.length > 120 ? `${cleaned.slice(0, 117)}…` : cleaned;
}

function isFriendlyMessage(message: string): boolean {
  return /[가-힣]/.test(message);
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error ?? "알 수 없는 오류");
}

export class RoomTunnel {
  private readonly binDir: string;
  private readonly platform: string;
  private readonly arch: string;
  private readonly fetchImpl: typeof fetch;
  private readonly spawnImpl: SpawnLike;
  private readonly downloadTimeoutMs: number;
  private readonly startupTimeoutMs: number;
  private readonly killTimeoutMs: number;
  private readonly listeners = new Set<(state: RoomTunnelState) => void>();

  private current: RoomTunnelState = { status: "idle", url: null, message: null };
  private child: ChildProcess | null = null;
  private runId = 0;
  private abortController: AbortController | null = null;
  private startupTimer: NodeJS.Timeout | null = null;
  private output = "";

  constructor(options: RoomTunnelOptions) {
    this.binDir = options.binDir;
    this.platform = options.platform ?? process.platform;
    this.arch = options.arch ?? process.arch;
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.spawnImpl = options.spawnImpl ?? ((command, args, spawnOptions) => spawnChild(command, args, spawnOptions));
    this.downloadTimeoutMs = options.downloadTimeoutMs ?? 180_000;
    this.startupTimeoutMs = options.startupTimeoutMs ?? 45_000;
    this.killTimeoutMs = options.killTimeoutMs ?? 2_500;
  }

  state(): RoomTunnelState {
    return { ...this.current };
  }

  onStateChange(listener: (state: RoomTunnelState) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /** 저장될(또는 저장된) cloudflared 바이너리 경로 */
  binaryPath(): string | null {
    const info = resolveTunnelBinary(this.platform, this.arch);
    return info.supported ? path.join(this.binDir, info.fileName) : null;
  }

  private setState(next: Partial<RoomTunnelState>): void {
    this.current = { ...this.current, ...next };
    const snapshot = this.state();
    for (const listener of this.listeners) {
      try {
        listener(snapshot);
      } catch {
        /* 화면 쪽 오류가 터널 상태를 망가뜨리지 않게 합니다. */
      }
    }
  }

  private clearStartupTimer(): void {
    if (this.startupTimer) {
      clearTimeout(this.startupTimer);
      this.startupTimer = null;
    }
  }

  private async binaryReady(file: string): Promise<boolean> {
    try {
      const stat = await fs.stat(file);
      if (!stat.isFile() || stat.size === 0) {
        return false;
      }
      if (this.platform !== "win32") {
        await fs.chmod(file, 0o755).catch(() => undefined);
      }
      await fs.access(file, this.platform === "win32" ? fsSync.constants.F_OK : fsSync.constants.X_OK);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * 터널을 시작합니다. 이미 도구가 있으면 바로 실행하고, 없으면 먼저 내려받습니다.
   * 진행 상황은 `onStateChange` 로 나오고, 이 함수는 실행을 걸어 둔 뒤 바로 돌아옵니다.
   */
  async start(port: number): Promise<RoomTunnelState> {
    const runId = ++this.runId;
    this.abortController?.abort();
    this.abortController = null;
    this.clearStartupTimer();
    const previous = this.child;
    this.child = null;
    if (previous) {
      await this.killChild(previous);
    }
    if (runId !== this.runId) {
      return this.state();
    }

    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      this.setState({ status: "error", url: null, message: "방 서버 주소가 올바르지 않아 외부 주소를 만들지 못했습니다." });
      return this.state();
    }

    const info = resolveTunnelBinary(this.platform, this.arch);
    if (!info.supported) {
      this.setState({ status: "error", url: null, message: info.message });
      return this.state();
    }
    const targetPath = path.join(this.binDir, info.fileName);
    // 파일 존재 여부는 동기로 먼저 봐서, 시작 직후(IPC 응답 전에) 화면에 맞는 상태가 들어가게 합니다.
    let cached = false;
    try {
      const stat = fsSync.statSync(targetPath);
      cached = stat.isFile() && stat.size > 0;
    } catch {
      cached = false;
    }
    if (cached) {
      this.setState({ status: "starting", url: null, message: TUNNEL_STATUS_MESSAGES.starting });
    } else {
      this.setState({ status: "downloading", url: null, message: TUNNEL_STATUS_MESSAGES.downloading });
    }

    try {
      if (!cached || !(await this.binaryReady(targetPath))) {
        if (cached) {
          // 파일은 있는데 실행할 수 없으면 다시 받습니다.
          this.setState({ status: "downloading", url: null, message: TUNNEL_STATUS_MESSAGES.downloading });
        }
        await this.downloadBinary(info, targetPath, runId);
        if (runId !== this.runId) {
          return this.state();
        }
        if (!(await this.binaryReady(targetPath))) {
          throw new Error("내려받은 터널 도구를 확인하지 못했습니다. 다시 시도해 주세요.");
        }
      }
    } catch (error) {
      if (runId !== this.runId) {
        return this.state();
      }
      this.setState({ status: "error", url: null, message: errorMessage(error) });
      return this.state();
    }
    if (runId !== this.runId) {
      return this.state();
    }

    if (this.current.status !== "starting") {
      this.setState({ status: "starting", url: null, message: TUNNEL_STATUS_MESSAGES.starting });
    }
    try {
      this.spawnTunnel(targetPath, port, runId);
    } catch (error) {
      const message = errorMessage(error);
      this.setState({
        status: "error",
        url: null,
        message: isFriendlyMessage(message) ? message : `터널 도구를 실행하지 못했습니다: ${message}`
      });
    }
    return this.state();
  }

  private async downloadBinary(
    info: Extract<TunnelBinaryInfo, { supported: true }>,
    targetPath: string,
    runId: number
  ): Promise<void> {
    await fs.mkdir(this.binDir, { recursive: true });
    const tempPath = `${targetPath}.download-${process.pid}`;
    const controller = new AbortController();
    this.abortController = controller;
    const timeout = setTimeout(() => controller.abort(), this.downloadTimeoutMs);
    try {
      const response = await this.fetchImpl(info.downloadUrl, { redirect: "follow", signal: controller.signal });
      if (!response.ok) {
        throw new Error(
          `터널 도구를 내려받지 못했습니다 (HTTP ${response.status}). 인터넷 연결을 확인하고 다시 시도해 주세요.`
        );
      }
      const data = Buffer.from(await response.arrayBuffer());
      if (data.length === 0) {
        throw new Error("터널 도구 파일이 비어 있습니다. 인터넷 연결을 확인하고 다시 시도해 주세요.");
      }
      let output: Buffer = data;
      if (info.archive === "tar.gz") {
        const extracted = extractCloudflaredFromTarGz(data);
        if (!extracted) {
          throw new Error("터널 도구 압축을 풀지 못했습니다. 다시 시도해 주세요.");
        }
        output = extracted;
      }
      if (runId !== this.runId) {
        return;
      }
      await fs.writeFile(tempPath, output);
      if (this.platform !== "win32") {
        await fs.chmod(tempPath, 0o755).catch(() => undefined);
      }
      if (runId !== this.runId) {
        await fs.rm(tempPath, { force: true }).catch(() => undefined);
        return;
      }
      await fs.rename(tempPath, targetPath);
    } catch (error) {
      await fs.rm(tempPath, { force: true }).catch(() => undefined);
      if (controller.signal.aborted && runId === this.runId) {
        throw new Error("터널 도구를 내려받는 시간이 너무 오래 걸립니다. 인터넷 연결을 확인하고 다시 시도해 주세요.");
      }
      const message = errorMessage(error);
      if (isFriendlyMessage(message)) {
        throw error;
      }
      throw new Error(`터널 도구를 내려받지 못했습니다. 인터넷 연결을 확인하고 다시 시도해 주세요. (${message})`);
    } finally {
      clearTimeout(timeout);
      if (this.abortController === controller) {
        this.abortController = null;
      }
    }
  }

  private spawnTunnel(binaryPath: string, port: number, runId: number): void {
    // `--metrics 127.0.0.1:0`: 상태 서버를 고정 포트(20241~20245) 대신 빈 루프백 포트에 열어
    // 포트 충돌·localhost 이름 해석 문제를 피합니다(외부에 열리지 않음).
    const args = ["tunnel", "--url", `http://127.0.0.1:${port}`, "--no-autoupdate", "--metrics", "127.0.0.1:0"];
    this.output = "";
    const child = this.spawnImpl(binaryPath, args, { windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
    this.child = child;

    const onData = (chunk: unknown) => {
      if (runId !== this.runId || this.child !== child) {
        return;
      }
      const text = typeof chunk === "string" ? chunk : Buffer.isBuffer(chunk) ? chunk.toString("utf8") : String(chunk ?? "");
      this.output = `${this.output}${text}`.slice(-16_384);
      if (this.current.status !== "starting") {
        return;
      }
      const url = parseQuickTunnelUrl(this.output);
      if (url) {
        this.clearStartupTimer();
        this.setState({ status: "ready", url, message: TUNNEL_STATUS_MESSAGES.ready });
      }
    };
    child.stdout?.on("data", onData);
    child.stderr?.on("data", onData);

    const fail = (base: string) => {
      if (runId !== this.runId) {
        return;
      }
      this.clearStartupTimer();
      const hint = tunnelLogHint(this.output);
      this.setState({
        status: "error",
        url: null,
        message: hint ? `${base} (${hint})` : base
      });
    };

    this.startupTimer = setTimeout(() => {
      if (runId !== this.runId || this.current.status !== "starting") {
        return;
      }
      void this.abortChild(child, "외부 주소를 만들지 못했습니다. 인터넷 연결이나 방화벽을 확인하고 다시 시도해 주세요.");
    }, this.startupTimeoutMs);
    this.startupTimer.unref?.();

    child.on("error", (error: Error) => {
      if (this.child === child) {
        this.child = null;
      }
      const message = errorMessage(error);
      fail(isFriendlyMessage(message) ? message : `터널 도구를 실행하지 못했습니다: ${message}`);
    });

    child.on("exit", (code: number | null, signal: NodeJS.Signals | null) => {
      if (this.child === child) {
        this.child = null;
      }
      if (runId !== this.runId) {
        return;
      }
      this.clearStartupTimer();
      if (this.current.status === "ready") {
        const hint = tunnelLogHint(this.output);
        const reason = code !== null ? `종료 코드 ${code}` : signal ? `신호 ${signal}` : "알 수 없는 이유";
        this.setState({
          status: "error",
          url: null,
          message: `외부 터널 연결이 끊어졌습니다 (${reason}). 다시 시도해 주세요.${hint ? ` — ${hint}` : ""}`
        });
      } else if (this.current.status === "starting") {
        const hint = tunnelLogHint(this.output);
        const reason = code !== null ? `종료 코드 ${code}` : signal ? `신호 ${signal}` : "알 수 없는 이유";
        this.setState({
          status: "error",
          url: null,
          message: `외부 주소를 만들지 못했습니다 (${reason}).${hint ? ` — ${hint}` : ""}`
        });
      }
    });
  }

  private async abortChild(child: ChildProcess, message: string): Promise<void> {
    const runId = this.runId;
    if (this.child === child) {
      this.child = null;
    }
    await this.killChild(child);
    if (runId === this.runId) {
      this.setState({ status: "error", url: null, message });
    }
  }

  private killChild(child: ChildProcess): Promise<void> {
    const details = child as unknown as { exitCode?: number | null; signalCode?: string | null };
    if ((details.exitCode !== null && details.exitCode !== undefined) || details.signalCode) {
      return Promise.resolve();
    }
    return new Promise<void>((resolve) => {
      let settled = false;
      let timer: NodeJS.Timeout | null = null;
      const finish = () => {
        if (settled) {
          return;
        }
        settled = true;
        if (timer) {
          clearTimeout(timer);
          timer = null;
        }
        resolve();
      };
      child.once("exit", finish);
      child.once("error", finish);
      try {
        child.kill();
      } catch {
        finish();
        return;
      }
      timer = setTimeout(() => {
        try {
          child.kill("SIGKILL");
        } catch {
          /* 이미 끝났으면 무시합니다. */
        }
        finish();
      }, this.killTimeoutMs);
      timer.unref?.();
    });
  }

  /** 터널을 끄고 자식 프로세스가 끝날 때까지 기다립니다. 받아 둔 도구는 그대로 남겨 둡니다. */
  async stop(): Promise<void> {
    const runId = ++this.runId;
    this.abortController?.abort();
    this.abortController = null;
    this.clearStartupTimer();
    const child = this.child;
    this.child = null;
    if (child) {
      await this.killChild(child);
    }
    if (runId !== this.runId) {
      return;
    }
    if (this.current.status !== "idle" || this.current.url !== null || this.current.message !== null) {
      this.setState({ status: "idle", url: null, message: null });
    }
  }

  /** 앱 종료(before-quit)처럼 기다릴 수 없을 때 즉시 자식 프로세스를 끊습니다. */
  killNow(): void {
    this.runId += 1;
    this.abortController?.abort();
    this.abortController = null;
    this.clearStartupTimer();
    const child = this.child;
    this.child = null;
    try {
      child?.kill();
    } catch {
      /* 이미 끝났으면 무시합니다. */
    }
  }
}
