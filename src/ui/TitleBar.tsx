import { useEffect, useMemo, useRef, useState } from "react";
import {
  acceleratorLabel,
  acceleratorOf,
  filterMenuSections,
  menuSections,
  type MenuCommandId,
  type MenuSectionModel
} from "../menu/menuModel";

type Props = {
  appVersion: string;
  /** "win32" | "darwin" | "linux" | "web" */
  platform: string;
  isElectron: boolean;
  /** 팝업을 다시 열 수 있는 새 버전 (있으면 오른쪽에 작은 배지로 표시) */
  pendingUpdateVersion?: string | null;
  onOpenUpdate?: () => void;
  onCommand: (command: MenuCommandId) => void;
};

/**
 * 앱 상단 커스텀 타이틀바.
 *
 * - 창 이동은 `-webkit-app-region: drag`(CSS), 버튼·메뉴는 `no-drag` 로 구분합니다.
 * - Windows/Linux 에서는 네이티브 메뉴를 걷어냈기 때문에, 파일 · 편집 · 보기 · 도움말을
 *   여기서 직접 그립니다. (macOS 는 시스템 메뉴바를 그대로 씁니다 — 메뉴는 같은 항목)
 * - 최소화/최대화/닫기 버튼은 Windows 에서 `titleBarOverlay` 가 그립니다.
 *   그래서 오른쪽에 그 버튼들이 놓일 자리를 비워 둡니다(CSS).
 */
export function AppTitleBar({ appVersion, platform, isElectron, pendingUpdateVersion, onOpenUpdate, onCommand }: Props) {
  const sections = useMemo(() => filterMenuSections(menuSections, { isElectron }), [isElectron]);
  const [openSection, setOpenSection] = useState<string | null>(null);
  const rootRef = useRef<HTMLElement | null>(null);
  /**
   * macOS 는 화면 맨 위 시스템 메뉴바에 같은 메뉴가 이미 있어서,
   * 창 안에 또 그리면 두 벌이 됩니다. 다른 플랫폼은 창 안 메뉴가 유일한 메뉴입니다.
   */
  const showMenuBar = platform !== "darwin";

  useEffect(() => {
    if (!openSection) {
      return;
    }
    const closeIfOutside = (event: Event) => {
      const target = event.target as Node | null;
      if (target && rootRef.current && rootRef.current.contains(target)) {
        return;
      }
      setOpenSection(null);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpenSection(null);
      }
    };
    const closeOnBlur = () => setOpenSection(null);
    document.addEventListener("pointerdown", closeIfOutside, true);
    document.addEventListener("keydown", closeOnEscape);
    window.addEventListener("blur", closeOnBlur);
    return () => {
      document.removeEventListener("pointerdown", closeIfOutside, true);
      document.removeEventListener("keydown", closeOnEscape);
      window.removeEventListener("blur", closeOnBlur);
    };
  }, [openSection]);

  const runItem = (command: MenuCommandId) => {
    setOpenSection(null);
    onCommand(command);
  };

  return (
    <header className="app-titlebar" data-platform={platform} ref={rootRef}>
      <div className="titlebar-brand" title={`SkriptTool v${appVersion}`}>
        <span className="titlebar-mark">S</span>
        <span className="titlebar-name">SkriptTool</span>
        <span className="titlebar-version">v{appVersion}</span>
      </div>

      <nav className="menubar" role="menubar" aria-label="앱 메뉴">
        {showMenuBar &&
          sections.map((section) => (
            <MenuSectionButton
              key={section.id}
              section={section}
              platform={platform}
              open={openSection === section.id}
              anyOpen={openSection !== null}
              onToggle={() => setOpenSection((current) => (current === section.id ? null : section.id))}
              onHover={() => {
                if (openSection !== null) {
                  setOpenSection(section.id);
                }
              }}
              onRun={runItem}
            />
          ))}
      </nav>

      <div className="titlebar-drag" aria-hidden="true" />

      {pendingUpdateVersion && (
        <button
          className="titlebar-update"
          title={`새 버전 v${pendingUpdateVersion}이 준비되어 있습니다 — 눌러서 업데이트 창 열기`}
          onClick={onOpenUpdate}
        >
          새 버전 v{pendingUpdateVersion}
        </button>
      )}
    </header>
  );
}

type SectionProps = {
  section: MenuSectionModel;
  platform: string;
  open: boolean;
  anyOpen: boolean;
  onToggle: () => void;
  onHover: () => void;
  onRun: (command: MenuCommandId) => void;
};

function MenuSectionButton({ section, platform, open, anyOpen, onToggle, onHover, onRun }: SectionProps) {
  return (
    <div className="menubar-section">
      <button
        type="button"
        className={`menubar-button ${open ? "open" : ""}`}
        role="menuitem"
        aria-haspopup="menu"
        aria-expanded={open}
        // 메뉴가 하나라도 열려 있으면 다른 메뉴 위로 마우스만 올려도 옮겨 갑니다.
        onMouseEnter={anyOpen ? onHover : undefined}
        onClick={onToggle}
      >
        {section.label}
      </button>

      {open && (
        <div className="menubar-dropdown" role="menu" aria-label={section.label}>
          {section.entries.map((entry, index) =>
            entry.kind === "separator" ? (
              <div key={`sep-${index}`} className="menubar-separator" role="separator" />
            ) : (
              <button
                key={entry.id}
                type="button"
                role="menuitem"
                className="menubar-item"
                onClick={() => onRun(entry.id)}
              >
                <span>{entry.label}</span>
                <span className="menubar-accel">{acceleratorLabel(acceleratorOf(entry, platform), platform)}</span>
              </button>
            )
          )}
        </div>
      )}
    </div>
  );
}
