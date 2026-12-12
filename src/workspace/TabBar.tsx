import { Check, ChevronDown, FileCode2, FilePlus2, Pencil, RefreshCw, Save, SaveAll, Settings2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { isTabDirty, type OpenTab } from "./types";

type Props = {
  tabs: OpenTab[];
  activePath: string | null;
  onActivate: (path: string) => void;
  onClose: (tab: OpenTab) => void;
  onNewFile: () => void;
  onSave: () => void;
  onSaveAs: () => void;
  canSave: boolean;
  /** 🔄 리로드 — 현재 파일을 저장한 뒤 RCON `sk reload <파일>` */
  onReload?: () => void;
  /** 🔄 전체 리로드 — `sk reload all` */
  onReloadAll?: () => void;
  onOpenRconSettings?: () => void;
  /** RCON 요청이 진행 중인지 */
  reloading?: boolean;
  /** 접속 주소 표시 (예: 127.0.0.1:25575) */
  rconLabel?: string;
};

export function TabBar({
  tabs,
  activePath,
  onActivate,
  onClose,
  onNewFile,
  onSave,
  onSaveAs,
  canSave,
  onReload,
  onReloadAll,
  onOpenRconSettings,
  reloading = false,
  rconLabel
}: Props) {
  const activeRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [activePath]);

  useEffect(() => {
    if (!menuOpen) {
      return;
    }
    const onPointerDown = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen]);

  const reloadDisabled = !onReload || reloading || !canSave;
  const dirtyCount = tabs.filter((tab) => isTabDirty(tab)).length;
  const saveHint = dirtyCount > 0 ? `수정한 파일 ${dirtyCount}개 — Ctrl/Cmd+S 로 저장` : "모든 파일이 저장되었습니다";

  return (
    <div className="tabbar">
      <div className="tab-scroll">
        {tabs.map((tab) => {
          const active = tab.path === activePath;
          return (
            <button
              key={tab.path}
              ref={active ? activeRef : null}
              className={`tab ${active ? "active" : ""}`}
              onClick={() => onActivate(tab.path)}
              onAuxClick={(event) => {
                if (event.button === 1) {
                  onClose(tab);
                }
              }}
              title={tab.relativePath}
            >
              <FileCode2 size={14} className="tab-icon" />
              <span className="tab-name">{tab.name}</span>
              {isTabDirty(tab) && <span className="dirty-dot" aria-label="저장하지 않은 변경" />}
              <span
                className="tab-close"
                role="button"
                tabIndex={-1}
                aria-label={`${tab.name} 닫기`}
                onClick={(event) => {
                  event.stopPropagation();
                  onClose(tab);
                }}
              >
                <X size={12} />
              </span>
            </button>
          );
        })}
        <button className="tab-add" title="새 .sk 파일 (Ctrl/Cmd+N)" onClick={onNewFile}>
          <FilePlus2 size={15} />
        </button>
      </div>
      <div className="tabbar-actions">
        <span
          className={`save-state ${dirtyCount > 0 ? "dirty" : "saved"}`}
          title={saveHint}
          aria-live="polite"
        >
          {dirtyCount > 0 ? <Pencil size={11} /> : <Check size={12} />}
          {dirtyCount > 0 ? `수정 ${dirtyCount}개` : "저장됨"}
        </span>
        <button
          className="icon-btn"
          title={dirtyCount > 0 ? "현재 파일 저장 (Ctrl/Cmd+S)" : "현재 파일 저장 (Ctrl/Cmd+S) — 바뀐 내용이 없습니다"}
          onClick={onSave}
          disabled={!canSave}
        >
          <Save size={15} />
        </button>
        <button className="icon-btn" title="다른 이름으로 저장 (Ctrl/Cmd+Alt+S)" onClick={onSaveAs} disabled={!canSave}>
          <SaveAll size={15} />
        </button>
        {(onReload || onReloadAll) && (
          <div className="reload-control" ref={menuRef}>
            <button
              className={`reload-btn ${reloading ? "busy" : ""}`}
              onClick={onReload}
              disabled={reloadDisabled}
              title={
                rconLabel
                  ? `저장한 뒤 서버 RCON(${rconLabel})으로 sk reload 를 보냅니다`
                  : "저장한 뒤 서버 RCON 으로 sk reload 를 보냅니다"
              }
            >
              <RefreshCw size={14} className={reloading ? "spin" : undefined} />
              <span>리로드</span>
            </button>
            <button
              className="reload-caret"
              onClick={() => setMenuOpen((value) => !value)}
              title="리로드 옵션"
              aria-label="리로드 옵션 열기"
              aria-expanded={menuOpen}
            >
              <ChevronDown size={12} />
            </button>
            {menuOpen && (
              <div className="reload-menu" role="menu">
                <button
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onReload?.();
                  }}
                  disabled={!onReload || reloading}
                >
                  <RefreshCw size={12} /> 이 파일 리로드 · <code>sk reload 파일명</code>
                </button>
                <button
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onReloadAll?.();
                  }}
                  disabled={!onReloadAll || reloading}
                >
                  <RefreshCw size={12} /> 전체 리로드 · <code>sk reload all</code>
                </button>
                <button
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenRconSettings?.();
                  }}
                  disabled={!onOpenRconSettings}
                >
                  <Settings2 size={12} /> RCON 설정…{rconLabel ? ` (${rconLabel})` : ""}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
