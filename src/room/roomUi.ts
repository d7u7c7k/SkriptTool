/** 원격 방 화면에서 쓰는 작은 도우미들 */

/** 클립보드 복사 — Electron(file://)에서도 되도록 두 가지 방법을 씁니다. */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* file:// 에서는 보안 정책상 막힐 수 있습니다 — 아래 방법으로 다시 시도합니다. */
  }
  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.top = "-1000px";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const copied = document.execCommand("copy");
    document.body.removeChild(area);
    return copied;
  } catch {
    return false;
  }
}

/** 방 코드를 사람이 읽기 좋게 네 덩어리로 나눕니다. */
export function groupRoomCode(code: string): string {
  const body = code.startsWith("SKR-") ? code.slice(4) : code;
  return (body.match(/.{1,12}/g) ?? []).join(" ");
}

/** ISO 시각 → "오후 9:12" 같은 표시 */
export function timeLabel(iso: string): string {
  const time = Date.parse(iso);
  if (!Number.isFinite(time)) {
    return "";
  }
  return new Date(time).toLocaleTimeString("ko-KR", { hour: "numeric", minute: "2-digit" });
}

/** 사람이 옮겨 적기 쉬운 방 비밀번호 (헷갈리는 0·O·1·I 제외) */
export function randomRoomPassword(length = 8): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = new Uint8Array(Math.max(4, Math.min(32, length)));
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    crypto.getRandomValues(bytes);
  } else {
    for (let index = 0; index < bytes.length; index += 1) {
      bytes[index] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join("");
}

/** 참가자 권한 표기 */
export function permissionLabel(permission: "write" | "read" | undefined): string {
  return permission === "read" ? "읽기 전용" : "읽기+쓰기";
}
