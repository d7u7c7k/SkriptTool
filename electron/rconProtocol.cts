/**
 * Minecraft RCON 패킷 프로토콜 (Source RCON).
 *
 * 외부 npm 패키지 없이 Node 표준 기능만으로 구현합니다. 이 파일은 소켓을 열지 않는
 * 순수 함수 모음이라, `npm run verify:completion` 이 실제 바이트로 인코딩·디코딩을
 * 단위 검증할 수 있습니다. (전송은 electron/rcon.cts 가 맡습니다.)
 *
 * 패킷 형식 (리틀엔디언)
 *   int32  length   = 4(id) + 4(type) + body 바이트 수 + 2(NUL 두 개)
 *   int32  id       = 요청 ID (서버 응답은 요청 ID를 그대로 돌려주고, 인증 실패는 -1)
 *   int32  type     = 3 인증 / 2 명령 / 0 응답
 *   bytes  body     = UTF-8 본문 + 0x00
 *   byte   0x00     = 끝 표시
 */
import { Buffer } from "node:buffer";

export const RCON_TYPE_RESPONSE = 0;
export const RCON_TYPE_COMMAND = 2;
export const RCON_TYPE_AUTH = 3;

/** 서버가 돌려주는 인증 결과 타입 (요청 3 과 같은 값 2 를 씁니다). */
export const RCON_AUTH_RESPONSE = 2;
/** 인증 실패 시 서버가 쓰는 요청 ID */
export const RCON_AUTH_FAILED_ID = -1;
/** 한 패킷 본문 권장 상한 (응답 분할 기준) */
export const RCON_MAX_BODY_BYTES = 1446;
/** `sk reload` 명령 접두사 */
export const RELOAD_COMMAND_ROOT = "sk reload";

export type RconPacket = {
  /** 페이로드 id (인증 실패면 -1) */
  id: number;
  /** 페이로드 type */
  type: number;
  /** 본문 (NUL 제외, UTF-8 디코드) */
  body: string;
  /** 길이 필드에 적힌 값 (= 본문 + 10) */
  length: number;
  /** 이 패킷이 버퍼에서 차지한 전체 바이트 수 (= length + 4) */
  bytes: number;
};

function bodyByteLength(body: string): number {
  return Buffer.byteLength(body, "utf8");
}

/**
 * 패킷 하나를 만듭니다. body 뒤에 NUL 두 개가 붙고, length 는 그 두 개를 포함합니다.
 * (id 4 + type 4 + body + NUL 1 + NUL 1)
 */
export function encodeRconPacket(id: number, type: number, body: string): Buffer {
  const text = String(body ?? "");
  const bodyBytes = bodyByteLength(text);
  const packet = Buffer.alloc(4 + 4 + 4 + bodyBytes + 2);
  packet.writeInt32LE(bodyBytes + 10, 0);
  packet.writeInt32LE(id | 0, 4);
  packet.writeInt32LE(type | 0, 8);
  packet.write(text, 12, bodyBytes, "utf8");
  packet.writeUInt8(0, 12 + bodyBytes);
  packet.writeUInt8(0, 12 + bodyBytes + 1);
  return packet;
}

/**
 * 버퍼 앞머리에서 패킷 하나를 읽습니다. 아직 다 오지 않았으면 null.
 * 길이 필드가 음수이거나 터무니없이 크면(깨진 스트림) 예외를 던집니다.
 */
export function decodeRconPacket(buffer: Buffer): RconPacket | null {
  if (buffer.length < 4) {
    return null;
  }
  const length = buffer.readInt32LE(0);
  if (length < 10 || length > 1024 * 1024) {
    throw new Error(`RCON 패킷 길이가 올바르지 않습니다: ${length}`);
  }
  const total = length + 4;
  if (buffer.length < total) {
    return null;
  }
  const id = buffer.readInt32LE(4);
  const type = buffer.readInt32LE(8);
  const bodyStart = 12;
  const bodyEnd = 4 + length - 2; // 끝 NUL 두 개를 뺀 위치
  const rawBody = buffer.subarray(bodyStart, Math.max(bodyStart, bodyEnd));
  return {
    id,
    type,
    body: rawBody.toString("utf8"),
    length,
    bytes: total
  };
}

/** 스트림 버퍼에서 완성된 패킷을 모두 꺼내고, 남은 조각을 함께 돌려줍니다. */
export function takeRconPackets(buffer: Buffer): { packets: RconPacket[]; rest: Buffer } {
  const packets: RconPacket[] = [];
  let offset = 0;
  for (;;) {
    const packet = decodeRconPacket(buffer.subarray(offset));
    if (!packet) {
      break;
    }
    packets.push(packet);
    offset += packet.bytes;
  }
  return { packets, rest: buffer.subarray(offset) };
}

/** 인증 성공: type 2 이면서 요청 ID 가 그대로 돌아온 패킷 */
export function isAuthSuccess(packet: RconPacket, requestId: number): boolean {
  return packet.type === RCON_AUTH_RESPONSE && packet.id === requestId;
}

/** 인증 실패: 서버가 id -1 로 돌려주는 패킷 */
export function isAuthFailure(packet: RconPacket): boolean {
  return packet.id === RCON_AUTH_FAILED_ID;
}

/**
 * `sk reload` 에 넘길 스크립트 이름을 만듭니다.
 *
 * Skript 의 스크립트 이름은 scripts 폴더 기준 상대 경로입니다
 * (예: `subFolder/hello.sk` → `subFolder/hello`). 파일 이름만 남기면 하위 폴더의
 * 스크립트를 리로드할 때 다른 파일을 찾거나 "찾을 수 없다"고 나옵니다.
 *
 * - 구분자는 `/` 로 통일하고 `.sk` 확장자를 뗍니다.
 * - 절대 경로·상위 이동(`..`)처럼 scripts 폴더 밖을 가리키는 값은 파일 이름만 씁니다.
 * 쓸 수 없는 값이면 null.
 */
export function scriptNameForReload(relativePath: string | null | undefined): string | null {
  if (typeof relativePath !== "string") {
    return null;
  }
  const normalized = relativePath.replace(/\\/g, "/").trim();
  const segments = normalized.split("/").filter((segment) => segment && segment !== ".");
  if (segments.length === 0) {
    return null;
  }
  const outside = /^([A-Za-z]:|\/)/.test(normalized) || segments.some((segment) => segment === "..");
  const base = segments[segments.length - 1];
  const name = (outside ? base : segments.join("/")).replace(/\.sk$/i, "").trim();
  if (!name) {
    return null;
  }
  return name;
}

/** RCON 으로 보낼 명령 문자열. target 이 없으면 전체 리로드입니다. */
export function buildReloadCommand(target: string | null | undefined): string {
  const name = scriptNameForReload(target ?? null);
  if (!name) {
    return `${RELOAD_COMMAND_ROOT} all`;
  }
  return /[\s"]/.test(name) ? `${RELOAD_COMMAND_ROOT} "${name.replace(/"/g, "")}"` : `${RELOAD_COMMAND_ROOT} ${name}`;
}

/** 응답 본문을 화면에 보여 줄 만큼만 정리합니다. */
export function formatRconResponse(text: string, maxLines = 12, maxChars = 1800): string {
  const normalized = String(text ?? "")
    .replace(/\r\n?/g, "\n")
    .replace(/\u00a7[0-9a-fk-or]/gi, "")
    .trim();
  if (!normalized) {
    return "";
  }
  const lines = normalized.split("\n").slice(0, maxLines);
  const clipped = lines.join("\n");
  return clipped.length > maxChars ? `${clipped.slice(0, maxChars)}…` : clipped;
}

/** 호스트·포트 입력을 검증합니다. 잘못된 값은 이유와 함께 되돌려 줍니다. */
export function sanitizeRconEndpoint(
  host: unknown,
  port: unknown
): { ok: true; host: string; port: number } | { ok: false; message: string } {
  const hostText = typeof host === "string" ? host.trim() : "";
  if (!hostText) {
    return { ok: false, message: "RCON 호스트를 입력해 주세요. (기본 127.0.0.1)" };
  }
  if (hostText.length > 253 || /[\s/\\]/.test(hostText)) {
    return { ok: false, message: "호스트 형식이 올바르지 않습니다. 예: 127.0.0.1 또는 play.example.com" };
  }
  const portNumber = typeof port === "number" ? port : Number.parseInt(String(port ?? ""), 10);
  if (!Number.isInteger(portNumber) || portNumber < 1 || portNumber > 65535) {
    return { ok: false, message: "포트는 1~65535 사이 숫자여야 합니다. (기본 25575)" };
  }
  return { ok: true, host: hostText, port: portNumber };
}

/** 응답에 섞인 색상 코드(§a)를 지웁니다. 미리보기·로그용. */
export function stripMinecraftColors(text: string): string {
  return String(text ?? "").replace(/\u00a7[0-9a-fk-or]/gi, "");
}
