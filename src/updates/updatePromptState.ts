/**
 * 업데이트 팝업(새 버전이 출시되었어요 → 다운로드 → 재시작 설치)의 상태 기계.
 *
 * 예전에는 새 버전을 찾으면 화면 오른쪽 위 배너만 떴고, 눌러야 다운로드가 시작됐습니다.
 * 이제는 앱을 켰을 때 새 버전이 있으면 팝업으로 먼저 물어보고(`업데이트` / `나중에`),
 * `업데이트`를 눌렀을 때만 다운로드를 시작합니다. (main: autoUpdater.autoDownload = false)
 *
 * 화면과 무관한 순수 함수만 두어 검증 스크립트가 그대로 확인할 수 있게 했습니다.
 */

export type UpdatePromptPhase = "idle" | "prompt" | "downloading" | "ready" | "error";

export type UpdatePromptState = {
  phase: UpdatePromptPhase;
  /** 팝업이 화면에 떠 있는지 */
  open: boolean;
  /** 새 버전 번호 */
  nextVersion: string | null;
  /** 다운로드 진행률 0~100 */
  percent: number;
  message: string | null;
  /** 이번 실행에서 "나중에"를 눌러 다시 자동으로 열지 않을 버전 */
  dismissedVersion: string | null;
};

export type UpdatePromptStatusLike = {
  state: "idle" | "checking" | "available" | "not-available" | "downloading" | "downloaded" | "error" | "disabled";
  version?: string;
  percent?: number;
  message?: string;
};

export type UpdatePromptEvent =
  | { type: "status"; status: UpdatePromptStatusLike }
  | { type: "later" }
  | { type: "start" }
  | { type: "dismiss" }
  | { type: "reopen" };

export function createUpdatePromptState(): UpdatePromptState {
  return { phase: "idle", open: false, nextVersion: null, percent: 0, message: null, dismissedVersion: null };
}

/** 다운로드를 이미 시작했거나 설치 준비가 끝난 상태인지 */
export function updateInProgress(state: UpdatePromptState): boolean {
  return state.phase === "downloading" || state.phase === "ready";
}

/** 상단·상태바 배지로 팝업을 다시 열 수 있는 상태인지 */
export function canReopenUpdatePrompt(state: UpdatePromptState): boolean {
  return state.phase !== "idle";
}

export function updatePromptReducer(state: UpdatePromptState, event: UpdatePromptEvent): UpdatePromptState {
  switch (event.type) {
    case "status": {
      const status = event.status;
      switch (status.state) {
        case "available": {
          const version = status.version ?? null;
          if (updateInProgress(state)) {
            // 다운로드 중에 같은 알림이 또 와도 진행 상황을 되돌리지 않습니다.
            return state;
          }
          if (version && version === state.dismissedVersion) {
            // "나중에"를 누른 버전은 이번 실행에서 저절로 다시 띄우지 않습니다.
            return { ...state, phase: "prompt", nextVersion: version };
          }
          return {
            ...state,
            phase: "prompt",
            open: true,
            nextVersion: version,
            percent: 0,
            message: null
          };
        }
        case "downloading": {
          return {
            ...state,
            phase: "downloading",
            open: true,
            nextVersion: status.version ?? state.nextVersion,
            percent: typeof status.percent === "number" ? status.percent : state.percent,
            message: null
          };
        }
        case "downloaded": {
          return {
            ...state,
            phase: "ready",
            open: true,
            nextVersion: status.version ?? state.nextVersion,
            percent: 100,
            message: null
          };
        }
        case "error": {
          // 다운로드를 시작한 뒤에 난 오류만 팝업으로 알립니다. (확인만 하다 난 오류는 배너 몫)
          if (!updateInProgress(state) && state.phase !== "error") {
            return state;
          }
          return {
            ...state,
            phase: "error",
            open: true,
            message: status.message ?? "업데이트 중 문제가 생겼습니다."
          };
        }
        default:
          return state;
      }
    }
    case "later": {
      if (state.phase === "idle") {
        return state;
      }
      return { ...state, open: false, dismissedVersion: state.nextVersion ?? state.dismissedVersion };
    }
    case "start": {
      if (state.phase !== "prompt" && state.phase !== "error") {
        return state;
      }
      return { ...state, phase: "downloading", open: true, percent: 0, message: null };
    }
    case "dismiss": {
      if (state.phase === "idle") {
        return state;
      }
      return { ...state, open: false, dismissedVersion: state.nextVersion ?? state.dismissedVersion };
    }
    case "reopen": {
      if (!canReopenUpdatePrompt(state)) {
        return state;
      }
      return { ...state, open: true };
    }
    default:
      return state;
  }
}

/** 릴리스 노트에서 화면에 보여 줄 만큼만 (마크다운 기호는 걷어 냅니다) */
export function releaseNotesPreview(notes: string | null | undefined, limit = 320): string | null {
  if (!notes) {
    return null;
  }
  const text = notes
    .replace(/\r\n?/g, "\n")
    .replace(/<[^>]*>/g, " ")
    .replace(/^#{1,6}\s*/gm, "")
    .replace(/\*\*/g, "")
    .replace(/^\s*[-*]\s+/gm, "· ")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  if (!text) {
    return null;
  }
  return text.length > limit ? `${text.slice(0, limit).trimEnd()}…` : text;
}
