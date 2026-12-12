import { BookOpen, ChevronDown, Copy, CornerDownLeft, Highlighter, Plug, Search, ShieldCheck, X } from "lucide-react";
import { useMemo, useState } from "react";
import {
  canFilterByCompatibility,
  judgeWikiEntry,
  wikiCompatibilityCounts,
  wikiTargetLabel,
  type WikiTarget
} from "./compatibility";
import { cleanExampleCode, copyCodeToClipboard } from "./clipboard";
import { filterWikiEntries, wikiAddonNames, wikiCategoryCounts, wikiSearchHints, wikiSourceCounts } from "./search";
import {
  WIKI_CATEGORIES,
  WIKI_SOURCES,
  wikiCategoryShort,
  type WikiCategory,
  type WikiEntry,
  type WikiSource
} from "./types";
import { wikiEntries as allWikiEntries } from "./wikiData";

type Props = {
  /** 기본은 전체 위키. 검사·미리보기에서 좁혀 쓰려면 넘깁니다. */
  entries?: WikiEntry[];
  /** 넘기면 각 문법·예문 옆에 '에디터에 삽입' 버튼이 생깁니다. */
  onInsert?: (code: string, label: string) => void;
  /** 복사·삽입 결과를 상태줄에 알립니다. */
  onStatus?: (message: string) => void;
  /** 모달처럼 넓은 자리에서 쓸 때 */
  wide?: boolean;
  initialCategory?: WikiCategory | "all";
  initialQuery?: string;
  /**
   * 호환성 판정 기준 — 지금 프로젝트의 MC/Skript 버전과 추가한 애드온.
   * 없으면(런처에서 아무 값도 없을 때) 판정 없이 지원 범위 배지만 보여 줍니다.
   */
  target?: WikiTarget | null;
};

type Section = {
  id: WikiCategory;
  label: string;
  english: string;
  description: string;
  entries: WikiEntry[];
};

export function WikiBrowser({
  entries = allWikiEntries,
  onInsert,
  onStatus,
  wide = false,
  initialCategory = "all",
  initialQuery = "",
  target = null
}: Props) {
  const [category, setCategory] = useState<WikiCategory | "all">(initialCategory);
  const [query, setQuery] = useState(initialQuery);
  const [source, setSource] = useState<WikiSource>("all");
  const [addonName, setAddonName] = useState("all");
  const [onlyCompatible, setOnlyCompatible] = useState(false);
  /** 검색어를 미리 받아 결과가 하나면 그 항목을 펼친 채로 시작합니다. */
  const [openId, setOpenId] = useState<string | null>(() => {
    const matches = filterWikiEntries(entries, { category: initialCategory, query: initialQuery });
    return matches.length === 1 ? matches[0].id : null;
  });
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const counts = useMemo(() => wikiCategoryCounts(entries), [entries]);
  const sourceCounts = useMemo(() => wikiSourceCounts(entries), [entries]);
  const addons = useMemo(() => wikiAddonNames(entries), [entries]);
  const canFilter = canFilterByCompatibility(target);
  const targetLine = wikiTargetLabel(target);
  const compatibilityCounts = useMemo(
    () => (canFilter ? wikiCompatibilityCounts(entries, target) : null),
    [canFilter, entries, target]
  );

  const sections = useMemo<Section[]>(() => {
    const filtered = filterWikiEntries(entries, {
      category,
      query,
      source,
      addonName,
      onlyCompatible,
      target
    });
    if (category !== "all") {
      const meta = WIKI_CATEGORIES.find((item) => item.id === category)!;
      return [{ ...meta, entries: filtered }];
    }
    return WIKI_CATEGORIES.map((meta) => ({
      ...meta,
      entries: filtered.filter((entry) => entry.category === meta.id)
    })).filter((section) => section.entries.length > 0);
  }, [addonName, category, entries, onlyCompatible, query, source, target]);

  const resultCount = sections.reduce((total, section) => total + section.entries.length, 0);
  const hints = useMemo(() => wikiSearchHints(entries), [entries]);

  const flash = (key: string) => {
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey((current) => (current === key ? null : current)), 1400);
  };

  const copy = async (code: string, label: string) => {
    const ok = await copyCodeToClipboard(code);
    onStatus?.(ok ? `문법 위키 · ${label} 코드를 복사했습니다.` : "문법 위키 · 클립보드에 복사하지 못했습니다. 코드를 직접 선택해 복사해 주세요.");
    if (ok) {
      flash(`copy:${code}`);
    }
  };

  const insert = (code: string, label: string) => {
    if (!onInsert) {
      return;
    }
    onInsert(cleanExampleCode(code), label);
  };

  const changeQuery = (value: string) => {
    setQuery(value);
    const matches = filterWikiEntries(entries, { category, query: value, source, addonName });
    setOpenId(matches.length === 1 ? matches[0].id : null);
  };

  const changeSource = (next: WikiSource) => {
    setSource(next);
    if (next !== "addon") {
      setAddonName("all");
    }
  };

  const clearFilters = () => {
    setQuery("");
    setSource("all");
    setAddonName("all");
    setOnlyCompatible(false);
  };

  return (
    <div className={`wiki-browser ${wide ? "wide" : ""}`}>
      <div className="wiki-controls">
        <label className="wiki-search">
          <Search size={13} />
          <input
            value={query}
            onChange={(event) => changeQuery(event.target.value)}
            placeholder="검색 — 우클릭, 메시지, 텔레포트, on join, nbt"
            aria-label="문법 위키 검색"
            spellCheck={false}
          />
          {query && (
            <button className="wiki-search-clear" onClick={() => changeQuery("")} title="검색어 지우기" aria-label="검색어 지우기">
              <X size={12} />
            </button>
          )}
        </label>

        <div className="wiki-filters">
          <div className="wiki-source-filter" role="group" aria-label="출처 필터">
            {WIKI_SOURCES.map((item) => (
              <button
                key={item.id}
                className={`wiki-source-chip ${source === item.id ? "active" : ""}`}
                onClick={() => changeSource(item.id)}
                title={item.description}
                aria-pressed={source === item.id}
              >
                {item.label}
                <span className="wiki-source-count">
                  {item.id === "all" ? entries.length : item.id === "core" ? sourceCounts.core : sourceCounts.addon}
                </span>
              </button>
            ))}
          </div>
          {source === "addon" && (
            <select
              className="wiki-addon-select"
              value={addonName}
              onChange={(event) => setAddonName(event.target.value)}
              aria-label="애드온 고르기"
              title="보고 싶은 애드온만 골라 봅니다"
            >
              <option value="all">모든 애드온 ({sourceCounts.addon})</option>
              {addons.map((item) => (
                <option key={item.name} value={item.name}>
                  {item.name} ({item.count})
                </option>
              ))}
            </select>
          )}
          <label
            className={`wiki-compat-toggle ${canFilter ? "" : "disabled"} ${onlyCompatible && canFilter ? "on" : ""}`}
            title={
              canFilter
                ? "지금 프로젝트의 MC·Skript 버전과 애드온에 맞는 문법만 봅니다"
                : "프로젝트를 열면 지금 버전 기준으로 걸러 볼 수 있습니다"
            }
          >
            <input
              type="checkbox"
              checked={onlyCompatible && canFilter}
              disabled={!canFilter}
              onChange={(event) => setOnlyCompatible(event.target.checked)}
            />
            <ShieldCheck size={12} /> 현재 버전 호환만
          </label>
        </div>

        {canFilter && (
          <div className="wiki-target-line" title="호환성 판정 기준">
            <span className="wiki-target-label">판정 기준 · {targetLine}</span>
            {compatibilityCounts && (
              <span className="wiki-target-counts">
                <em className="ok">호환 {compatibilityCounts.ok}</em>
                <em className="warn">주의 {compatibilityCounts.version}</em>
                <em className="addon">애드온 필요 {compatibilityCounts.addon}</em>
              </span>
            )}
          </div>
        )}

        <div className="wiki-cats" role="tablist" aria-label="문법 갈래">
          <button
            role="tab"
            aria-selected={category === "all"}
            className={`wiki-cat ${category === "all" ? "active" : ""}`}
            onClick={() => setCategory("all")}
            title="다섯 갈래를 모두 봅니다"
          >
            전체 <span className="wiki-cat-count">{entries.length}</span>
          </button>
          {WIKI_CATEGORIES.map((item) => (
            <button
              key={item.id}
              role="tab"
              aria-selected={category === item.id}
              className={`wiki-cat wiki-cat-${item.id} ${category === item.id ? "active" : ""}`}
              onClick={() => setCategory(item.id)}
              title={item.description}
            >
              {item.label} <span className="wiki-cat-count">{counts[item.id]}</span>
            </button>
          ))}
        </div>

        <div className="wiki-result-line">
          {query ? (
            <span>
              <Highlighter size={11} /> ‘{query}’ 검색 결과 <strong>{resultCount}</strong>개
            </span>
          ) : (
            <span>
              <BookOpen size={11} /> {resultCount}개 문법 · 항목을 누르면 설명과 예문이 펼쳐집니다
            </span>
          )}
        </div>
      </div>

      <div className="wiki-scroll">
        {resultCount === 0 ? (
          <div className="wiki-empty">
            <Search size={16} />
            <p>
              {onlyCompatible && canFilter
                ? "지금 버전에 호환되는 문법이 없습니다. ‘현재 버전 호환만’을 끄고 다시 보세요."
                : `‘${query}’에 맞는 문법이 없습니다.`}
              {!(onlyCompatible && canFilter) && (
                <>
                  <br />
                  문법 이름(`on join`)이나 한국어 뜻(예: {hints.map((hint) => `‘${hint}’`).join(", ")})으로 찾아보세요.
                </>
              )}
            </p>
            <button className="ghost-btn" onClick={clearFilters}>
              필터 지우기
            </button>
          </div>
        ) : (
          sections.map((section) => (
            <section className="wiki-section" key={section.id}>
              <div className="wiki-section-head">
                <span className={`wiki-cat-chip ${section.id}`}>{wikiCategoryShort(section.id)}</span>
                <span className="wiki-section-title">{section.label}</span>
                <span className="wiki-section-english">{section.english}</span>
                <span className="wiki-section-count">{section.entries.length}</span>
              </div>
              {!query && <p className="wiki-section-desc">{section.description}</p>}

              {section.entries.map((entry) => {
                const open = openId === entry.id;
                const verdict = judgeWikiEntry(entry, target);
                return (
                  <article className={`wiki-entry ${open ? "open" : ""}`} key={entry.id}>
                    <button
                      className="wiki-entry-head"
                      onClick={() => setOpenId(open ? null : entry.id)}
                      aria-expanded={open}
                      title={open ? "접기" : "설명과 예문 펼치기"}
                    >
                      <span className="wiki-entry-title">
                        <code>{entry.title}</code>
                        {entry.addon && (
                          <span className="wiki-entry-addon" title={`${entry.addon} 확장이 필요합니다`}>
                            <Plug size={9} /> {entry.addon}
                          </span>
                        )}
                      </span>
                      <span className="wiki-entry-feeling">{entry.feeling}</span>
                      {verdict.versionBadge && (
                        <span className="wiki-version-badge" title="지원 버전 범위">
                          {verdict.versionBadge}
                        </span>
                      )}
                      {verdict.label && (
                        <span className={`wiki-compat-badge ${verdict.tone}`} title={verdict.reasons.join(" ")}>
                          {verdict.label}
                        </span>
                      )}
                      <span className="wiki-entry-meta">{entry.examples.length}개 예문</span>
                      <ChevronDown size={13} className={`wiki-chevron ${open ? "open" : ""}`} />
                    </button>

                    {open && (
                      <div className="wiki-entry-body">
                        <p className="wiki-feeling">{entry.feeling}</p>

                        <div className="wiki-compat-detail">
                          <span className={`wiki-compat-badge ${verdict.tone}`}>{verdict.label || "버전 판정 없음"}</span>
                          <span className="wiki-compat-scope">
                            {verdict.versionBadge ? `지원 범위: ${verdict.versionBadge}` : "지원 범위: 제한 없음"}
                          </span>
                          {verdict.reasons.map((reason) => (
                            <span className="wiki-compat-reason" key={reason}>
                              {reason}
                            </span>
                          ))}
                        </div>

                        <div className="wiki-syntax">
                          <span className="wiki-syntax-label">문법</span>
                          <code className="wiki-syntax-code">{entry.syntax}</code>
                          <span className="wiki-actions">
                            <button
                              className="wiki-action"
                              onClick={() => void copy(entry.syntax, `${entry.title} 문법`)}
                              title="문법 표기를 복사"
                            >
                              <Copy size={11} />
                              {copiedKey === `copy:${entry.syntax}` ? "복사됨" : "복사"}
                            </button>
                            {onInsert && (
                              <button
                                className="wiki-action accent"
                                onClick={() => insert(entry.syntax, entry.title)}
                                title="이 문법 틀을 에디터 커서 자리에 넣습니다"
                              >
                                <CornerDownLeft size={11} />
                                삽입
                              </button>
                            )}
                          </span>
                        </div>

                        {entry.versionNote && <p className="wiki-note">{entry.versionNote}</p>}
                        {entry.addon && (
                          <p className="wiki-note">
                            확장 필요: {entry.addon}
                            {verdict.status === "addon" ? " · 아직 프로젝트에 추가되지 않았습니다" : ""}
                          </p>
                        )}

                        <div className="wiki-examples">
                          <div className="wiki-examples-title">
                            예문 <span>{entry.examples.length}</span>
                            <em>최대 5개</em>
                          </div>
                          {entry.examples.map((example, index) => (
                            <div className="wiki-example" key={`${entry.id}-${index}`}>
                              <pre className="wiki-code">{example.code}</pre>
                              <div className="wiki-example-foot">
                                <span className="wiki-example-desc">{example.description}</span>
                                <span className="wiki-actions">
                                  <button
                                    className="wiki-action"
                                    onClick={() => void copy(example.code, `${entry.title} 예문`)}
                                    title="예문 코드를 복사"
                                  >
                                    <Copy size={11} />
                                    {copiedKey === `copy:${example.code}` ? "복사됨" : "복사"}
                                  </button>
                                  {onInsert && (
                                    <button
                                      className="wiki-action accent"
                                      onClick={() => insert(example.code, `${entry.title} 예문`)}
                                      title="예문 코드를 에디터 커서 자리에 넣습니다"
                                    >
                                      <CornerDownLeft size={11} />
                                      삽입
                                    </button>
                                  )}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>

                        <div className="wiki-tags">
                          {entry.keywords.map((keyword) => (
                            <button
                              key={keyword}
                              className="wiki-tag"
                              onClick={() => changeQuery(keyword)}
                              title={`‘${keyword}’로 검색`}
                            >
                              #{keyword}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
            </section>
          ))
        )}
      </div>
    </div>
  );
}
