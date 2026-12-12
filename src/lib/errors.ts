/** 오류를 화면에 보여 줄 한 줄 문장으로 바꿉니다. */

/** Electron IPC가 붙이는 접두사(`Error invoking remote method 'x': Error: ...`)를 걷어 냅니다. */
export function stripErrorWrapper(message: string): string {
  return message
    .replace(/^Error invoking remote method '[^']*':\s*/i, "")
    .replace(/^(?:Uncaught\s+)?(?:Error|TypeError|ReferenceError):\s*/i, "")
    .trim();
}

export function describeError(error: unknown): string {
  const raw =
    error instanceof Error && error.message
      ? error.message
      : typeof error === "string"
        ? error
        : "";
  const cleaned = stripErrorWrapper(raw);
  return cleaned || "알 수 없는 오류가 발생했습니다.";
}

export type ErrorNotice = {
  title: string;
  message: string;
  /** 사용자가 다음에 해 볼 수 있는 일 */
  hint?: string;
};
