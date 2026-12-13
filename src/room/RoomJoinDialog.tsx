import { AlertTriangle, DoorOpen, Loader2, LogIn, RadioTower, Search, Wifi, X } from "lucide-react";
import { useEffect, useState } from "react";

type Props = {
  open: boolean;
  canJoin: boolean;
  onClose: () => void;
  onJoin: (code: string, password: string, nickname: string) => Promise<{ ok: boolean; message?: string; snapshot?: RoomGuestSnapshotDto }>;
  onJoined: (snapshot: RoomGuestSnapshotDto) => Promise<void> | void;
};

/** 방 입장 모달 — 방 코드 + 비밀번호 + 내 닉네임 (v2.15) */
export function RoomJoinDialog({ open, canJoin, onClose, onJoin, onJoined }: Props) {
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [nickname, setNickname] = useState("");
  const [busy, setBusy] = useState<"check" | "join" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<{ name: string; rootName: string } | null>(null);

  useEffect(() => {
    if (!open) {
      return;
    }
    setCode("");
    setPassword("");
    setNickname("");
    setError(null);
    setPreview(null);
    setBusy(null);
  }, [open]);

  if (!open) {
    return null;
  }

  const check = async () => {
    if (!code.trim()) {
      setError("방 코드를 입력해 주세요.");
      return;
    }
    setBusy("check");
    setError(null);
    setPreview(null);
    try {
      const result = await window.skriptApi?.room?.ping(code.trim());
      if (!result) {
        setError("원격 방은 데스크톱 앱에서만 쓸 수 있습니다.");
        return;
      }
      if (!result.ok) {
        setError(result.message ?? "방을 찾지 못했습니다.");
        return;
      }
      setPreview({ name: result.room?.name ?? "원격 방", rootName: result.room?.rootName ?? "공유 폴더" });
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "방을 확인하지 못했습니다.");
    } finally {
      setBusy(null);
    }
  };

  const join = async () => {
    if (!code.trim()) {
      setError("방 코드를 입력해 주세요.");
      return;
    }
    if (!password) {
      setError("방 비밀번호를 입력해 주세요.");
      return;
    }
    setBusy("join");
    setError(null);
    try {
      const result = await onJoin(code.trim(), password, nickname.trim());
      if (!result.ok || !result.snapshot) {
        setError(result.message ?? "방에 들어가지 못했습니다.");
        return;
      }
      await onJoined(result.snapshot);
      onClose();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "방에 들어가지 못했습니다.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="room-dialog join" role="dialog" aria-label="방 입장">
        <header className="settings-header">
          <div className="settings-heading">
            <div>
              <h2>방 입장 (B·C컴)</h2>
              <p>방장에게 받은 방 코드와 비밀번호를 넣으면 그 폴더를 그대로 열어 편집합니다.</p>
            </div>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="닫기">
            <X size={15} />
          </button>
        </header>

        <div className="room-body">
          {!canJoin && (
            <p className="room-error">
              <AlertTriangle size={12} /> 원격 방은 데스크톱 앱(Electron)에서만 쓸 수 있습니다.
            </p>
          )}

          <label className="field">
            <span>방 코드</span>
            <div className="room-inline">
              <input
                value={code}
                onChange={(event) => setCode(event.target.value)}
                placeholder="SKR-… (또는 192.168.0.12:47800)"
                aria-label="방 코드"
                spellCheck={false}
                autoComplete="off"
              />
              <button className="ghost-btn" onClick={() => void check()} disabled={busy !== null || !canJoin}>
                {busy === "check" ? <Loader2 size={13} className="spin" /> : <Search size={13} />} 방 확인
              </button>
            </div>
          </label>

          {preview && (
            <p className="room-preview">
              <RadioTower size={12} /> <strong>{preview.name}</strong> · {preview.rootName} 폴더를 공유 중입니다.
            </p>
          )}

          <div className="room-grid">
            <label className="field">
              <span>방 비밀번호</span>
              <input
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="방장에게 받은 비밀번호"
                autoComplete="off"
                aria-label="방 비밀번호"
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    void join();
                  }
                }}
              />
            </label>
            <label className="field">
              <span>내 닉네임</span>
              <input
                value={nickname}
                onChange={(event) => setNickname(event.target.value)}
                placeholder="예: 정우"
                maxLength={24}
                aria-label="내 닉네임"
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    void join();
                  }
                }}
              />
            </label>
          </div>

          <p className="room-hint">
            <Wifi size={12} /> 같은 와이파이면 방 코드의 내부 IP 로 바로 붙습니다. 밖에서 붙을 때는 방장이 터널 주소로
            만든 코드를 받아 주세요.
          </p>

          {error && (
            <p className="room-error">
              <AlertTriangle size={12} /> {error}
            </p>
          )}

          <div className="room-actions">
            <button className="primary-btn" onClick={() => void join()} disabled={busy !== null || !canJoin}>
              {busy === "join" ? <Loader2 size={13} className="spin" /> : <LogIn size={13} />} 방 입장
            </button>
            <button className="ghost-btn" onClick={onClose}>
              <DoorOpen size={13} /> 취소
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
