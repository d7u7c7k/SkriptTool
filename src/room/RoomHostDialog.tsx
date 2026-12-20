import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Crown,
  Globe,
  KeyRound,
  Loader2,
  Lock,
  RadioTower,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  UserMinus,
  Users,
  Wifi,
  X
} from "lucide-react";
import { useEffect, useState } from "react";
import {
  copyText,
  groupRoomCode,
  permissionLabel,
  randomRoomPassword,
  timeLabel,
  tunnelStatusHint,
  tunnelStatusLabel
} from "./roomUi";

type Props = {
  open: boolean;
  /** 지금 열려 있는 방 (없으면 방 열기 화면) */
  hostState: RoomHostStateDto | null;
  /** 지금 연 프로젝트 폴더 (있으면 "이 폴더 공유" 로 바로 씁니다) */
  currentProject: { name: string; path: string } | null;
  onClose: () => void;
  onStart: (input: {
    folderPath: string;
    roomName: string;
    password: string;
    nickname: string;
    permission: "write" | "read";
    publicAddress: string | null;
    tunnel: boolean;
  }) => Promise<{ ok: boolean; message?: string }>;
  onStop: () => Promise<void>;
  onSetPublicAddress: (address: string | null) => Promise<unknown>;
  /** 자동 터널 켜기/끄기 (v2.15.1) */
  onSetTunnel: (enabled: boolean) => Promise<{ ok: boolean; message?: string; state?: RoomHostStateDto | null } | undefined>;
  onSetPermission: (id: string, permission: "write" | "read") => Promise<void>;
  onKick: (id: string) => Promise<void>;
  onStatus: (message: string) => void;
};

/**
 * 방 열기(호스팅) 모달 — v2.15.1 에서 "외부 주소 직접 입력" 대신 **원클릭 자동 터널**을 기본으로 씁니다.
 *
 * 1) 방을 열기 전: 공유 폴더 · 방 이름 · 비밀번호 · 기본 권한 · 닉네임 · 외부 접속 방식(자동 터널[기본] / 같은 와이파이만)
 *    - 고급(접힘): 외부 주소 직접 입력 (터널·포트포워딩을 직접 준비한 경우)
 * 2) 방을 연 뒤: 방 코드/비밀번호 복사, 접속 주소, 자동 터널 상태(준비 중 → 만드는 중 → 외부 접속 가능),
 *    참가자 목록(권한 변경·강퇴), 방 닫기
 */
export function RoomHostDialog({
  open,
  hostState,
  currentProject,
  onClose,
  onStart,
  onStop,
  onSetPublicAddress,
  onSetTunnel,
  onSetPermission,
  onKick,
  onStatus
}: Props) {
  const [folderPath, setFolderPath] = useState("");
  const [roomName, setRoomName] = useState("");
  const [nickname, setNickname] = useState("방장");
  const [password, setPassword] = useState("");
  const [permission, setPermission] = useState<"write" | "read">("write");
  const [publicAddress, setPublicAddress] = useState("");
  /** 외부 접속 방식 — 기본은 "다른 네트워크에서도 접속"(자동 터널) */
  const [tunnelMode, setTunnelMode] = useState<"auto" | "lan">("auto");
  const [busy, setBusy] = useState<"start" | "stop" | "address" | "tunnel" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [addressDraft, setAddressDraft] = useState("");

  const running = Boolean(hostState?.running);
  const tunnel = hostState?.tunnel ?? { status: "idle" as const, url: null, message: null };
  const tunnelWorking = tunnel.status === "downloading" || tunnel.status === "starting";

  useEffect(() => {
    if (!open || running) {
      return;
    }
    setError(null);
    setPassword(randomRoomPassword(8));
    setFolderPath(currentProject?.path ?? "");
    setRoomName(currentProject?.name ?? "");
    setNickname("방장");
    setPermission("write");
    setPublicAddress("");
    setTunnelMode("auto");
  }, [open, running, currentProject?.path, currentProject?.name]);

  useEffect(() => {
    if (!open || !running) {
      return;
    }
    setAddressDraft(hostState?.publicAddress ?? "");
    setError(null);
  }, [open, running, hostState?.publicAddress]);

  if (!open) {
    return null;
  }

  const copy = async (key: string, text: string) => {
    const ok = await copyText(text);
    setCopied(ok ? key : null);
    onStatus(ok ? "복사했습니다." : "복사하지 못했습니다. 코드를 직접 선택해 복사해 주세요.");
    if (ok) {
      window.setTimeout(() => setCopied((current) => (current === key ? null : current)), 1600);
    }
  };

  const pickFolder = async () => {
    try {
      const picked = await window.skriptApi?.room?.hostPickFolder();
      if (picked) {
        setFolderPath(picked);
        if (!roomName.trim()) {
          setRoomName(picked.split(/[\\/]/).pop() ?? "Skript 방");
        }
      }
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "폴더를 고르지 못했습니다.");
    }
  };

  const start = async () => {
    if (!folderPath.trim()) {
      setError("공유할 폴더를 먼저 선택해 주세요.");
      return;
    }
    if (password.trim().length < 4) {
      setError("방 비밀번호는 4자 이상이어야 합니다.");
      return;
    }
    setBusy("start");
    setError(null);
    try {
      const result = await onStart({
        folderPath: folderPath.trim(),
        roomName: roomName.trim(),
        password: password.trim(),
        nickname: nickname.trim() || "방장",
        permission,
        // 자동 터널을 쓰면 수동 외부 주소는 쓰지 않습니다.
        publicAddress: tunnelMode === "lan" ? publicAddress.trim() || null : null,
        tunnel: tunnelMode === "auto"
      });
      if (!result.ok) {
        setError(result.message ?? "방을 열지 못했습니다.");
      }
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "방을 열지 못했습니다.");
    } finally {
      setBusy(null);
    }
  };

  const stop = async () => {
    setBusy("stop");
    try {
      await onStop();
      onClose();
    } finally {
      setBusy(null);
    }
  };

  const applyAddress = async () => {
    setBusy("address");
    setError(null);
    try {
      await onSetPublicAddress(addressDraft.trim() || null);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "외부 주소를 바꾸지 못했습니다.");
    } finally {
      setBusy(null);
    }
  };

  const changeTunnel = async (enabled: boolean) => {
    setBusy("tunnel");
    setError(null);
    try {
      const result = await onSetTunnel(enabled);
      if (result && !result.ok) {
        setError(result.message ?? "자동 터널을 바꾸지 못했습니다.");
      }
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "자동 터널을 바꾸지 못했습니다.");
    } finally {
      setBusy(null);
    }
  };

  const invitation = hostState
    ? `[SkriptTool 원격 방] ${hostState.roomName}\n방 코드: ${hostState.code}\n비밀번호: ${hostState.password}\n주소: ${hostState.address ?? ""}\n\nSkriptTool → 방 입장 → 방 코드·비밀번호 입력`
    : "";

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="room-dialog" role="dialog" aria-label={running ? "방 운영 중" : "방 열기"}>
        <header className="settings-header">
          <div className="settings-heading">
            <div>
              <h2>{running ? "방 운영 중" : "방 열기 (A컴 호스팅)"}</h2>
              <p>
                {running
                  ? "방 코드와 비밀번호를 친구에게 보내면 이 폴더를 그대로 같이 씁니다."
                  : "내 컴퓨터의 폴더를 방으로 열면, 친구는 방 코드와 비밀번호로 들어와 같은 파일을 편집합니다."}
              </p>
            </div>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="닫기">
            <X size={15} />
          </button>
        </header>

        {!running ? (
          <div className="room-body">
            <label className="field">
              <span>공유할 폴더</span>
              <div className="room-inline">
                <input value={folderPath} onChange={(event) => setFolderPath(event.target.value)} placeholder="C:\minecraft\plugins\Skript\scripts" />
                <button className="ghost-btn" onClick={() => void pickFolder()}>
                  폴더 선택
                </button>
                {currentProject && (
                  <button
                    className="ghost-btn"
                    title={currentProject.path}
                    onClick={() => {
                      setFolderPath(currentProject.path);
                      if (!roomName.trim()) {
                        setRoomName(currentProject.name);
                      }
                    }}
                  >
                    지금 연 프로젝트
                  </button>
                )}
              </div>
            </label>

            <div className="room-grid">
              <label className="field">
                <span>방 이름</span>
                <input value={roomName} onChange={(event) => setRoomName(event.target.value)} placeholder="청라 스터디 방" />
              </label>
              <label className="field">
                <span>내 닉네임 (방장)</span>
                <input value={nickname} onChange={(event) => setNickname(event.target.value)} placeholder="방장" maxLength={24} />
              </label>
            </div>

            <label className="field">
              <span>방 비밀번호</span>
              <div className="room-inline">
                <input
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="4자 이상"
                  aria-label="방 비밀번호"
                />
                <button className="ghost-btn" onClick={() => setPassword(randomRoomPassword(8))} title="새 비밀번호 만들기">
                  <RefreshCw size={13} /> 새로 만들기
                </button>
                <button className="ghost-btn" onClick={() => void copy("password", password)}>
                  {copied === "password" ? <Check size={13} /> : <Copy size={13} />} 복사
                </button>
              </div>
            </label>

            <div className="field">
              <span>들어오는 사람의 기본 권한</span>
              <div className="room-permission">
                <button
                  className={`room-permission-btn ${permission === "write" ? "active" : ""}`}
                  onClick={() => setPermission("write")}
                >
                  <Users size={14} /> 읽기+쓰기
                  <small>친구도 저장·새 파일을 만들 수 있음</small>
                </button>
                <button
                  className={`room-permission-btn ${permission === "read" ? "active" : ""}`}
                  onClick={() => setPermission("read")}
                >
                  <Lock size={14} /> 읽기 전용
                  <small>보기만 하고 저장은 못 함 (가르칠 때 좋아요)</small>
                </button>
              </div>
            </div>

            <div className="field">
              <span>외부 접속 (같은 와이파이가 아닌 친구도 들어오게)</span>
              <div className="room-permission">
                <button
                  type="button"
                  className={`room-permission-btn ${tunnelMode === "auto" ? "active" : ""}`}
                  onClick={() => setTunnelMode("auto")}
                >
                  <Globe size={14} /> 다른 네트워크도 접속 (자동 터널)
                  <small>와이파이가 달라도 들어올 수 있는 임시 주소를 앱이 자동으로 만들어요. 설치·명령어 필요 없음</small>
                </button>
                <button
                  type="button"
                  className={`room-permission-btn ${tunnelMode === "lan" ? "active" : ""}`}
                  onClick={() => setTunnelMode("lan")}
                >
                  <Wifi size={14} /> 같은 와이파이만
                  <small>공유기에 연결된 친구만 들어와요. 도구를 내려받지 않습니다</small>
                </button>
              </div>
            </div>

            {tunnelMode === "auto" ? (
              <p className="room-hint">
                <ShieldCheck size={12} /> 방을 열면 인터넷에서 접속할 수 있는 임시 주소를 자동으로 만듭니다. 처음 한 번만 터널 도구를
                내려받고, 방을 닫으면 주소도 바로 꺼집니다. 방 비밀번호·연속 실패 잠금 보호는 그대로입니다.
              </p>
            ) : (
              <p className="room-hint">
                <Wifi size={12} /> 같은 와이파이(공유기)에 있으면 주소를 비워 두세요. 방 코드에 이 컴퓨터의 내부 IP 가 자동으로
                들어갑니다.
              </p>
            )}

            <details className="room-advanced">
              <summary>
                <SlidersHorizontal size={12} /> 고급: 외부 주소 직접 입력 (터널·포트포워딩을 직접 준비한 경우)
              </summary>
              <label className="field">
                <span>외부 주소{tunnelMode === "auto" ? " (자동 터널을 쓰면 적용되지 않음)" : " (선택)"}</span>
                <input
                  value={publicAddress}
                  onChange={(event) => setPublicAddress(event.target.value)}
                  disabled={tunnelMode === "auto"}
                  placeholder="예: abc.trycloudflare.com:443 — 터널·포트포워딩 주소"
                />
              </label>
              <p className="room-hint">
                직접 준비한 외부 주소가 있으면 여기에 넣고 위에서 "같은 와이파이만"을 고른 뒤 방 코드에 담을 수 있습니다.
              </p>
            </details>

            {error && (
              <p className="room-error">
                <AlertTriangle size={12} /> {error}
              </p>
            )}

            <div className="room-actions">
              <button className="primary-btn" onClick={() => void start()} disabled={busy !== null}>
                {busy === "start" ? <Loader2 size={13} className="spin" /> : <RadioTower size={13} />} 방 열기
              </button>
              <button className="ghost-btn" onClick={onClose}>
                취소
              </button>
            </div>
          </div>
        ) : (
          <div className="room-body">
            <section className="room-code-card">
              <div className="room-code-head">
                <span className="room-pill host">
                  <RadioTower size={12} /> 방 운영 중
                </span>
                {tunnel.status === "ready" && (
                  <span className="room-pill tunnel">
                    <Globe size={12} /> 외부 접속 가능
                  </span>
                )}
                <strong>{hostState?.roomName}</strong>
                <span className="room-code-folder" title={hostState?.rootPath}>
                  {hostState?.rootPath}
                </span>
              </div>

              <div className="room-code-line">
                <span className="room-code-label">방 코드</span>
                <code className="room-code-value">{groupRoomCode(hostState?.code ?? "")}</code>
                <button className="mini-btn" onClick={() => void copy("code", hostState?.code ?? "")}>
                  {copied === "code" ? <Check size={12} /> : <Copy size={12} />} 복사
                </button>
              </div>
              <div className="room-code-line">
                <span className="room-code-label">비밀번호</span>
                <code className="room-code-value">{hostState?.password}</code>
                <button className="mini-btn" onClick={() => void copy("password", hostState?.password ?? "")}>
                  {copied === "password" ? <Check size={12} /> : <Copy size={12} />} 복사
                </button>
              </div>
              <div className="room-code-line">
                <span className="room-code-label">접속 주소</span>
                <code className="room-code-value">{hostState?.address ?? "—"}</code>
                <button className="mini-btn" onClick={() => void copy("address", hostState?.address ?? "")}>
                  {copied === "address" ? <Check size={12} /> : <Copy size={12} />} 복사
                </button>
              </div>

              {(hostState?.lanAddresses.length ?? 0) > 1 && (
                <p className="room-hint">
                  <Wifi size={12} /> 이 컴퓨터의 다른 주소: {hostState?.lanAddresses.join(" · ")}
                </p>
              )}

              <div className="room-actions">
                <button className="primary-btn" onClick={() => void copy("invite", invitation)}>
                  {copied === "invite" ? <Check size={13} /> : <Copy size={13} />} 초대 문구 복사
                </button>
                <button className="ghost-btn danger" onClick={() => void stop()} disabled={busy !== null}>
                  {busy === "stop" ? <Loader2 size={13} className="spin" /> : <X size={13} />} 방 닫기
                </button>
              </div>
            </section>

            <section className={`room-section room-tunnel-card ${tunnel.status}`} aria-label="자동 터널 상태">
              <h3>
                <Globe size={13} /> 다른 네트워크에서도 접속 (자동 터널)
              </h3>
              <div className="room-tunnel-status" role="status" aria-live="polite">
                {tunnel.status === "ready" ? (
                  <CheckCircle2 size={15} />
                ) : tunnelWorking ? (
                  <Loader2 size={15} className="spin" />
                ) : tunnel.status === "error" ? (
                  <AlertTriangle size={15} />
                ) : (
                  <Wifi size={15} />
                )}
                <strong>{tunnelStatusLabel(tunnel.status)}</strong>
                {tunnel.status === "ready" && tunnel.url && <code className="room-tunnel-url">{tunnel.url}</code>}
              </div>
              <p className="room-hint">{tunnelStatusHint(tunnel)}</p>
              <div className="room-actions">
                {tunnel.status === "ready" ? (
                  <button className="ghost-btn" onClick={() => void changeTunnel(false)} disabled={busy !== null}>
                    {busy === "tunnel" ? <Loader2 size={13} className="spin" /> : <X size={13} />} 자동 터널 끄기
                  </button>
                ) : tunnelWorking ? (
                  <button className="ghost-btn" onClick={() => void changeTunnel(false)} disabled={busy !== null}>
                    {busy === "tunnel" ? <Loader2 size={13} className="spin" /> : <X size={13} />} 취소
                  </button>
                ) : tunnel.status === "error" ? (
                  <button className="primary-btn" onClick={() => void changeTunnel(true)} disabled={busy !== null}>
                    {busy === "tunnel" ? <Loader2 size={13} className="spin" /> : <RefreshCw size={13} />} 다시 시도
                  </button>
                ) : (
                  <button className="primary-btn" onClick={() => void changeTunnel(true)} disabled={busy !== null}>
                    {busy === "tunnel" ? <Loader2 size={13} className="spin" /> : <Globe size={13} />} 다른 네트워크에서도 접속 허용
                  </button>
                )}
              </div>
              {tunnel.status === "ready" && (
                <p className="room-hint">
                  <ShieldCheck size={12} /> 방 코드와 초대 문구가 외부 접속 주소로 자동으로 바뀌었습니다. 자동 터널을 끄면 같은
                  와이파이 주소로 돌아갑니다.
                </p>
              )}
            </section>

            <details className="room-advanced">
              <summary>
                <SlidersHorizontal size={13} /> 고급: 외부 주소 직접 입력 (터널·포트포워딩)
              </summary>
              <div className="room-inline">
                <input
                  value={addressDraft}
                  onChange={(event) => setAddressDraft(event.target.value)}
                  placeholder="비우면 같은 와이파이 주소로 돌아갑니다"
                  aria-label="외부 주소"
                />
                <button className="ghost-btn" onClick={() => void applyAddress()} disabled={busy !== null}>
                  {busy === "address" ? <Loader2 size={13} className="spin" /> : <Check size={13} />} 적용
                </button>
              </div>
              <p className="room-hint">
                <KeyRound size={12} /> 주소를 바꾸면 방 코드가 새로 만들어집니다. 친구에게 새 코드를 다시 보내 주세요.
                {tunnel.status === "ready" ? " 자동 터널이 켜져 있는 동안은 자동 터널 주소가 우선입니다." : ""}
              </p>
            </details>

            {error && (
              <p className="room-error">
                <AlertTriangle size={12} /> {error}
              </p>
            )}

            <section className="room-section">
              <h3>
                <Users size={13} /> 참가자 {hostState?.participants.length ?? 0}명
              </h3>
              <ul className="room-participants">
                {(hostState?.participants ?? []).map((participant) => (
                  <li key={participant.id} className={participant.isHost ? "host" : ""}>
                    <span className="room-participant-name">
                      {participant.isHost && <Crown size={12} />}
                      {participant.nickname}
                      {participant.isHost ? " (나 · 방장)" : ""}
                    </span>
                    <span className="room-participant-time">{timeLabel(participant.joinedAt)} 접속</span>
                    {participant.isHost ? (
                      <span className="room-pill">RCON 사용 가능</span>
                    ) : (
                      <span className="room-participant-actions">
                        <button
                          className="mini-btn"
                          onClick={() =>
                            void onSetPermission(participant.id, participant.permission === "write" ? "read" : "write")
                          }
                          title="권한 바꾸기"
                        >
                          {permissionLabel(participant.permission)}
                        </button>
                        <button
                          className="mini-btn danger"
                          onClick={() => void onKick(participant.id)}
                          title={`${participant.nickname} 내보내기`}
                        >
                          <UserMinus size={12} /> 내보내기
                        </button>
                      </span>
                    )}
                  </li>
                ))}
              </ul>
              <p className="room-hint">
                <Lock size={12} /> RCON 리로드는 방장(A컴)만 할 수 있습니다. 참가자가 저장하면 이 폴더에 바로 저장되니, A컴에서
                리로드하면 됩니다.
              </p>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
