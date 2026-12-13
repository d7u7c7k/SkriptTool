import { Check, Server, X } from "lucide-react";
import type { ServerConnectResult } from "../workspace/serverConnect";

type Props = {
  title: string | null;
  result: ServerConnectResult;
  onClose: () => void;
  /** RCON 설정 창 열기 */
  onOpenRconSettings?: () => void;
  /** 서버 폴더를 다시 읽어 RCON·애드온을 다시 맞추기 */
  onReconnect?: () => void;
};

/**
 * 서버 폴더 자동 연결 배너.
 *
 * 서버 폴더를 열면 server.properties 의 RCON 을 켜고 plugins 의 애드온을 켜는데,
 * 상태줄 한 줄로는 놓치기 쉬워 무엇을 바꿨는지 짧게 모아 보여 줍니다.
 * (server.properties 를 바꿨다면 "서버를 한 번 재시작" 안내가 가장 위에 옵니다)
 */
export function ServerConnectBanner({ title, result, onClose, onOpenRconSettings, onReconnect }: Props) {
  if (result.notes.length === 0) {
    return null;
  }
  return (
    <div className="server-banner" role="status">
      <span className="server-banner-icon">
        <Server size={13} />
      </span>
      <div className="server-banner-body">
        <strong>
          <Check size={12} /> {title ?? "서버 자동 연결"}
        </strong>
        <ul>
          {result.notes.slice(0, 5).map((note, index) => (
            <li key={index}>{note}</li>
          ))}
        </ul>
        {result.rcon && onOpenRconSettings && (
          <button className="link-btn" type="button" onClick={onOpenRconSettings}>
            RCON 설정 확인
          </button>
        )}
        {onReconnect && (
          <button className="link-btn" type="button" onClick={onReconnect}>
            서버 폴더 다시 읽기
          </button>
        )}
      </div>
      <button className="icon-btn small" onClick={onClose} aria-label="서버 연결 안내 닫기">
        <X size={12} />
      </button>
    </div>
  );
}
