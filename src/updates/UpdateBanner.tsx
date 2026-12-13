import { AlertTriangle, CheckCircle2, X } from "lucide-react";
import { useState } from "react";
import type { UpdateStatus } from "./useUpdater";

type Props = {
  status: UpdateStatus;
  version: string;
  onCheck: () => void;
  /** 새 버전 팝업이 떠 있으면 같은 내용을 두 번 보여 주지 않습니다. */
  suppress?: boolean;
};

/**
 * 새 버전 다운로드·설치 안내는 이제 팝업(`UpdatePrompt`)이 맡습니다.
 * 이 배너는 조용해야 하는 두 가지만 띄웁니다.
 *  - "업데이트 확인"을 직접 눌렀을 때의 최신 상태 안내
 *  - 확인·다운로드 중 난 오류 (팝업이 안 떠 있을 때)
 * 화면 오른쪽 위에 떠 있고, 닫으면 같은 상태에서는 다시 뜨지 않습니다.
 */
export function UpdateBanner({ status, version, onCheck, suppress = false }: Props) {
  const [dismissed, setDismissed] = useState<string | null>(null);
  const key = `${status.state}:${status.version ?? ""}:${status.message ?? ""}`;

  if (suppress || dismissed === key) {
    return null;
  }
  if (status.state === "disabled") {
    return null;
  }
  if (status.state === "not-available") {
    // 저절로 뜨지 않고, 사용자가 "업데이트 확인"을 눌렀을 때만 조용히 알려 줍니다.
    if (!status.notice) {
      return null;
    }
    return (
      <div className="update-banner info" role="status">
        <span className="update-banner-icon">
          <CheckCircle2 size={15} />
        </span>
        <div className="update-banner-body">
          <strong>지금이 최신 상태예요 · v{version}</strong>
          <p>{status.message ?? "설치된 버전을 그대로 쓰면 됩니다."}</p>
        </div>
        <button className="icon-btn" title="닫기" onClick={() => setDismissed(key)}>
          <X size={13} />
        </button>
      </div>
    );
  }

  if (status.state !== "error") {
    // available · downloading · downloaded 는 팝업이 보여 줍니다.
    return null;
  }

  return (
    <div className="update-banner error" role="alert">
      <span className="update-banner-icon">
        <AlertTriangle size={15} />
      </span>
      <div className="update-banner-body">
        <strong>업데이트를 확인하지 못했습니다</strong>
        <p>{status.message ?? "네트워크 상태를 확인한 뒤 다시 시도해 주세요."}</p>
      </div>
      <div className="update-banner-actions">
        <button className="mini-btn" onClick={onCheck}>
          다시 확인
        </button>
        <button className="icon-btn" title="닫기" onClick={() => setDismissed(key)}>
          <X size={13} />
        </button>
      </div>
    </div>
  );
}
