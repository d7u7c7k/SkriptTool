import { BookOpen, X } from "lucide-react";
import { useEffect } from "react";
import type { WikiTarget } from "./compatibility";
import { WikiBrowser } from "./WikiBrowser";
import { addonWikiEntries, coreWikiEntries, wikiEntries } from "./wikiData";

type Props = {
  open: boolean;
  onClose: () => void;
  onInsert?: (code: string, label: string) => void;
  onStatus?: (message: string) => void;
  /** 지금 프로젝트(또는 런처 기본값)의 MC/Skript 버전과 애드온 */
  target?: WikiTarget | null;
};

/**
 * 문법 위키 모달.
 * 시작 화면(에디터 없이)에서도 열 수 있고, 에디터 위에서 크게 볼 때도 씁니다.
 */
export function WikiDialog({ open, onClose, onInsert, onStatus, target = null }: Props) {
  useEffect(() => {
    if (!open) {
      return;
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose, open]);

  if (!open) {
    return null;
  }

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="wiki-dialog" role="dialog" aria-label="문법 위키">
        <header className="tool-palette-head">
          <div className="tool-palette-title">
            <BookOpen size={16} />
            <div>
              <h2>문법 위키</h2>
              <p>
                코어 {coreWikiEntries.length} · 애드온 {addonWikiEntries.length} — {wikiEntries.length}개 문법, 항목마다 느낌 설명과
                예문 5개까지 · 버전·애드온 호환 표시
              </p>
            </div>
          </div>
          <button className="icon-btn" onClick={onClose} title="닫기 (Esc)" aria-label="문법 위키 닫기">
            <X size={16} />
          </button>
        </header>
        <WikiBrowser wide onInsert={onInsert} onStatus={onStatus} target={target} />
      </div>
    </div>
  );
}
