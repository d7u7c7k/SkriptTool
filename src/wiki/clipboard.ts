/**
 * 코드 한 조각을 클립보드에 넣습니다.
 * Electron·브라우저 모두에서 동작하도록 Clipboard API를 먼저 시도하고,
 * 권한이 없거나 오래된 환경이면 textarea + execCommand로 한 번 더 시도합니다.
 */
export async function copyCodeToClipboard(code: string): Promise<boolean> {
  try {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(code);
      return true;
    }
  } catch {
    // 권한 거부 등 — 아래 대체 방법으로 이어 갑니다.
  }

  try {
    const area = document.createElement("textarea");
    area.value = code;
    area.setAttribute("readonly", "readonly");
    area.style.position = "fixed";
    area.style.top = "-1000px";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

/** 예문 코드를 에디터에 넣을 때 줄 끝 공백·앞뒤 빈 줄을 정리합니다. */
export function cleanExampleCode(code: string): string {
  return code.replace(/\r\n/g, "\n").replace(/[ \t]+$/gm, "").replace(/^\n+|\n+$/g, "");
}
