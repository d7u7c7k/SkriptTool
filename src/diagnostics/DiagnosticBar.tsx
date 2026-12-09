import { AlertTriangle, Boxes, CheckCircle2, ChevronDown, ChevronUp, Info, Lightbulb, Plus } from "lucide-react";
import { useState } from "react";
import { categoryLabel, countDiagnostics, missingAddonGroups, type Diagnostic } from "./types";

type Props = {
  diagnostics: Diagnostic[];
  onJump: (line: number) => void;
  onAddAddon: (addonId: string) => void;
  onOpenAddons: () => void;
  /** 지금 프로젝트 버전 (빈 상태 안내에 보여 줍니다) */
  versions?: { minecraftVersion: string; skriptVersion: string } | null;
};

const icons = {
  error: AlertTriangle,
  warning: AlertTriangle,
  tip: Lightbulb
};

type Filter = "all" | "error" | "warning" | "tip";

const FILTERS: Array<{ id: Filter; label: string }> = [
  { id: "all", label: "전체" },
  { id: "error", label: "오류" },
  { id: "warning", label: "경고" },
  { id: "tip", label: "팁" }
];

export function DiagnosticBar({ diagnostics, onJump, onAddAddon, onOpenAddons, versions }: Props) {
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<Filter>("all");
  const counts = countDiagnostics(diagnostics);
  const total = diagnostics.length;
  const addonGroups = missingAddonGroups(diagnostics);
  const legacyCount = diagnostics.filter((item) => item.category === "legacy").length;
  const versionCount = diagnostics.filter((item) => item.category === "version").length;

  // 문제가 있는 종류만 필터로 보여 줍니다. (0개인 탭을 눌러 빈 화면을 만나지 않게)
  const availableFilters = FILTERS.filter((item) => {
    if (item.id === "all") {
      return true;
    }
    if (item.id === "error") {
      return counts.errors > 0;
    }
    if (item.id === "warning") {
      return counts.warnings > 0;
    }
    return counts.tips > 0;
  });
  /** 고른 필터가 사라졌으면(그 종류가 다 고쳐짐) 전체로 돌아갑니다. */
  const activeFilter: Filter = availableFilters.some((item) => item.id === filter) ? filter : "all";
  const shown = activeFilter === "all" ? diagnostics : diagnostics.filter((item) => item.severity === activeFilter);

  return (
    <section className={`diagnostic-bar ${open ? "expanded" : ""}`}>
      <button
        className="diag-summary"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        title={open ? "진단 목록 접기" : "진단 목록 펼치기 — 줄을 누르면 그 줄로 이동합니다"}
      >
        <span className="diag-chevron">{open ? <ChevronDown size={14} /> : <ChevronUp size={14} />}</span>
        <span className="diag-label">진단</span>
        {total === 0 ? (
          <span className="diag-ok">
            <CheckCircle2 size={13} /> 문제 없음
          </span>
        ) : (
          <span className="diag-counts">
            <span className="diag-count error">
              <i /> 오류 {counts.errors}
            </span>
            <span className="diag-count warning">
              <i /> 경고 {counts.warnings}
            </span>
            <span className="diag-count tip">
              <i /> 팁 {counts.tips}
            </span>
          </span>
        )}
        <span className="diag-spacer" />
        {legacyCount > 0 && <span className="diag-tag legacy">구버전 문법 {legacyCount}</span>}
        {versionCount > 0 && <span className="diag-tag version">버전 안내 {versionCount}</span>}
        {addonGroups.length > 0 && (
          <span className="diag-tag addon">
            <Boxes size={11} /> 누락 애드온 {addonGroups.length}
          </span>
        )}
        <span className="diag-hint">{total === 0 ? "실시간 정적 분석" : open ? "접기" : "자세히 보기"}</span>
      </button>

      {open && total === 0 && (
        <div className="diag-empty">
          <div className="diag-empty-main">
            <CheckCircle2 size={18} />
            <div>
              <strong>지금 파일에서 문법 문제를 찾지 못했습니다.</strong>
              <p>
                {versions
                  ? `MC ${versions.minecraftVersion} · Skript ${versions.skriptVersion} 기준으로 검사했습니다.`
                  : "프로젝트 버전을 고르면 버전에 맞는 검사도 함께 합니다."}{" "}
                저장한 뒤 리로드하면 서버에 반영됩니다.
              </p>
            </div>
          </div>
          <ul className="diag-empty-list">
            <li>들여쓰기·콜론·따옴표 같은 기본 문법</li>
            <li>선택한 버전에서 아직 안 되는 문법과 이미 바뀐 옛 표기</li>
            <li>프로젝트에 없는 애드온 전용 문법</li>
            <li>매 틱 반복처럼 서버를 느리게 만드는 코드</li>
          </ul>
        </div>
      )}

      {open && total > 0 && (
        <div className="diag-list">
          <div className="diag-filters" role="group" aria-label="진단 종류">
            {availableFilters.map((item) => (
              <button
                key={item.id}
                className={`diag-filter ${activeFilter === item.id ? "active" : ""} ${item.id}`}
                onClick={() => setFilter(item.id)}
                aria-pressed={activeFilter === item.id}
              >
                {item.label}
                <em>
                  {item.id === "all"
                    ? total
                    : item.id === "error"
                      ? counts.errors
                      : item.id === "warning"
                        ? counts.warnings
                        : counts.tips}
                </em>
              </button>
            ))}
            <span className="diag-legend" title="줄 색과 같은 색으로 표시됩니다">
              <span className="diag-legend-dot error" /> 오류
              <span className="diag-legend-dot warning" /> 경고·버전 안내
              <span className="diag-legend-dot tip" /> 팁
            </span>
          </div>

          {addonGroups.length > 0 && (
            <div className="diag-quickfix">
              <span>이 파일은 애드온 문법을 쓰고 있습니다:</span>
              {addonGroups.map((group) => (
                <button key={group.addonId} className="diag-quickfix-btn" onClick={() => onAddAddon(group.addonId)}>
                  <Plus size={11} /> {group.addonName} 추가 <em>{group.count}</em>
                </button>
              ))}
              <button className="diag-quickfix-btn ghost" onClick={onOpenAddons}>
                <Boxes size={11} /> 확장 관리
              </button>
            </div>
          )}

          {shown.length === 0 ? (
            <div className="diag-empty small">
              <Info size={14} />
              <span>이 종류의 진단은 없습니다. 다른 탭을 눌러 보세요.</span>
            </div>
          ) : (
            shown.map((item) => {
              const Icon = icons[item.severity] ?? Lightbulb;
              return (
                <div
                  className={`diag-item ${item.severity} ${item.category}`}
                  key={item.id}
                  role="button"
                  tabIndex={0}
                  title={`${item.line}행으로 이동`}
                  onClick={() => onJump(item.line)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      onJump(item.line);
                    }
                  }}
                >
                  <Icon size={14} className="diag-item-icon" />
                  <span className="diag-line">L{item.line}</span>
                  <span className="diag-body">
                    <span className="diag-message">{item.message}</span>
                    {item.lineText && <code className="diag-source">{item.lineText}</code>}
                    {item.tip && (
                      <span className="diag-tip">
                        <b className="diag-fix-label">고치는 법</b>
                        {item.tip}
                      </span>
                    )}
                    {item.example && (
                      <span className="diag-example-row">
                        <b className="diag-fix-label">예시</b>
                        <code className="diag-example">{item.example}</code>
                      </span>
                    )}
                  </span>
                  {item.fix?.kind === "add-addon" && (
                    <button
                      className="diag-fix"
                      onClick={(event) => {
                        event.stopPropagation();
                        if (item.fix?.kind === "add-addon") {
                          onAddAddon(item.fix.addonId);
                        }
                      }}
                    >
                      <Plus size={11} /> {item.fix.addonName} 추가
                    </button>
                  )}
                  <span className={`diag-category ${item.category}`}>{categoryLabel[item.category]}</span>
                </div>
              );
            })
          )}
        </div>
      )}
    </section>
  );
}
