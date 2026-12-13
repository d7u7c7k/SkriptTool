import { AlertTriangle, CheckCircle2, Download, RefreshCw, X } from "lucide-react";
import { useEffect } from "react";
import { releaseNotesPreview, type UpdatePromptState } from "./updatePromptState";

type Props = {
  state: UpdatePromptState;
  /** 지금 실행 중인 버전 */
  currentVersion: string;
  /** 새 버전의 릴리스 노트 (있으면 보여 줍니다) */
  notes?: string | null;
  onStart: () => void;
  onLater: () => void;
  onInstall: () => void;
  onDismiss: () => void;
};

/**
 * 앱을 켰을 때 새 버전이 있으면 뜨는 팝업.
 *  - `업데이트` : 다운로드 시작 (그 전에는 아무것도 받지 않습니다)
 *  - `나중에`   : 이번 실행에서는 닫고, 상단 배지로 다시 열 수 있게 둡니다
 *  - 다 받으면 같은 팝업에서 바로 "지금 재시작해서 설치"로 이어집니다.
 */
export function UpdatePrompt({ state, currentVersion, notes, onStart, onLater, onInstall, onDismiss }: Props) {
  const visible = state.open && state.phase !== "idle";

  useEffect(() => {
    if (!visible) {
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        onLater();
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [onLater, visible]);

  if (!visible) {
    return null;
  }

  const percent = Math.max(0, Math.min(100, Math.round(state.percent)));
  const next = state.nextVersion ? `v${state.nextVersion}` : "새 버전";
  const preview = releaseNotesPreview(notes);

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onLater()}>
      <div className="update-dialog" role="dialog" aria-modal="true" aria-labelledby="update-dialog-title">
        <header className="update-dialog-head">
          <span className={`update-dialog-icon ${state.phase}`}>
            {state.phase === "ready" ? (
              <CheckCircle2 size={18} />
            ) : state.phase === "error" ? (
              <AlertTriangle size={18} />
            ) : (
              <Download size={18} />
            )}
          </span>
          <div className="update-dialog-heading">
            <h2 id="update-dialog-title">
              {state.phase === "ready"
                ? "설치 준비가 끝났어요"
                : state.phase === "error"
                  ? "업데이트하지 못했어요"
                  : "새 버전이 출시되었어요"}
            </h2>
            <p className="update-dialog-versions">
              <span className="update-version-now">v{currentVersion}</span>
              <span className="update-version-arrow">→</span>
              <span className="update-version-next">{next}</span>
            </p>
          </div>
          {state.phase !== "prompt" && (
            <button className="icon-btn" title="닫기" aria-label="업데이트 창 닫기" onClick={onDismiss}>
              <X size={14} />
            </button>
          )}
        </header>

        <div className="update-dialog-body">
          {state.phase === "prompt" && (
            <>
              <p>새 버전이 나왔어요. 지금 내려받으면 다 받은 뒤 재시작해서 설치합니다. 나중에 눌러도 지금 쓰는 버전은 그대로예요.</p>
              {preview && <pre className="update-dialog-notes">{preview}</pre>}
            </>
          )}

          {state.phase === "downloading" && (
            <>
              <p>새 버전을 내려받는 중이에요. 다 받으면 여기서 바로 재시작할 수 있어요.</p>
              <div className="update-progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
                <span style={{ width: `${percent}%` }} />
              </div>
              <p className="update-dialog-percent">{percent}%</p>
            </>
          )}

          {state.phase === "ready" && (
            <>
              <p>{next} 다운로드가 끝났어요. 지금 재시작하면 새 버전으로 설치됩니다. 저장하지 않은 파일이 있으면 먼저 저장해 주세요.</p>
              <p className="update-dialog-hint">나중에를 눌러도 앱을 끌 때 자동으로 설치됩니다.</p>
            </>
          )}

          {state.phase === "error" && (
            <>
              <p>{state.message ?? "네트워크 상태를 확인한 뒤 다시 시도해 주세요."}</p>
              <p className="update-dialog-hint">지금 쓰는 버전은 그대로 쓸 수 있어요.</p>
            </>
          )}
        </div>

        <footer className="update-dialog-actions">
          {state.phase === "prompt" && (
            <>
              <button className="ghost-btn" onClick={onLater}>
                나중에
              </button>
              <button className="primary-btn" autoFocus onClick={onStart}>
                <Download size={13} /> 업데이트
              </button>
            </>
          )}
          {state.phase === "downloading" && (
            <button className="ghost-btn" onClick={onDismiss}>
              나중에
            </button>
          )}
          {state.phase === "ready" && (
            <>
              <button className="ghost-btn" onClick={onLater}>
                나중에
              </button>
              <button className="primary-btn" autoFocus onClick={onInstall}>
                <RefreshCw size={13} /> 지금 재시작해서 설치
              </button>
            </>
          )}
          {state.phase === "error" && (
            <>
              <button className="ghost-btn" onClick={onDismiss}>
                닫기
              </button>
              <button className="primary-btn" onClick={onStart}>
                다시 시도
              </button>
            </>
          )}
        </footer>
      </div>
    </div>
  );
}
