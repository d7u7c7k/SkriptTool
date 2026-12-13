/**
 * 원격 방(워크스페이스 공유)의 공용 규칙 — 방 코드 · 비밀번호 · 경로 안전장치.
 *
 * 외부 npm 패키지 없이 Node 표준 기능(http·crypto·path)만 씁니다.
 * 이 파일은 소켓을 열지 않는 순수 함수 모음이라, `npm run verify:completion` 이
 * 방 코드 인코딩/디코딩, 비밀번호 비교, 연속 실패 잠금, 경로 탈출 차단을 직접 검사합니다.
 * (실제 서버는 electron/roomHost.cts, 접속은 electron/roomClient.cts 가 맡습니다.)
 */
import { Buffer } from "node:buffer";
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

/** 방 코드 앞에 붙는 표식. 채팅으로 붙여 넣어도 어디서 온 코드인지 알아보게 합니다. */
export const ROOM_CODE_PREFIX = "SKR-";
/** 방 코드 형식 버전 (나중에 형식이 바뀌면 이 값으로 구분합니다) */
export const ROOM_CODE_VERSION = 1;
/** 같은 공유기 안에서 쓰기 좋은 기본 포트 (비어 있으면 이 포트부터 시도) */
export const ROOM_DEFAULT_PORT = 47800;
/** 비밀번호를 이만큼 틀리면 잠시 막습니다. */
export const ROOM_MAX_FAILURES = 5;
/** 잠기는 시간 */
export const ROOM_LOCK_MS = 60_000;
/** 이 시간 안의 실패만 셉니다. */
export const ROOM_FAILURE_WINDOW_MS = 5 * 60_000;
/** 방 코드에 담는 주소 길이 상한 (터널 도메인도 들어감) */
const MAX_HOST_LENGTH = 180;
/** 한 요청 본문 상한 (파일 한 개 = 1MB) */
export const ROOM_MAX_BODY_BYTES = 1024 * 1024;
/** 닉네임 길이 상한 */
export const ROOM_MAX_NICKNAME = 24;
/** 방 파일 상대 경로 길이 상한 */
const MAX_RELATIVE_PATH = 400;
/** 방 비밀번호 최소 길이 */
export const ROOM_MIN_PASSWORD = 4;

export type RoomPermission = "write" | "read";

/** 방 코드에 담기는 내용 (비밀번호는 담지 않습니다) */
export type RoomCodePayload = {
  v: number;
  /** 접속 호스트 (IP 또는 터널 도메인). 스킴·경로는 넣지 않습니다. */
  h: string;
  /** 포트 */
  p: number;
  /** https 로 접속해야 하는지 (터널·리버스 프록시) */
  s?: 1;
  /** 방 식별자 — 방을 다시 열면 새 값이라 옛 코드로는 못 들어옵니다. */
  r: string;
};

export type RoomAddress = {
  host: string;
  port: number;
  secure: boolean;
};

export type RoomCodeResult =
  | { ok: true; payload: RoomCodePayload; address: RoomAddress }
  | { ok: false; message: string };

/* ───────────────────────────── 방 식별자 ───────────────────────────── */

/** 방 식별자 8자 (헷갈리는 0·1·l·o 는 뺀 base32) */
export function createRoomId(): string {
  const alphabet = "abcdefghijkmnpqrstuvwxyz23456789";
  const bytes = randomBytes(8);
  let out = "";
  for (let index = 0; index < 8; index += 1) {
    out += alphabet[bytes[index] % alphabet.length];
  }
  return out;
}

/** 사람이 옮겨 적기 쉬운 비밀번호 (헷갈리는 글자 제외, 기본 8자) */
export function createRoomPassword(length = 8): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = randomBytes(Math.max(4, Math.min(32, length)));
  let out = "";
  for (const byte of bytes) {
    out += alphabet[byte % alphabet.length];
  }
  return out;
}

/* ───────────────────────────── 방 코드 ───────────────────────────── */

/**
 * 주소 문자열을 방 코드에 담을 수 있는 모양으로 다듬습니다.
 *   "192.168.0.12"              → { host, port: 47800, secure: false }
 *   "192.168.0.12:47800"        → 그대로
 *   "http://1.2.3.4:47800"      → 스킴에서 secure 판단
 *   "https://abc.trycloudflare.com" → { host: "abc.trycloudflare.com", port: 443, secure: true }
 */
export function parseRoomAddress(
  input: unknown,
  fallbackPort = ROOM_DEFAULT_PORT
): { ok: true; address: RoomAddress } | { ok: false; message: string } {
  if (typeof input !== "string" || !input.trim()) {
    return { ok: false, message: "접속 주소를 입력해 주세요. 예: 192.168.0.12:47800" };
  }
  const raw = input.trim();
  if (/\s/.test(raw)) {
    return { ok: false, message: "주소에는 공백을 넣을 수 없습니다. 예: 192.168.0.12:47800" };
  }

  let secure = false;
  let rest = raw;
  const schemeMatch = raw.match(/^([a-z][a-z0-9+.-]*):\/\//i);
  if (schemeMatch) {
    const scheme = schemeMatch[1].toLowerCase();
    if (scheme !== "http" && scheme !== "https") {
      return { ok: false, message: "http:// 또는 https:// 주소만 쓸 수 있습니다." };
    }
    secure = scheme === "https";
    rest = raw.slice(schemeMatch[0].length);
  }
  // 끝의 슬래시·경로는 방 코드에 넣지 않습니다.
  rest = rest.replace(/\/+$/, "");
  const slash = rest.indexOf("/");
  if (slash >= 0) {
    rest = rest.slice(0, slash);
  }

  // IPv6 대괄호 표기 [::1]:47800
  let hostPart = rest;
  let portText = "";
  const bracket = rest.match(/^\[([^\]]+)\](?::(\d{1,5}))?$/);
  if (bracket) {
    hostPart = bracket[1];
    portText = bracket[2] ?? "";
  } else {
    const lastColon = rest.lastIndexOf(":");
    if (lastColon > 0 && rest.indexOf(":") === lastColon) {
      hostPart = rest.slice(0, lastColon);
      portText = rest.slice(lastColon + 1);
    }
  }

  const host = hostPart.trim().toLowerCase();
  if (!host) {
    return { ok: false, message: "주소의 호스트가 비어 있습니다." };
  }
  if (host.length > MAX_HOST_LENGTH) {
    return { ok: false, message: "주소가 너무 깁니다. IP 또는 터널 주소를 넣어 주세요." };
  }
  if (!/^[a-z0-9._:-]+$/.test(host)) {
    return { ok: false, message: "주소에는 IP 또는 도메인만 넣을 수 있습니다. (경로·물음표는 빼 주세요)" };
  }
  // 점이 없는 한 단어는 도메인이 아니라 오타일 가능성이 큽니다 (localhost·IPv6 은 예외).
  if (host !== "localhost" && !host.includes(".") && !host.includes(":")) {
    return {
      ok: false,
      message: "주소가 올바르지 않습니다. 예: 192.168.0.12:47800 또는 abc.trycloudflare.com"
    };
  }
  if (portText && !/^\d{1,5}$/.test(portText)) {
    return { ok: false, message: "포트는 숫자여야 합니다. 예: 192.168.0.12:47800" };
  }
  const port = portText ? Number(portText) : secure ? 443 : fallbackPort;
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    return { ok: false, message: "포트는 1~65535 사이여야 합니다." };
  }
  return { ok: true, address: { host, port, secure } };
}

/** 주소를 http(s)://host:port 모양으로. 기본 포트는 생략합니다. */
export function formatRoomAddress(address: RoomAddress): string {
  const scheme = address.secure ? "https" : "http";
  const host = address.host.includes(":") && !address.host.startsWith("[") ? `[${address.host}]` : address.host;
  const defaultPort = address.secure ? 443 : 80;
  return address.port === defaultPort ? `${scheme}://${host}` : `${scheme}://${host}:${address.port}`;
}

/** 방 코드 만들기 — `SKR-<base64url(JSON)>`. 비밀번호는 들어가지 않습니다. */
export function encodeRoomCode(payload: RoomCodePayload): string {
  const clean: RoomCodePayload = {
    v: ROOM_CODE_VERSION,
    h: String(payload.h ?? "").trim().toLowerCase(),
    p: Math.trunc(Number(payload.p)),
    r: String(payload.r ?? "")
  };
  if (payload.s) {
    clean.s = 1;
  }
  return `${ROOM_CODE_PREFIX}${Buffer.from(JSON.stringify(clean), "utf8").toString("base64url")}`;
}

/**
 * 방 코드 읽기.
 *  - `SKR-...` 코드
 *  - 그냥 `192.168.0.12:47800` 주소 (방 식별자 없이 주소만 아는 경우)
 * 채팅에서 복사하면 줄바꿈·공백이 섞일 수 있어 모두 걷어 내고 읽습니다.
 */
export function decodeRoomCode(input: unknown, fallbackPort = ROOM_DEFAULT_PORT): RoomCodeResult {
  if (typeof input !== "string" || !input.trim()) {
    return { ok: false, message: "방 코드를 입력해 주세요." };
  }
  const compact = input.replace(/\s+/g, "");
  const looksLikeCode = /^skr-/i.test(compact);

  if (!looksLikeCode) {
    // 주소만 붙여 넣은 경우 — 방 식별자는 비웁니다(아무 방이나 받아 줍니다).
    const parsed = parseRoomAddress(compact, fallbackPort);
    if (!parsed.ok) {
      return {
        ok: false,
        message: "방 코드가 올바르지 않습니다. `SKR-…` 코드를 그대로 붙여 넣어 주세요."
      };
    }
    return {
      ok: true,
      address: parsed.address,
      payload: { v: ROOM_CODE_VERSION, h: parsed.address.host, p: parsed.address.port, ...(parsed.address.secure ? { s: 1 as const } : {}), r: "" }
    };
  }

  const body = compact.slice(compact.indexOf("-") + 1);
  let decoded: unknown;
  try {
    const json = Buffer.from(body, "base64url").toString("utf8");
    decoded = JSON.parse(json) as unknown;
  } catch {
    return { ok: false, message: "방 코드를 읽지 못했습니다. 코드를 복사한 그대로 붙여 넣어 주세요." };
  }

  if (!decoded || typeof decoded !== "object") {
    return { ok: false, message: "방 코드 내용이 비어 있습니다. 호스트에게 코드를 다시 받아 주세요." };
  }
  const raw = decoded as Partial<RoomCodePayload>;
  const host = typeof raw.h === "string" ? raw.h.trim().toLowerCase() : "";
  const port = Number(raw.p);
  if (!host || !/^[a-z0-9._:-]+$/.test(host) || host.length > MAX_HOST_LENGTH) {
    return { ok: false, message: "방 코드의 접속 주소가 올바르지 않습니다. 호스트에게 코드를 다시 받아 주세요." };
  }
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    return { ok: false, message: "방 코드의 포트가 올바르지 않습니다. 호스트에게 코드를 다시 받아 주세요." };
  }
  return {
    ok: true,
    address: { host, port, secure: raw.s === 1 },
    payload: {
      v: Number(raw.v) || ROOM_CODE_VERSION,
      h: host,
      p: port,
      ...(raw.s === 1 ? { s: 1 as const } : {}),
      r: typeof raw.r === "string" ? raw.r : ""
    }
  };
}

/** 방 코드를 사람에게 보여 줄 네 덩어리 (읽기 쉽게) */
export function roomCodeGroups(code: string): string {
  const body = code.startsWith(ROOM_CODE_PREFIX) ? code.slice(ROOM_CODE_PREFIX.length) : code;
  const chunks = body.match(/.{1,12}/g) ?? [];
  return chunks.join(" ");
}

/* ───────────────────────────── 비밀번호 ───────────────────────────── */

/** 비밀번호 규칙 확인. 문제가 없으면 null. */
export function roomPasswordProblem(password: unknown): string | null {
  if (typeof password !== "string" || !password) {
    return "방 비밀번호를 입력해 주세요.";
  }
  if (password.length < ROOM_MIN_PASSWORD) {
    return `방 비밀번호는 ${ROOM_MIN_PASSWORD}자 이상이어야 합니다.`;
  }
  if (password.length > 128) {
    return "방 비밀번호가 너무 깁니다. 128자 이하로 정해 주세요.";
  }
  return null;
}

/**
 * 비밀번호를 저장용 해시로 바꿉니다 (scrypt + 무작위 salt).
 * 메모리에만 두지만, 평문을 오래 들고 있지 않도록 해시로 비교합니다.
 */
export function hashRoomPassword(password: string, salt = randomBytes(16).toString("hex")): { salt: string; hash: string } {
  const derived = scryptSync(String(password), salt, 32);
  return { salt, hash: derived.toString("hex") };
}

/**
 * 입력한 비밀번호가 맞는지 확인합니다.
 * 비교는 `crypto.timingSafeEqual` 로 해서, 틀렸을 때 걸리는 시간으로 글자를 알아내지 못하게 합니다.
 */
export function verifyRoomPassword(password: string, stored: { salt: string; hash: string }): boolean {
  if (!stored || typeof stored.salt !== "string" || typeof stored.hash !== "string") {
    return false;
  }
  let expected: Buffer;
  try {
    expected = Buffer.from(stored.hash, "hex");
  } catch {
    return false;
  }
  const actual = scryptSync(String(password), stored.salt, 32);
  if (expected.length !== actual.length) {
    // 길이가 다르면 timingSafeEqual 이 예외를 내므로, 같은 길이 버퍼로 한 번 더 비교합니다.
    timingSafeEqual(actual, actual);
    return false;
  }
  return timingSafeEqual(actual, expected);
}

/* ─────────────────────── 연속 실패 잠금(rate limit) ─────────────────────── */

export type RateLimitConfig = {
  maxFailures: number;
  windowMs: number;
  lockMs: number;
};

export const DEFAULT_RATE_LIMIT: RateLimitConfig = {
  maxFailures: ROOM_MAX_FAILURES,
  windowMs: ROOM_FAILURE_WINDOW_MS,
  lockMs: ROOM_LOCK_MS
};

/**
 * 비밀번호를 연속으로 틀린 곳(IP)을 잠시 막습니다.
 * 시계를 밖에서 넣을 수 있어 검증 스크립트가 시간을 앞당겨 시험할 수 있습니다.
 */
export class AuthRateLimiter {
  private readonly failures = new Map<string, number[]>();
  private readonly config: RateLimitConfig;
  private readonly now: () => number;

  constructor(config: Partial<RateLimitConfig> = {}, now: () => number = () => Date.now()) {
    this.config = { ...DEFAULT_RATE_LIMIT, ...config };
    this.now = now;
  }

  /** 지금 막혀 있는지 + 남은 초 */
  check(key: string): { blocked: boolean; retryAfterSec: number } {
    const list = this.recent(key);
    if (list.length < this.config.maxFailures) {
      return { blocked: false, retryAfterSec: 0 };
    }
    const last = list[list.length - 1];
    const unlockAt = last + this.config.lockMs;
    const remain = unlockAt - this.now();
    if (remain <= 0) {
      // 잠금 시간이 지나면 다시 시도할 수 있습니다.
      this.failures.delete(key);
      return { blocked: false, retryAfterSec: 0 };
    }
    return { blocked: true, retryAfterSec: Math.max(1, Math.ceil(remain / 1000)) };
  }

  recordFailure(key: string): void {
    const list = this.recent(key);
    list.push(this.now());
    this.failures.set(key, list.slice(-this.config.maxFailures * 2));
  }

  recordSuccess(key: string): void {
    this.failures.delete(key);
  }

  /** 검증용 — 지금까지 실패 횟수 */
  failureCount(key: string): number {
    return this.recent(key).length;
  }

  reset(): void {
    this.failures.clear();
  }

  private recent(key: string): number[] {
    const cutoff = this.now() - this.config.windowMs;
    const list = (this.failures.get(key) ?? []).filter((time) => time > cutoff);
    if (list.length === 0) {
      this.failures.delete(key);
    } else {
      this.failures.set(key, list);
    }
    return list;
  }
}

/* ───────────────────────────── 경로 안전장치 ───────────────────────────── */

export type PathResult = { ok: true; relativePath: string } | { ok: false; message: string };

/**
 * 방 안에서 쓸 상대 경로를 다듬고 검사합니다.
 *  - `..` · `.` 조각, 절대 경로, 드라이브 문자, NUL, 제어문자 차단
 *  - 역슬래시는 `/` 로 통일, 중복 슬래시 정리
 * 통과하면 방 루트 기준 상대 경로(`a/b.sk`)를 돌려줍니다.
 */
export function normalizeRoomRelativePath(input: unknown): PathResult {
  if (typeof input !== "string") {
    return { ok: false, message: "경로가 없습니다." };
  }
  const raw = input.trim();
  if (!raw) {
    return { ok: false, message: "경로가 비어 있습니다." };
  }
  if (raw.includes("\0")) {
    return { ok: false, message: "경로에 사용할 수 없는 글자가 있습니다." };
  }
  const unified = raw.replace(/\\/g, "/").replace(/\/{2,}/g, "/");
  if (unified.startsWith("/")) {
    return { ok: false, message: "방 안에서는 절대 경로를 쓸 수 없습니다." };
  }
  if (/^[a-zA-Z]:/.test(unified)) {
    return { ok: false, message: "드라이브 문자로 시작하는 경로는 쓸 수 없습니다." };
  }
  if (/[\u0000-\u001f\u007f]/.test(unified)) {
    return { ok: false, message: "경로에 사용할 수 없는 글자가 있습니다." };
  }
  const segments = unified.split("/").filter((segment) => segment.length > 0);
  if (segments.length === 0) {
    return { ok: false, message: "경로가 비어 있습니다." };
  }
  for (const segment of segments) {
    if (segment === "." || segment === "..") {
      return { ok: false, message: "상위 폴더(..)로는 나갈 수 없습니다." };
    }
    if (segment.endsWith(".") || segment.endsWith(" ")) {
      return { ok: false, message: "폴더·파일 이름은 마침표나 공백으로 끝날 수 없습니다." };
    }
  }
  const relativePath = segments.join("/");
  if (relativePath.length > MAX_RELATIVE_PATH) {
    return { ok: false, message: "경로가 너무 깁니다." };
  }
  return { ok: true, relativePath };
}

/** Skript 파일인지 (.sk) */
export function isSkriptFileName(name: string): boolean {
  return typeof name === "string" && /\.sk$/i.test(name);
}

/** root 안에 있는 경로인지 (root 자신 포함) */
export function isInsideRoot(root: string, target: string): boolean {
  const relative = path.relative(path.resolve(root), path.resolve(target));
  return relative === "" || (!relative.startsWith("..") && !path.isAbsolute(relative));
}

/**
 * 방 밖으로 나가려는 경로를 막습니다.
 *   1) 문자열 검사(`..`, 절대 경로 …)
 *   2) `path.resolve` 결과가 방 루트 안인지
 *   3) 실제 파일 시스템 기준(realpath)으로도 방 루트 안인지 — 심볼릭 링크 탈출 차단
 * 아직 없는 파일은 가장 가까운 기존 상위 폴더의 realpath 로 확인합니다.
 */
export async function resolveRoomPath(
  root: string,
  relativePath: string
): Promise<{ ok: true; absolutePath: string; relativePath: string } | { ok: false; message: string }> {
  const normalized = normalizeRoomRelativePath(relativePath);
  if (!normalized.ok) {
    return normalized;
  }
  const rootPath = path.resolve(root);
  const target = path.resolve(rootPath, normalized.relativePath);
  if (target === rootPath) {
    return { ok: false, message: "방 폴더 자체는 파일로 다룰 수 없습니다." };
  }
  if (!isInsideRoot(rootPath, target)) {
    return { ok: false, message: "방 폴더 밖의 경로에는 접근할 수 없습니다." };
  }

  // 심볼릭 링크로 방 밖을 가리키는지 실제 경로로 확인합니다.
  let realRoot: string;
  try {
    realRoot = await fs.realpath(rootPath);
  } catch {
    return { ok: false, message: "공유 폴더를 찾을 수 없습니다. 호스트에서 폴더를 다시 선택해 주세요." };
  }

  let existing = target;
  for (let depth = 0; depth < 64; depth += 1) {
    try {
      const realTarget = await fs.realpath(existing);
      if (!isInsideRoot(realRoot, realTarget)) {
        return { ok: false, message: "방 폴더 밖을 가리키는 링크에는 접근할 수 없습니다." };
      }
      return { ok: true, absolutePath: target, relativePath: normalized.relativePath };
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
        return { ok: false, message: "경로를 확인하지 못했습니다." };
      }
      const parent = path.dirname(existing);
      if (parent === existing || !isInsideRoot(rootPath, parent)) {
        break;
      }
      existing = parent;
    }
  }
  // 여기까지 왔으면 부모가 하나도 없습니다 → 만들어야 하는 새 폴더/파일.
  return { ok: true, absolutePath: target, relativePath: normalized.relativePath };
}

/** 닉네임 다듬기 (제어문자 제거, 길이 제한). 비어 있으면 기본값. */
export function normalizeNickname(input: unknown, fallback = "참가자"): string {
  const text = typeof input === "string" ? input : "";
  const cleaned = text
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, ROOM_MAX_NICKNAME);
  return cleaned || fallback;
}

/** 방 이름 다듬기 (빈 이름이면 공유 폴더 이름을 씁니다) */
export function normalizeRoomName(input: unknown, fallback = "Skript 방"): string {
  const text = typeof input === "string" ? input : "";
  const cleaned = text.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 40);
  return cleaned || fallback;
}
