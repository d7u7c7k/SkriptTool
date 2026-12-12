import { AlertTriangle, Check, X } from "lucide-react";
import { describeReloadOutcome, type ReloadOutcome } from "./reload";

type Props = {
  outcome: ReloadOutcome | null;
  onClose: () => void;
  /** 설정 모달 열기 */
  onOpenSettings: () => void;
};

/**
 * 리로드 결과 배너. 서버 콘솔 응답을 그대로 보여 줍니다(색상 코드·긴 줄은 정리).
 * 성공이어도 응답에 오류 문구가 섞여 오는 경우가 있어 함께 보이게 합니다.
 */
export function ReloadBanner({ outcome, onClose, onOpenSettings }: Props) {
  if (!outcome) {
    return null;
  }
  const described = describeReloadOutcome(outcome);
  return (
    <div className={`reload-banner ${described.tone}`} role="status">
      <span className="reload-banner-icon">
        {described.tone === "ok" ? <Check size={13} /> : <AlertTriangle size={13} />}
      </span>
      <div className="reload-banner-body">
        <strong>{described.title}</strong>
        {described.body && <pre>{described.body}</pre>}
        {!outcome.ok && (
          <button className="link-btn" type="button" onClick={onOpenSettings}>
            RCON 설정 열기
          </button>
        )}
      </div>
      <button className="icon-btn small" onClick={onClose} aria-label="배너 닫기">
        <X size={12} />
      </button>
    </div>
  );
}
