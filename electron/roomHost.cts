/**
 * 원격 방 호스트(A컴) — 공유 폴더 하나를 HTTP 로 열어 주는 작은 서버.
 *
 * 정우님 요구: "A컴퓨터에서 방을 파고 폴더를 지정하면 B컴퓨터나 C컴퓨터에서 해당 방을 접속하고
 * 그 워크스페이스에서 작업이 가능". 그래서 호스트는 별도 설치 없이 앱이 직접 서버가 됩니다.
 *
 * - 외부 패키지 없이 Node 표준 `http` + `crypto` 만 씁니다.
 * - 실시간 알림은 WebSocket 대신 **롱폴링**(`GET /api/events?since=N&wait=20`)입니다.
 *   표준 http 만으로도 끊김·재연결 처리가 단순하고, 프록시·터널 뒤에서도 그대로 동작합니다.
 * - 파일은 `.sk` 만 다룹니다(에디터가 다루는 범위와 같습니다). `.skripttool.json` 은 스냅샷으로만 읽습니다.
 * - 모든 경로는 `resolveRoomPath` 로 방 루트 안인지 확인합니다(`../`, 심볼릭 링크 탈출 차단).
 * - 비밀번호는 scrypt 해시로 비교하고(`timingSafeEqual`), 연속 실패는 IP 단위로 잠급니다.
 * - RCON 은 호스트 앱만 씁니다. 이 서버에는 RCON 엔드포인트가 아예 없습니다.
 */
import { Buffer } from "node:buffer";
import fs from "node:fs/promises";
import fsSync from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import {
  AuthRateLimiter,
  ROOM_DEFAULT_PORT,
  ROOM_MAX_BODY_BYTES,
  createRoomId,
  createRoomPassword,
  encodeRoomCode,
  formatRoomAddress,
  hashRoomPassword,
  isSkriptFileName,
  normalizeNickname,
  normalizeRoomName,
  normalizeRoomRelativePath,
  parseRoomAddress,
  resolveRoomPath,
  roomPasswordProblem,
  verifyRoomPassword,
  type RoomAddress,
  type RoomPermission
} from "./roomProtocol.cjs";

const CONFIG_FILE = ".skripttool.json";
const SKIP_DIRECTORIES = new Set(["node_modules", "dist", "dist-electron", "release", ".git", ".vscode", ".idea"]);
const MAX_TREE_DEPTH = 6;
const MAX_EVENTS = 500;
const SESSION_IDLE_MS = 45_000;
const SESSION_PRUNE_MS = 20_000;
/** 롱폴링 한 번에 기다리는 최대 시간 */
const MAX_WAIT_MS = 25_000;
/** 롱폴링이 빨리 끝나는 것을 막는 최소값 (0 이면 즉시 돌려 줍니다) */
const MIN_WAIT_MS = 1_000;

export type RoomParticipant = {
  id: string;
  nickname: string;
  permission: RoomPermission;
  joinedAt: string;
  lastSeen: string;
  isHost: boolean;
};

export type RoomEventType =
  | "tree-changed"
  | "file-changed"
  | "file-created"
  | "file-deleted"
  | "file-renamed"
  | "folder-created"
  | "participants"
  | "permission"
  | "kicked"
  | "closed";

export type RoomEvent = {
  seq: number;
  type: RoomEventType;
  at: string;
  /** 이 일을 한 참가자 세션 id (호스트가 한 일이면 없음) */
  by?: string;
  nickname?: string;
  path?: string;
  from?: string;
  to?: string;
  permission?: RoomPermission;
  participants?: RoomParticipant[];
  message?: string;
};

export type RoomHostOptions = {
  /** 공유할 폴더 (절대 경로) */
  root: string;
  roomName?: string;
  /** 방 비밀번호 (없으면 자동 생성) */
  password?: string;
  /** 방장 닉네임 */
  nickname?: string;
  /** 새로 들어오는 참가자의 기본 권한 */
  defaultPermission?: RoomPermission;
  /** 열 포트 (기본 47800, 이미 쓰이면 다음 포트) */
  port?: number;
  /** 바인딩 주소 (기본 0.0.0.0 — 같은 공유기에서 접속) */
  bindHost?: string;
  /** 외부/터널 주소. 예: "abc.trycloudflare.com:443" 또는 "https://abc.trycloudflare.com" */
  publicAddress?: string | null;
  /** 검증용 잠금 설정 */
  maxFailures?: number;
  lockMs?: number;
  /** 검증용 시계 */
  now?: () => number;
};

export type RoomHostState = {
  running: boolean;
  roomId: string;
  roomName: string;
  rootPath: string;
  rootName: string;
  port: number | null;
  /** 같은 공유기에서 쓸 수 있는 주소들 (http://192.168.0.12:47800) */
  lanAddresses: string[];
  /** 방 코드에 담긴 주소 */
  address: string | null;
  /** 사용자가 직접 넣은 외부/터널 주소 */
  publicAddress: string | null;
  secure: boolean;
  /** 초대 코드 (SKR-…) */
  code: string;
  /** 방 비밀번호 (방장 화면에서만 보여 줍니다) */
  password: string;
  defaultPermission: RoomPermission;
  nickname: string;
  participants: RoomParticipant[];
  startedAt: string;
};

type Session = {
  id: string;
  token: string;
  nickname: string;
  permission: RoomPermission;
  joinedAt: string;
  lastSeen: number;
  ip: string;
  /** 방장이 내보낸 세션 — "내보냈습니다" 이벤트를 한 번 전달한 뒤 정리합니다. */
  kicked?: boolean;
};

type Waiter = {
  since: number;
  sessionId: string | null;
  respond: (events: RoomEvent[]) => void;
  timer: NodeJS.Timeout;
};

/** 저장된 이벤트 — `target` 이 있으면 그 세션에게만 보냅니다(강퇴·권한 변경). */
type StoredEvent = RoomEvent & { target?: string };

function nowIso(now = Date.now()): string {
  return new Date(now).toISOString();
}

/** 사람이 읽기 좋은 8자 세션 id */
function sessionId(): string {
  return Math.random().toString(36).slice(2, 10);
}

/** 공유할 .sk 파일의 상대 경로 목록 (에디터 파일 트리와 같은 규칙) */
async function collectSkriptFiles(root: string, base = "", depth = 0): Promise<string[]> {
  if (depth > MAX_TREE_DEPTH) {
    return [];
  }
  let entries: import("node:fs").Dirent[] = [];
  try {
    entries = await fs.readdir(path.join(root, base), { withFileTypes: true });
  } catch {
    return [];
  }
  const out: string[] = [];
  for (const entry of entries) {
    if (entry.name.startsWith(".")) {
      continue;
    }
    const relativePath = base ? `${base}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      if (SKIP_DIRECTORIES.has(entry.name)) {
        continue;
      }
      out.push(...(await collectSkriptFiles(root, relativePath, depth + 1)));
    } else if (entry.isFile() && isSkriptFileName(entry.name)) {
      out.push(relativePath);
    }
  }
  out.sort((left, right) => left.localeCompare(right, "ko"));
  return out;
}

/** 이 컴퓨터에서 같은 공유기 안의 다른 컴퓨터가 쓸 수 있는 IPv4 주소들 */
export function lanAddresses(port: number): string[] {
  const out: string[] = [];
  const interfaces = os.networkInterfaces();
  for (const list of Object.values(interfaces)) {
    for (const info of list ?? []) {
      if (info.family !== "IPv4" || info.internal) {
        continue;
      }
      // 169.254.x.x 는 자동 할당(연결 실패) 주소라 다른 컴퓨터에서 닿지 않습니다.
      if (info.address.startsWith("169.254.")) {
        continue;
      }
      out.push(`http://${info.address}:${port}`);
    }
  }
  return out;
}

export class RoomHostServer {
  private readonly options: RoomHostOptions;
  private readonly limiter: AuthRateLimiter;
  private readonly rootPath: string;
  private readonly rootName: string;
  private readonly roomId = createRoomId();
  private readonly password: string;
  private readonly passwordHash: { salt: string; hash: string };
  private readonly roomName: string;
  private readonly nickname: string;
  private readonly defaultPermission: RoomPermission;
  private readonly listeners = new Set<(event: RoomEvent) => void>();
  private readonly stateListeners = new Set<(state: RoomHostState) => void>();

  private server: http.Server | null = null;
  private sessions = new Map<string, Session>();
  private events: StoredEvent[] = [];
  private ignoreWatchUntil = 0;
  private seq = 0;
  private waiters = new Set<Waiter>();
  private port: number | null = null;
  private publicAddress: { address: RoomAddress; label: string } | null = null;
  private startedAt: string | null = null;
  private pruneTimer: NodeJS.Timeout | null = null;
  private watcher: fsSync.FSWatcher | null = null;
  private watchDebounce: NodeJS.Timeout | null = null;
  private stopped = false;

  constructor(options: RoomHostOptions) {
    this.options = options;
    this.rootPath = path.resolve(String(options.root ?? ""));
    this.rootName = path.basename(this.rootPath) || "공유 폴더";
    this.roomName = normalizeRoomName(options.roomName, this.rootName);
    this.nickname = normalizeNickname(options.nickname, "방장");
    this.defaultPermission = options.defaultPermission === "read" ? "read" : "write";
    const problem = roomPasswordProblem(options.password);
    this.password = problem ? createRoomPassword(8) : String(options.password);
    this.passwordHash = hashRoomPassword(this.password);
    this.limiter = new AuthRateLimiter(
      {
        ...(options.maxFailures ? { maxFailures: options.maxFailures } : {}),
        ...(options.lockMs ? { lockMs: options.lockMs } : {})
      },
      options.now ?? (() => Date.now())
    );
    if (options.publicAddress) {
      const parsed = parseRoomAddress(options.publicAddress);
      if (parsed.ok) {
        this.publicAddress = { address: parsed.address, label: options.publicAddress.trim() };
      }
    }
  }

  /* ─────────────────────────── 시작 · 종료 ─────────────────────────── */

  async start(): Promise<RoomHostState> {
    const stats = await fs.stat(this.rootPath).catch(() => null);
    if (!stats || !stats.isDirectory()) {
      throw new Error("공유할 폴더를 찾을 수 없습니다. 폴더를 다시 선택해 주세요.");
    }
    // 심볼릭 링크가 섞여 있어도 실제 경로 기준으로 검사합니다.
    const realRoot = await fs.realpath(this.rootPath).catch(() => this.rootPath);

    const requested = Number.isInteger(this.options.port) && Number(this.options.port) > 0 ? Number(this.options.port) : ROOM_DEFAULT_PORT;
    const bound = await this.listenWithFallback(requested);
    this.port = bound;
    this.startedAt = nowIso();
    this.stopped = false;

    // 호스트 앱 밖(탐색기 등)에서 파일이 바뀌어도 참가자에게 알려 줍니다.
    try {
      this.watcher = fsSync.watch(realRoot, { recursive: true }, () => {
        if (Date.now() < this.ignoreWatchUntil || this.watchDebounce) {
          return;
        }
        this.watchDebounce = setTimeout(() => {
          this.watchDebounce = null;
          this.pushEvent({ type: "tree-changed", at: nowIso() });
        }, 400);
      });
      this.watcher.on("error", () => undefined);
    } catch {
      this.watcher = null; // 재귀 감시를 지원하지 않는 플랫폼(일부 Linux)에서는 조용히 건너뜁니다.
    }

    this.pruneTimer = setInterval(() => this.pruneIdleSessions(), SESSION_PRUNE_MS);
    this.pruneTimer.unref?.();
    this.emitState();
    return this.state();
  }

  async stop(): Promise<void> {
    if (this.stopped) {
      return;
    }
    this.stopped = true;
    try {
      this.pushEvent({ type: "closed", at: nowIso(), message: "방장이 방을 닫았습니다." });
    } catch {
      /* 이미 아무도 없으면 그냥 넘어갑니다. */
    }
    // 기다리던 롱폴링 요청이 "방이 닫혔습니다" 를 받고 응답할 시간을 잠깐 줍니다.
    await new Promise((resolve) => setTimeout(resolve, 300));
    for (const waiter of this.waiters) {
      clearTimeout(waiter.timer);
      waiter.respond([]);
    }
    this.waiters.clear();
    if (this.pruneTimer) {
      clearInterval(this.pruneTimer);
      this.pruneTimer = null;
    }
    if (this.watchDebounce) {
      clearTimeout(this.watchDebounce);
      this.watchDebounce = null;
    }
    this.watcher?.close();
    this.watcher = null;
    this.sessions.clear();
    const server = this.server;
    this.server = null;
    this.port = null;
    if (server) {
      await new Promise<void>((resolve) => {
        server.close(() => resolve());
        // 롱폴링 연결이 남아 있으면 close 가 늦어질 수 있어 강제로 끊습니다.
        server.closeAllConnections?.();
      });
    }
    this.emitState();
  }

  private async listenWithFallback(startPort: number): Promise<number> {
    const bindHost = this.options.bindHost ?? "0.0.0.0";
    const attempts = [startPort];
    for (let offset = 1; offset <= 10; offset += 1) {
      const next = startPort + offset;
      if (next <= 65535) {
        attempts.push(next);
      }
    }
    attempts.push(0); // 그래도 안 되면 OS 가 빈 포트를 골라 줍니다.

    let lastError: unknown = null;
    for (const port of attempts) {
      const server = http.createServer((req, res) => {
        void this.handle(req, res);
      });
      try {
        await new Promise<void>((resolve, reject) => {
          const onError = (error: Error) => {
            server.removeListener("listening", onListening);
            reject(error);
          };
          const onListening = () => {
            server.removeListener("error", onError);
            resolve();
          };
          server.once("error", onError);
          server.once("listening", onListening);
          server.listen(port, bindHost);
        });
        this.server = server;
        const address = server.address();
        const actual = typeof address === "object" && address ? address.port : port;
        return actual;
      } catch (error) {
        lastError = error;
        server.close(() => undefined);
        if ((error as NodeJS.ErrnoException).code !== "EADDRINUSE") {
          throw new Error(`방 서버를 열지 못했습니다: ${(error as Error).message ?? "알 수 없는 오류"}`);
        }
      }
    }
    throw new Error(
      `방 서버를 열지 못했습니다: ${(lastError as Error)?.message ?? "포트를 찾지 못했습니다."} — 방화벽·다른 프로그램을 확인해 주세요.`
    );
  }

  /* ─────────────────────────── 상태 ─────────────────────────── */

  get running(): boolean {
    return Boolean(this.server) && !this.stopped;
  }

  get root(): string {
    return this.rootPath;
  }

  participants(): RoomParticipant[] {
    const list: RoomParticipant[] = [];
    if (this.running) {
      list.push({
        id: "host",
        nickname: this.nickname,
        permission: "write",
        joinedAt: this.startedAt ?? nowIso(),
        lastSeen: nowIso(),
        isHost: true
      });
    }
    for (const session of this.sessions.values()) {
      if (session.kicked) {
        // 내보낸 참가자는 "내보냈습니다" 알림을 받을 때까지만 서버에 남습니다 (목록에는 바로 빠짐).
        continue;
      }
      list.push({
        id: session.id,
        nickname: session.nickname,
        permission: session.permission,
        joinedAt: session.joinedAt,
        lastSeen: nowIso(session.lastSeen),
        isHost: false
      });
    }
    return list;
  }

  /** 방 코드에 담긴 주소 (외부 주소가 있으면 그것 우선) */
  private effectiveAddress(): RoomAddress {
    if (this.publicAddress) {
      return this.publicAddress.address;
    }
    const lan = this.port ? lanAddresses(this.port) : [];
    const first = lan[0];
    if (first) {
      const parsed = parseRoomAddress(first);
      if (parsed.ok) {
        return parsed.address;
      }
    }
    return { host: "127.0.0.1", port: this.port ?? ROOM_DEFAULT_PORT, secure: false };
  }

  roomCode(): string {
    const address = this.effectiveAddress();
    return encodeRoomCode({
      v: 1,
      h: address.host,
      p: address.port,
      r: this.roomId,
      ...(address.secure ? { s: 1 as const } : {})
    });
  }

  state(): RoomHostState {
    const address = this.effectiveAddress();
    return {
      running: this.running,
      roomId: this.roomId,
      roomName: this.roomName,
      rootPath: this.rootPath,
      rootName: this.rootName,
      port: this.port,
      lanAddresses: this.port ? lanAddresses(this.port) : [],
      address: this.port ? formatRoomAddress(address) : null,
      publicAddress: this.publicAddress?.label ?? null,
      secure: address.secure,
      code: this.running ? this.roomCode() : "",
      password: this.password,
      defaultPermission: this.defaultPermission,
      nickname: this.nickname,
      participants: this.participants(),
      startedAt: this.startedAt ?? nowIso()
    };
  }

  /** 외부(터널) 주소를 바꿉니다. 빈 값이면 같은 공유기 주소로 돌아갑니다. */
  setPublicAddress(input: string | null): { ok: boolean; message: string; state: RoomHostState } {
    if (!input || !input.trim()) {
      this.publicAddress = null;
      this.emitState();
      return { ok: true, message: "같은 공유기(LAN) 주소로 방 코드를 만들었습니다.", state: this.state() };
    }
    const parsed = parseRoomAddress(input);
    if (!parsed.ok) {
      return { ok: false, message: parsed.message, state: this.state() };
    }
    this.publicAddress = { address: parsed.address, label: input.trim() };
    this.emitState();
    return { ok: true, message: "외부 주소로 방 코드를 다시 만들었습니다.", state: this.state() };
  }

  /** 참가자 권한 바꾸기 */
  setParticipantPermission(id: string, permission: RoomPermission): { ok: boolean; message: string } {
    const session = this.sessions.get(id);
    if (!session) {
      return { ok: false, message: "그 참가자는 이미 나갔습니다." };
    }
    session.permission = permission === "read" ? "read" : "write";
    this.sendTo(id, {
      type: "permission",
      at: nowIso(),
      permission: session.permission,
      message:
        session.permission === "write"
          ? "방장이 편집 권한을 주었습니다. 이제 저장하고 새 파일을 만들 수 있습니다."
          : "방장이 읽기 전용으로 바꿨습니다. 이제 저장할 수 없습니다."
    });
    this.broadcastParticipants();
    return {
      ok: true,
      message: `${session.nickname} 님을 ${session.permission === "write" ? "읽기+쓰기" : "읽기 전용"}로 바꿨습니다.`
    };
  }

  /** 참가자 내보내기 — "내보냈습니다" 이벤트를 그 세션이 받을 때까지 남겨 둡니다. */
  kick(id: string): { ok: boolean; message: string } {
    const session = this.sessions.get(id);
    if (!session) {
      return { ok: false, message: "그 참가자는 이미 나갔습니다." };
    }
    session.kicked = true;
    this.sendTo(id, { type: "kicked", at: nowIso(), message: "방장이 방에서 내보냈습니다." });
    this.broadcastParticipants();
    return { ok: true, message: `${session.nickname} 님을 내보냈습니다.` };
  }

  /** 호스트 앱에서 파일을 저장했을 때 참가자에게 알립니다. */
  notifyFileChange(
    absolutePath: string,
    type: "file-changed" | "file-created" | "file-deleted" | "file-renamed",
    fromRelative?: string
  ): void {
    if (!this.running) {
      return;
    }
    // 방금 앱이 쓴 파일은 fs.watch 도 곧 알려 줍니다. 그 중복 알림은 잠시 무시합니다.
    this.ignoreWatchUntil = Date.now() + 700;
    const relative = path.relative(this.rootPath, path.resolve(absolutePath)).replace(/\\/g, "/");
    if (!relative || relative.startsWith("..")) {
      return;
    }
    if (type === "file-renamed") {
      this.pushEvent({ type, at: nowIso(), from: fromRelative ?? relative, to: relative });
      return;
    }
    this.pushEvent({ type, at: nowIso(), path: relative });
  }

  onEvent(listener: (event: RoomEvent) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  onStateChange(listener: (state: RoomHostState) => void): () => void {
    this.stateListeners.add(listener);
    return () => this.stateListeners.delete(listener);
  }

  private emitState(): void {
    const snapshot = this.state();
    for (const listener of this.stateListeners) {
      try {
        listener(snapshot);
      } catch {
        /* 화면 쪽 오류로 서버가 멈추지 않게 합니다. */
      }
    }
  }

  /* ─────────────────────────── 이벤트 ─────────────────────────── */

  private pushEvent(event: Omit<RoomEvent, "seq">, target?: string): RoomEvent {
    this.seq += 1;
    const stored: StoredEvent = { ...event, seq: this.seq, ...(target ? { target } : {}) };
    this.events.push(stored);
    if (this.events.length > MAX_EVENTS) {
      this.events.splice(0, this.events.length - MAX_EVENTS);
    }
    for (const listener of this.listeners) {
      try {
        listener(this.publicEvent(stored));
      } catch {
        /* 호스트 화면 오류는 무시 */
      }
    }
    this.flushWaiters();
    return this.publicEvent(stored);
  }

  /** 대상(target) 정보는 서버 안에서만 쓰고 클라이언트로는 보내지 않습니다. */
  private publicEvent(event: StoredEvent): RoomEvent {
    const { target: _target, ...rest } = event;
    return rest;
  }

  private flushWaiters(): void {
    for (const waiter of [...this.waiters]) {
      const fresh = this.eventsSince(waiter.since, waiter.sessionId);
      if (fresh.length === 0) {
        continue;
      }
      clearTimeout(waiter.timer);
      this.waiters.delete(waiter);
      waiter.respond(fresh);
    }
  }

  private eventsSince(since: number, sessionIdValue: string | null): RoomEvent[] {
    return this.events
      .filter((event) => event.seq > since && (!event.target || event.target === sessionIdValue))
      .map((event) => this.publicEvent(event));
  }

  /** 한 세션에게만 보내는 이벤트 (권한 변경 · 강퇴 · 방 닫힘 안내) */
  private sendTo(sessionIdValue: string, event: Omit<RoomEvent, "seq">): void {
    this.pushEvent({ ...event, by: "host" }, sessionIdValue);
  }

  private broadcastParticipants(): void {
    const participants = this.participants();
    this.pushEvent({ type: "participants", at: nowIso(), participants });
    this.emitState();
  }

  private pruneIdleSessions(): void {
    const now = Date.now();
    let changed = false;
    for (const [id, session] of [...this.sessions]) {
      const idleLimit = session.kicked ? 15_000 : SESSION_IDLE_MS;
      if (now - session.lastSeen > idleLimit) {
        this.events = this.events.filter((event) => event.target !== id);
        this.sessions.delete(id);
        changed = true;
      }
    }
    if (changed) {
      this.broadcastParticipants();
    }
  }

  /* ─────────────────────────── HTTP ─────────────────────────── */

  private async handle(req: http.IncomingMessage, res: http.ServerResponse): Promise<void> {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "no-referrer");

    let url: URL;
    try {
      url = new URL(req.url ?? "/", "http://room.local");
    } catch {
      this.sendJson(res, 400, { ok: false, message: "잘못된 요청입니다." });
      return;
    }

    try {
      if (req.method === "GET" && (url.pathname === "/" || url.pathname === "/index.html")) {
        this.sendHtml(res, this.landingPage());
        return;
      }
      if (req.method === "GET" && url.pathname === "/api/ping") {
        this.sendJson(res, 200, {
          ok: true,
          app: "SkriptTool",
          room: { id: this.roomId, name: this.roomName, rootName: this.rootName },
          requiresPassword: true,
          participants: this.sessions.size + 1
        });
        return;
      }
      if (req.method === "POST" && url.pathname === "/api/join") {
        await this.handleJoin(req, res);
        return;
      }

      const session = this.authenticate(req);
      if (!session) {
        this.sendJson(res, 401, { ok: false, message: "방에 다시 입장해 주세요. (연결이 만료되었습니다)" });
        return;
      }
      // 내보내진 참가자는 "내보냈습니다" 알림만 받을 수 있습니다.
      if (session.kicked && !(req.method === "GET" && url.pathname === "/api/events")) {
        this.sendJson(res, 403, { ok: false, message: "방장이 방에서 내보냈습니다." });
        return;
      }

      if (req.method === "GET" && url.pathname === "/api/snapshot") {
        await this.handleSnapshot(res, session);
        return;
      }
      if (req.method === "GET" && url.pathname === "/api/events") {
        this.handleEvents(res, url, session);
        return;
      }
      if (req.method === "GET" && url.pathname === "/api/file") {
        await this.handleReadFile(res, url, session);
        return;
      }
      if (req.method === "PUT" && url.pathname === "/api/file") {
        await this.handleWriteFile(req, res, session);
        return;
      }
      if (req.method === "POST" && url.pathname === "/api/file") {
        await this.handleCreateFile(req, res, session);
        return;
      }
      if (req.method === "POST" && url.pathname === "/api/folder") {
        await this.handleCreateFolder(req, res, session);
        return;
      }
      if (req.method === "POST" && url.pathname === "/api/rename") {
        await this.handleRename(req, res, session);
        return;
      }
      if (req.method === "POST" && url.pathname === "/api/delete") {
        await this.handleDelete(req, res, session);
        return;
      }
      if (req.method === "POST" && url.pathname === "/api/leave") {
        this.sessions.delete(session.id);
        this.events = this.events.filter((event) => event.target !== session.id);
        this.broadcastParticipants();
        this.sendJson(res, 200, { ok: true });
        return;
      }

      this.sendJson(res, 404, { ok: false, message: "없는 요청입니다." });
    } catch (error) {
      const message = error instanceof Error ? error.message : "서버에서 알 수 없는 오류가 발생했습니다.";
      if (!res.headersSent) {
        this.sendJson(res, 500, { ok: false, message });
      }
    }
  }

  private async handleJoin(req: http.IncomingMessage, res: http.ServerResponse): Promise<void> {
    const body = await this.readJson(req);
    const ip = this.clientIp(req);
    const limited = this.limiter.check(ip);
    if (limited.blocked) {
      this.sendJson(res, 429, {
        ok: false,
        message: `비밀번호를 여러 번 틀렸습니다. ${limited.retryAfterSec}초 뒤에 다시 시도해 주세요.`,
        retryAfterSec: limited.retryAfterSec
      });
      return;
    }
    if (!this.running) {
      this.sendJson(res, 503, { ok: false, message: "방이 닫혔습니다. 방장에게 새 방 코드를 받아 주세요." });
      return;
    }
    const password = typeof body.password === "string" ? body.password : "";
    if (!verifyRoomPassword(password, this.passwordHash)) {
      this.limiter.recordFailure(ip);
      const left = Math.max(0, (this.options.maxFailures ?? 5) - this.limiter.failureCount(ip));
      this.sendJson(res, 401, {
        ok: false,
        message:
          left > 0
            ? `방 비밀번호가 맞지 않습니다. (남은 시도 ${left}회)`
            : "방 비밀번호를 여러 번 틀렸습니다. 잠시 뒤에 다시 시도해 주세요.",
        attemptsLeft: left
      });
      return;
    }
    this.limiter.recordSuccess(ip);

    const nickname = normalizeNickname(body.nickname, "참가자");
    const session: Session = {
      id: sessionId(),
      token: `t_${Buffer.from(`${this.roomId}:${Date.now()}:${Math.random()}`).toString("base64url").slice(0, 32)}`,
      nickname,
      permission: this.defaultPermission,
      joinedAt: nowIso(),
      lastSeen: Date.now(),
      ip
    };
    this.sessions.set(session.id, session);
    this.pushEvent({
      type: "participants",
      at: nowIso(),
      participants: this.participants(),
      message: `${nickname} 님이 들어왔습니다.`
    });
    this.emitState();

    this.sendJson(res, 200, {
      ok: true,
      token: session.token,
      /** 지금까지의 이벤트 번호 — 새로 들어온 참가자가 지난 이벤트를 몰아 받지 않게 합니다. */
      seq: this.seq,
      self: { id: session.id, nickname: session.nickname, permission: session.permission, joinedAt: session.joinedAt },
      room: { id: this.roomId, name: this.roomName, rootName: this.rootName },
      entries: await collectSkriptFiles(this.rootPath),
      config: await this.readConfigText(),
      participants: this.participants()
    });
  }

  private async handleSnapshot(res: http.ServerResponse, session: Session): Promise<void> {
    this.sendJson(res, 200, {
      ok: true,
      room: { id: this.roomId, name: this.roomName, rootName: this.rootName },
      self: { id: session.id, nickname: session.nickname, permission: session.permission, joinedAt: session.joinedAt },
      entries: await collectSkriptFiles(this.rootPath),
      config: await this.readConfigText(),
      participants: this.participants()
    });
  }

  private handleEvents(res: http.ServerResponse, url: URL, session: Session): void {
    const since = Math.max(0, Number(url.searchParams.get("since") ?? 0) || 0);
    const waitMsRaw = Number(url.searchParams.get("wait") ?? 0) || 0;
    const waitMs = Math.max(0, Math.min(MAX_WAIT_MS, waitMsRaw * 1000));
    session.lastSeen = Date.now();

    const fresh = this.eventsSince(since, session.id);
    if (fresh.length > 0 || waitMs < MIN_WAIT_MS) {
      this.sendJson(res, 200, { ok: true, seq: this.seq, events: fresh });
      if (session.kicked) {
        this.sessions.delete(session.id);
      }
      return;
    }

    const waiter: Waiter = {
      since,
      sessionId: session.id,
      respond: (events) => {
        if (res.writableEnded) {
          return;
        }
        this.sendJson(res, 200, { ok: true, seq: this.seq, events });
      },
      timer: setTimeout(() => {
        this.waiters.delete(waiter);
        if (!res.writableEnded) {
          this.sendJson(res, 200, { ok: true, seq: this.seq, events: [] });
        }
      }, waitMs)
    };
    waiter.timer.unref?.();
    this.waiters.add(waiter);
    // 클라이언트가 끊으면 기다리던 자리를 정리합니다.
    res.on("close", () => {
      if (this.waiters.delete(waiter)) {
        clearTimeout(waiter.timer);
      }
    });
  }

  private async handleReadFile(res: http.ServerResponse, url: URL, session: Session): Promise<void> {
    const resolved = await resolveRoomPath(this.rootPath, url.searchParams.get("path") ?? "");
    if (!resolved.ok) {
      this.sendJson(res, 400, { ok: false, message: resolved.message });
      return;
    }
    if (!isSkriptFileName(resolved.relativePath)) {
      this.sendJson(res, 400, { ok: false, message: ".sk 파일만 열 수 있습니다." });
      return;
    }
    try {
      const content = await fs.readFile(resolved.absolutePath, "utf8");
      const stats = await fs.stat(resolved.absolutePath);
      this.sendJson(res, 200, {
        ok: true,
        path: resolved.relativePath,
        content,
        mtime: stats.mtime.toISOString(),
        by: session.id
      });
    } catch {
      this.sendJson(res, 404, { ok: false, message: "파일을 찾을 수 없습니다. 다른 참가자가 지웠을 수 있습니다." });
    }
  }

  private async handleWriteFile(req: http.IncomingMessage, res: http.ServerResponse, session: Session): Promise<void> {
    if (!this.requireWrite(res, session)) {
      return;
    }
    const body = await this.readJson(req);
    const resolved = await resolveRoomPath(this.rootPath, typeof body.path === "string" ? body.path : "");
    if (!resolved.ok) {
      this.sendJson(res, 400, { ok: false, message: resolved.message });
      return;
    }
    if (!isSkriptFileName(resolved.relativePath)) {
      this.sendJson(res, 400, { ok: false, message: ".sk 파일만 저장할 수 있습니다." });
      return;
    }
    const content = typeof body.content === "string" ? body.content : "";
    try {
      await fs.mkdir(path.dirname(resolved.absolutePath), { recursive: true });
      await fs.writeFile(resolved.absolutePath, content, "utf8");
      this.pushEvent({
        type: "file-changed",
        at: nowIso(),
        path: resolved.relativePath,
        by: session.id,
        nickname: session.nickname
      });
      this.sendJson(res, 200, { ok: true, path: resolved.relativePath, bytes: Buffer.byteLength(content, "utf8") });
    } catch (error) {
      this.sendJson(res, 500, { ok: false, message: `파일을 저장하지 못했습니다: ${(error as Error).message}` });
    }
  }

  private async handleCreateFile(req: http.IncomingMessage, res: http.ServerResponse, session: Session): Promise<void> {
    if (!this.requireWrite(res, session)) {
      return;
    }
    const body = await this.readJson(req);
    const resolved = await resolveRoomPath(this.rootPath, typeof body.path === "string" ? body.path : "");
    if (!resolved.ok) {
      this.sendJson(res, 400, { ok: false, message: resolved.message });
      return;
    }
    if (!isSkriptFileName(resolved.relativePath)) {
      this.sendJson(res, 400, { ok: false, message: ".sk 파일만 만들 수 있습니다." });
      return;
    }
    const content = typeof body.content === "string" ? body.content : "";
    try {
      await fs.mkdir(path.dirname(resolved.absolutePath), { recursive: true });
      await fs.writeFile(resolved.absolutePath, content, { encoding: "utf8", flag: "wx" });
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "EEXIST") {
        this.sendJson(res, 409, { ok: false, message: "이미 같은 이름의 파일이 있습니다." });
        return;
      }
      this.sendJson(res, 500, { ok: false, message: `파일을 만들지 못했습니다: ${(error as Error).message}` });
      return;
    }
    this.pushEvent({
      type: "file-created",
      at: nowIso(),
      path: resolved.relativePath,
      by: session.id,
      nickname: session.nickname
    });
    this.sendJson(res, 200, { ok: true, path: resolved.relativePath });
  }

  private async handleCreateFolder(req: http.IncomingMessage, res: http.ServerResponse, session: Session): Promise<void> {
    if (!this.requireWrite(res, session)) {
      return;
    }
    const body = await this.readJson(req);
    const resolved = await resolveRoomPath(this.rootPath, typeof body.path === "string" ? body.path : "");
    if (!resolved.ok) {
      this.sendJson(res, 400, { ok: false, message: resolved.message });
      return;
    }
    try {
      await fs.mkdir(resolved.absolutePath, { recursive: true });
    } catch (error) {
      this.sendJson(res, 500, { ok: false, message: `폴더를 만들지 못했습니다: ${(error as Error).message}` });
      return;
    }
    this.pushEvent({
      type: "folder-created",
      at: nowIso(),
      path: resolved.relativePath,
      by: session.id,
      nickname: session.nickname
    });
    this.sendJson(res, 200, { ok: true, path: resolved.relativePath });
  }

  private async handleRename(req: http.IncomingMessage, res: http.ServerResponse, session: Session): Promise<void> {
    if (!this.requireWrite(res, session)) {
      return;
    }
    const body = await this.readJson(req);
    const from = await resolveRoomPath(this.rootPath, typeof body.from === "string" ? body.from : "");
    if (!from.ok) {
      this.sendJson(res, 400, { ok: false, message: from.message });
      return;
    }
    const to = await resolveRoomPath(this.rootPath, typeof body.to === "string" ? body.to : "");
    if (!to.ok) {
      this.sendJson(res, 400, { ok: false, message: to.message });
      return;
    }
    if (!isSkriptFileName(to.relativePath) || !isSkriptFileName(from.relativePath)) {
      this.sendJson(res, 400, { ok: false, message: ".sk 파일만 이름을 바꿀 수 있습니다." });
      return;
    }
    try {
      await fs.mkdir(path.dirname(to.absolutePath), { recursive: true });
      await fs.rename(from.absolutePath, to.absolutePath);
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      this.sendJson(res, code === "ENOENT" ? 404 : 500, {
        ok: false,
        message:
          code === "ENOENT"
            ? "이름을 바꿀 파일을 찾을 수 없습니다."
            : `이름을 바꾸지 못했습니다: ${(error as Error).message}`
      });
      return;
    }
    this.pushEvent({
      type: "file-renamed",
      at: nowIso(),
      from: from.relativePath,
      to: to.relativePath,
      by: session.id,
      nickname: session.nickname
    });
    this.sendJson(res, 200, { ok: true, path: to.relativePath, from: from.relativePath });
  }

  private async handleDelete(req: http.IncomingMessage, res: http.ServerResponse, session: Session): Promise<void> {
    if (!this.requireWrite(res, session)) {
      return;
    }
    const body = await this.readJson(req);
    const resolved = await resolveRoomPath(this.rootPath, typeof body.path === "string" ? body.path : "");
    if (!resolved.ok) {
      this.sendJson(res, 400, { ok: false, message: resolved.message });
      return;
    }
    try {
      const stats = await fs.lstat(resolved.absolutePath);
      if (stats.isDirectory()) {
        // 폴더는 비어 있을 때만 지웁니다. (실수로 통째 지우는 일 방지)
        const entries = await fs.readdir(resolved.absolutePath);
        if (entries.length > 0) {
          this.sendJson(res, 400, { ok: false, message: "폴더가 비어 있지 않습니다. 안의 파일을 먼저 지워 주세요." });
          return;
        }
        await fs.rmdir(resolved.absolutePath);
      } else {
        await fs.unlink(resolved.absolutePath);
      }
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      this.sendJson(res, code === "ENOENT" ? 404 : 500, {
        ok: false,
        message: code === "ENOENT" ? "이미 지워졌거나 없는 파일입니다." : `지우지 못했습니다: ${(error as Error).message}`
      });
      return;
    }
    this.pushEvent({
      type: "file-deleted",
      at: nowIso(),
      path: resolved.relativePath,
      by: session.id,
      nickname: session.nickname
    });
    this.sendJson(res, 200, { ok: true, path: resolved.relativePath });
  }

  private requireWrite(res: http.ServerResponse, session: Session): boolean {
    if (session.permission === "write") {
      return true;
    }
    this.sendJson(res, 403, {
      ok: false,
      message: "읽기 전용 권한입니다. 방장에게 편집 권한을 받아야 저장할 수 있습니다."
    });
    return false;
  }

  private authenticate(req: http.IncomingMessage): Session | null {
    const header = req.headers.authorization ?? "";
    const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
    if (!token) {
      return null;
    }
    for (const session of this.sessions.values()) {
      if (session.token === token) {
        session.lastSeen = Date.now();
        return session;
      }
    }
    return null;
  }

  private clientIp(req: http.IncomingMessage): string {
    // 터널·프록시 뒤에서도 실제 손님을 구분할 수 있게 전달 헤더를 봅니다.
    const forwarded = req.headers["x-forwarded-for"];
    const first = Array.isArray(forwarded) ? forwarded[0] : forwarded;
    if (typeof first === "string" && first.trim()) {
      return first.split(",")[0].trim();
    }
    return req.socket.remoteAddress ?? "unknown";
  }

  private async readJson(req: http.IncomingMessage): Promise<Record<string, unknown>> {
    const raw = await new Promise<string>((resolve, reject) => {
      let size = 0;
      const chunks: Buffer[] = [];
      req.on("data", (chunk: Buffer) => {
        size += chunk.length;
        if (size > ROOM_MAX_BODY_BYTES * 2) {
          reject(new Error("요청이 너무 큽니다. (파일은 1MB 까지 저장할 수 있습니다)"));
          req.destroy();
          return;
        }
        chunks.push(chunk);
      });
      req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
      req.on("error", reject);
    });
    if (!raw.trim()) {
      return {};
    }
    try {
      const parsed = JSON.parse(raw) as unknown;
      return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : {};
    } catch {
      throw new Error("요청 내용을 읽지 못했습니다.");
    }
  }

  private async readConfigText(): Promise<string | null> {
    try {
      return await fs.readFile(path.join(this.rootPath, CONFIG_FILE), "utf8");
    } catch {
      return null;
    }
  }

  private sendJson(res: http.ServerResponse, status: number, payload: unknown): void {
    if (res.writableEnded) {
      return;
    }
    const body = JSON.stringify(payload);
    res.writeHead(status, {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Length": Buffer.byteLength(body)
    });
    res.end(body);
  }

  private sendHtml(res: http.ServerResponse, html: string): void {
    if (res.writableEnded) {
      return;
    }
    res.writeHead(200, {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Length": Buffer.byteLength(html)
    });
    res.end(html);
  }

  /** 브라우저로 주소를 열었을 때 보이는 안내 (앱에서 방 코드로 들어오라고 알려 줍니다) */
  private landingPage(): string {
    const name = this.roomName.replace(/[<>&"]/g, (char) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "\"": "&quot;" })[char] ?? char);
    return `<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><title>SkriptTool 원격 방 · ${name}</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
  body{margin:0;min-height:100vh;display:grid;place-items:center;background:#12161d;color:#e6edf3;font-family:system-ui,"Malgun Gothic",sans-serif}
  main{max-width:420px;padding:32px;border:1px solid #2a3342;border-radius:16px;background:#171d26;text-align:center}
  h1{font-size:20px;margin:0 0 8px}p{color:#9aa7b8;line-height:1.6;font-size:14px}
  code{background:#0e131a;padding:2px 6px;border-radius:6px;color:#8bd5a0}
</style></head>
<body><main>
  <h1>SkriptTool 원격 방</h1>
  <p><strong>${name}</strong> 방이 열려 있습니다.</p>
  <p>이 창은 안내용입니다. SkriptTool 앱에서 <code>방 입장</code>을 눌러<br>방 코드와 비밀번호로 들어와 주세요.</p>
  <p style="font-size:12px;color:#6b7a8d">참가자 ${this.sessions.size}명 접속 중</p>
</main></body></html>`;
  }
}

/** 편의 함수 — 옵션으로 바로 방을 엽니다. */
export async function openRoomHost(options: RoomHostOptions): Promise<RoomHostServer> {
  const server = new RoomHostServer(options);
  await server.start();
  return server;
}

/** 방 코드 없이 주소만 알 때 상대 경로 검사를 그대로 쓸 수 있게 내보냅니다. */
export { normalizeRoomRelativePath };
