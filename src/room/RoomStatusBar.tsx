import { AlertTriangle, Clock3, Globe, KeyRound, Loader2, LogIn, Lock, RadioTower, Users, Wifi, X } from "lucide-react";
import { permissionLabel, tunnelStatusLabel } from "./roomUi";

type Props = {
  hostState: RoomHostStateDto | null;
  guestState: RoomGuestSnapshotDto | null;
  onOpenHost: () => void;
  onLeave: () => void;
};

/**
 * 상단 방 상태 바 — 방을 열어 두었거나 방에 접속 중일 때만 나옵니다.
 *  - 방장: `방 운영 중 · N명 접속 · 코드/비번 보기 · 참가자 관리`
 *  - 참가자: `원격 방 접속 중 (닉네임/권한) · 나가기`
 */
export function RoomStatusBar({ hostState, guestState, onOpenHost, onLeave }: Props) {
  const running = Boolean(hostState?.running);
  if (!running && !guestState) {
    return null;
  }

  return (
    <div className={`room-strip ${running ? "host" : "guest"}`} role="status">
      {running ? (
        <>
          <span className="room-pill host">
            <RadioTower size={12} /> 방 운영 중
          </span>
          <span className="room-strip-name">{hostState?.roomName}</span>
          <span className="room-strip-meta" title={`참가자 ${Math.max(0, (hostState?.participants.length ?? 1) - 1)}명 · 나(방장) 포함`}>
            <Users size={12} /> {Math.max(0, (hostState?.participants.length ?? 1) - 1)}명 접속
          </span>
          <span className="room-strip-meta" title={hostState?.rootPath}>
            <Wifi size={12} /> {hostState?.address ?? "—"}
          </span>
          {hostState?.tunnel && hostState.tunnel.status !== "idle" && (
            <span
              className={`room-strip-meta room-tunnel-pill ${hostState.tunnel.status}`}
              title={hostState.tunnel.message ?? tunnelStatusLabel(hostState.tunnel.status)}
            >
              {hostState.tunnel.status === "ready" ? (
                <>
                  <Globe size={12} /> {tunnelStatusLabel(hostState.tunnel.status)}
                </>
              ) : hostState.tunnel.status === "downloading" || hostState.tunnel.status === "starting" ? (
                <>
                  <Loader2 size={12} className="spin" /> {tunnelStatusLabel(hostState.tunnel.status)}
                </>
              ) : (
                <>
                  <AlertTriangle size={12} /> 자동 터널 오류
                </>
              )}
            </span>
          )}
          <span className="room-strip-spacer" />
          <button className="mini-btn" onClick={onOpenHost}>
            <KeyRound size={12} /> 코드·비번 보기
          </button>
          <button className="mini-btn" onClick={onOpenHost}>
            <Users size={12} /> 참가자 관리
          </button>
        </>
      ) : (
        guestState && (
          <>
            <span className="room-pill guest">
              <LogIn size={12} /> 원격 방 접속 중
            </span>
            <span className="room-strip-name">{guestState.roomName}</span>
            <span className="room-strip-meta">
              {guestState.nickname} · {permissionLabel(guestState.permission)}
            </span>
            <span className="room-strip-meta">
              <Users size={12} /> {guestState.participants.length}명
            </span>
            <span className="room-strip-meta room-strip-meta-quiet" title="RCON 리로드(sk reload)는 방장(A컴)만 할 수 있습니다">
              <Lock size={12} /> 리로드는 방장만
            </span>
            {guestState.permission === "read" && (
              <span className="room-strip-lock">
                <Lock size={12} /> 저장 잠김
              </span>
            )}
            <span className="room-strip-spacer" />
            <button className="mini-btn danger" onClick={onLeave}>
              <X size={12} /> 나가기
            </button>
          </>
        )
      )}
    </div>
  );
}

type ExternalProps = {
  change: { name: string; by: string; at: string };
  onReload: () => void;
  onDismiss: () => void;
};

/** 편집 중인 파일을 다른 참가자가 저장했을 때 — 덮어쓰지 않고 선택지를 줍니다. */
export function RoomExternalBanner({ change, onReload, onDismiss }: ExternalProps) {
  const time = (() => {
    const parsed = Date.parse(change.at);
    return Number.isFinite(parsed) ? new Date(parsed).toLocaleTimeString("ko-KR", { hour: "numeric", minute: "2-digit" }) : "";
  })();

  return (
    <div className="room-external-banner" role="alert">
      <AlertTriangle size={14} />
      <span className="room-external-text">
        <strong>{change.by}</strong> 님이 <strong>{change.name}</strong> 을(를) 저장했습니다.
        {time && (
          <span className="room-external-time">
            <Clock3 size={11} /> {time}
          </span>
        )}{" "}
        지금 편집 중인 내용은 그대로 두었습니다.
      </span>
      <span className="room-external-actions">
        <button className="mini-btn" onClick={onReload} title="내 편집을 버리고 방의 최신 내용으로 엽니다">
          새로고침
        </button>
        <button className="ghost-btn small" onClick={onDismiss}>
          내 편집 유지
        </button>
      </span>
    </div>
  );
}
