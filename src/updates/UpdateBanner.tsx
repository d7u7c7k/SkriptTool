import { Download, RefreshCw, X, CheckCircle2, AlertTriangle } from "lucide-react";
import { useState } from "react";
import type { UpdateStatus } from "./useUpdater";

type Props = {
  status: UpdateStatus;
  version: string;
  onDownload: () => void;
  onInstall: () => void;
  onCheck: () => void;
};

/**
 * 새 버전 감지 · 다운로드 진행률 · 재시작 후 설치를 알리는 배너.
 * 화면 오른쪽 위에 떠 있고, 닫으면 같은 상태에서는 다시 뜨지 않습니다.
 */
export function UpdateBanner({ status, version, onDownload, onInstall, onCheck }: Props) {
  const [dismissed, setDismissed] = useState<string | null>(null);
  const key = `${status.state}:${status.version ?? ""}:${status.message ?? ""}`;

  if (status.state === "idle" || status.state === "checking" || dismissed === key) {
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

  if (status.state === "available") {
    return (
      <div className="update-banner" role="status">
        <span className="update-banner-icon">
          <Download size={15} />
        </span>
        <div className="update-banner-body">
          <strong>새 버전 v{status.version}이 있습니다</strong>
          <p>지금 다운로드해 두면 다음 실행 때 새 버전으로 시작합니다. (현재 v{version})</p>
        </div>
        <div className="update-banner-actions">
          <button className="mini-btn" onClick={onDownload}>
            <Download size={12} /> 다운로드
          </button>
          <button className="icon-btn" title="나중에" onClick={() => setDismissed(key)}>
            <X size={13} />
          </button>
        </div>
      </div>
    );
  }

  if (status.state === "downloading") {
    const percent = Math.round(status.percent ?? 0);
    return (
      <div className="update-banner" role="status">
        <span className="update-banner-icon">
          <Download size={15} />
        </span>
        <div className="update-banner-body">
          <strong>v{status.version} 다운로드 중 · {percent}%</strong>
          <div className="update-progress">
            <span style={{ width: `${Math.min(100, Math.max(0, percent))}%` }} />
          </div>
        </div>
        <button className="icon-btn" title="나중에" onClick={() => setDismissed(key)}>
          <X size={13} />
        </button>
      </div>
    );
  }

  if (status.state === "downloaded") {
    return (
      <div className="update-banner ready" role="status">
        <span className="update-banner-icon">
          <CheckCircle2 size={15} />
        </span>
        <div className="update-banner-body">
          <strong>v{status.version} 준비 완료</strong>
          <p>지금 재시작하면 새 버전으로 설치됩니다. 저장하지 않은 파일은 먼저 저장해 주세요.</p>
        </div>
        <div className="update-banner-actions">
          <button className="primary-btn" onClick={onInstall}>
            <RefreshCw size={12} /> 재시작 후 설치
          </button>
          <button className="icon-btn" title="나중에" onClick={() => setDismissed(key)}>
            <X size={13} />
          </button>
        </div>
      </div>
    );
  }

  // error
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
