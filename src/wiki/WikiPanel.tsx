import { BookOpen } from "lucide-react";
import { WikiBrowser } from "./WikiBrowser";
import { wikiEntries } from "./wikiData";

type Props = {
  /** 에디터가 열려 있을 때만 넘어옵니다 — 없으면 복사만 됩니다. */
  onInsert?: (code: string, label: string) => void;
  onStatus?: (message: string) => void;
};

/** 에디터 오른쪽 패널의 '문법 위키' 탭. */
export function WikiPanel({ onInsert, onStatus }: Props) {
  return (
    <aside className="inspector wiki-panel" aria-label="문법 위키">
      <header className="inspector-header">
        <div className="inspector-heading">
          <span className="inspector-title">문법 위키</span>
          <span className="inspector-sub">
            event · effect · condition · expression · structure · {wikiEntries.length}개
          </span>
        </div>
        <span className="inspector-badge">
          <BookOpen size={12} /> 사전
        </span>
      </header>
      <WikiBrowser onInsert={onInsert} onStatus={onStatus} />
    </aside>
  );
}
