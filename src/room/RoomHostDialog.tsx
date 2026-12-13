import {
  AlertTriangle,
  Check,
  Copy,
  Crown,
  Globe,
  KeyRound,
  Loader2,
  Lock,
  RadioTower,
  RefreshCw,
  UserMinus,
  Users,
  Wifi,
  X
} from "lucide-react";
import { useEffect, useState } from "react";
import { copyText, groupRoomCode, permissionLabel, randomRoomPassword, timeLabel } from "./roomUi";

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
  }) => Promise<{ ok: boolean; message?: string }>;
  onStop: () => Promise<void>;
  onSetPublicAddress: (address: string | null) => Promise<unknown>;
  onSetPermission: (id: string, permission: "write" | "read") => Promise<void>;
  onKick: (id: string) => Promise<void>;
  onStatus: (message: string) => void;
};

/**
 * 방 열기(호스팅) 모달 — v2.14 의 짧은 안내 + 강조 스타일을 따릅니다.
 *
 * 1) 방을 열기 전: 공유 폴더 · 방 이름 · 비밀번호 · 기본 권한 · 닉네임 · (선택) 외부 주소
 * 2) 방을 연 뒤: 방 코드/비밀번호 복사, 접속 주소, 참가자 목록(권한 변경·강퇴), 방 닫기
 */
export function RoomHostDialog({
  open,
  hostState,
  currentProject,
  onClose,
  onStart,
  onStop,
  onSetPublicAddress,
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
  const [busy, setBusy] = useState<"start" | "stop" | "address" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [addressDraft, setAddressDraft] = useState("");

  const running = Boolean(hostState?.running);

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
  }, [open, running, currentProject?.path, currentProject?.name]);

  useEffect(() => {
    if (!open || !running) {
      return;
    }
    setAddressDraft(hostState?.publicAddress ?? "");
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
        publicAddress: publicAddress.trim() || null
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
    try {
      await onSetPublicAddress(addressDraft.trim() || null);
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

            <label className="field">
              <span>외부 주소 (선택 · 같은 와이파이가 아니면)</span>
              <input
                value={publicAddress}
                onChange={(event) => setPublicAddress(event.target.value)}
                placeholder="예: abc.trycloudflare.com:443 — 터널·포트포워딩 주소"
              />
            </label>
            <p className="room-hint">
              <Wifi size={12} /> 같은 와이파이(공유기)에 있으면 주소를 비워 두세요. 방 코드에 이 컴퓨터의 내부 IP 가
              자동으로 들어갑니다.
            </p>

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

            <section className="room-section">
              <h3>
                <Globe size={13} /> 외부 주소 (터널·포트포워딩)
              </h3>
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
              </p>
            </section>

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
