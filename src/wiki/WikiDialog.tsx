import { BookOpen, X } from "lucide-react";
import { useEffect } from "react";
import { WikiBrowser } from "./WikiBrowser";

type Props = {
  open: boolean;
  onClose: () => void;
  onInsert?: (code: string, label: string) => void;
  onStatus?: (message: string) => void;
};

/**
 * 문법 위키 모달.
 * 시작 화면(에디터 없이)에서도 열 수 있고, 에디터 위에서 크게 볼 때도 씁니다.
 */
export function WikiDialog({ open, onClose, onInsert, onStatus }: Props) {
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
              <p>event · effect · condition · expression · structure — 문법마다 어떤 느낌인지와 예문 5개까지</p>
            </div>
          </div>
          <button className="icon-btn" onClick={onClose} title="닫기 (Esc)" aria-label="문법 위키 닫기">
            <X size={16} />
          </button>
        </header>
        <WikiBrowser wide onInsert={onInsert} onStatus={onStatus} />
      </div>
    </div>
  );
}
