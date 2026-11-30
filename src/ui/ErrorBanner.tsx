import { AlertTriangle, X } from "lucide-react";
import type { ErrorNotice } from "../lib/errors";

type Props = {
  notice: ErrorNotice | null;
  onDismiss: () => void;
  /** 같은 일을 다시 해 볼 수 있는 버튼 (선택) */
  retry?: { label: string; run: () => void };
};

/**
 * 실패를 하단 상태줄에만 묻지 않고 화면에 띄우는 오류 알림.
 * 배치는 감싸는 쪽(.error-banner-slot / .error-banner-float)이 정합니다.
 */
export function ErrorBanner({ notice, onDismiss, retry }: Props) {
  if (!notice) {
    return null;
  }
  return (
    <div className="error-banner" role="alert">
      <AlertTriangle size={15} className="error-banner-icon" />
      <div className="error-banner-body">
        <strong>{notice.title}</strong>
        <p>{notice.message}</p>
        {notice.hint && <small>{notice.hint}</small>}
      </div>
      {retry && (
        <button className="mini-btn" onClick={retry.run}>
          {retry.label}
        </button>
      )}
      <button className="icon-btn" onClick={onDismiss} title="알림 닫기" aria-label="오류 알림 닫기">
        <X size={14} />
      </button>
    </div>
  );
}
