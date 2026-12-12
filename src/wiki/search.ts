import { canFilterByCompatibility, judgeWikiEntry, wikiSourceOf, type WikiTarget } from "./compatibility";
import { WIKI_CATEGORIES, type WikiCategory, type WikiEntry, type WikiSource } from "./types";

export type WikiCategoryFilter = WikiCategory | "all";

export type WikiFilter = {
  category: WikiCategoryFilter;
  /** 한글 뜻·영문 이름·태그 어느 것으로 쳐도 걸립니다. */
  query: string;
  /** 출처 — 전체 / 코어(애드온 불필요) / 애드온 */
  source?: WikiSource;
  /** source 가 "addon" 일 때 특정 애드온만 (애드온 이름, "all" 이면 전부) */
  addonName?: string;
  /** 켜면 지금 프로젝트 버전에 호환되는 문법만 남깁니다 (target 이 있어야 동작) */
  onlyCompatible?: boolean;
  target?: WikiTarget | null;
};

/** 소문자·공백 정리. `On RightClick` 도 `on rightclick` 과 같게 봅니다. */
export function normalizeWikiQuery(value: string): string {
  return value.toLowerCase().replace(/\s+/g, " ").trim();
}

/**
 * 검색에 걸리는 글자를 한 덩어리로 모읍니다.
 * 이름·문법·느낌 설명·태그·예문 코드와 그 설명까지 전부 검색 대상입니다.
 */
export function wikiSearchText(entry: WikiEntry): string {
  return normalizeWikiQuery(
    [
      entry.title,
      entry.syntax,
      entry.feeling,
      entry.category,
      entry.keywords.join(" "),
      entry.versionNote ?? "",
      entry.addon ?? "",
      ...entry.examples.map((example) => `${example.code} ${example.description}`)
    ].join(" ")
  );
}

/**
 * 검색어를 공백으로 나눈 조각이 모두 들어 있어야 맞는 것으로 봅니다.
 * (`우클릭 다이아` → 우클릭과 다이아가 둘 다 있는 항목)
 */
export function matchesWikiQuery(entry: WikiEntry, query: string): boolean {
  const normalized = normalizeWikiQuery(query);
  if (!normalized) {
    return true;
  }
  const haystack = wikiSearchText(entry);
  return normalized.split(" ").every((token) => haystack.includes(token));
}

export function matchesWikiCategory(entry: WikiEntry, category: WikiCategoryFilter): boolean {
  return category === "all" || entry.category === category;
}

/** 출처 필터 — 코어 문법은 addon 이 비어 있습니다. */
export function matchesWikiSource(entry: WikiEntry, source: WikiSource = "all", addonName?: string): boolean {
  if (source === "all") {
    return true;
  }
  if (wikiSourceOf(entry) !== source) {
    return false;
  }
  if (source === "addon" && addonName && addonName !== "all") {
    return (entry.addon ?? "").trim().toLowerCase() === addonName.trim().toLowerCase();
  }
  return true;
}

/** 원래 순서(카테고리 → 정의 순서)를 지키면서 걸러 냅니다. */
export function filterWikiEntries(entries: WikiEntry[], filter: WikiFilter): WikiEntry[] {
  const onlyCompatible = Boolean(filter.onlyCompatible) && canFilterByCompatibility(filter.target);
  return entries.filter(
    (entry) =>
      matchesWikiCategory(entry, filter.category) &&
      matchesWikiSource(entry, filter.source, filter.addonName) &&
      matchesWikiQuery(entry, filter.query) &&
      (!onlyCompatible || judgeWikiEntry(entry, filter.target).status === "ok")
  );
}

/** 위키에 실린 애드온 이름 목록 (출처 필터의 애드온 선택지). */
export function wikiAddonNames(entries: WikiEntry[]): Array<{ name: string; count: number }> {
  const counts = new Map<string, number>();
  for (const entry of entries) {
    if (!entry.addon) {
      continue;
    }
    counts.set(entry.addon, (counts.get(entry.addon) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((left, right) => right.count - left.count || left.name.localeCompare(right.name));
}

/** 코어·애드온 항목 수 (출처 필터 배지). */
export function wikiSourceCounts(entries: WikiEntry[]): { core: number; addon: number } {
  let core = 0;
  let addon = 0;
  for (const entry of entries) {
    if (entry.addon) {
      addon += 1;
    } else {
      core += 1;
    }
  }
  return { core, addon };
}

export function wikiCategoryCounts(entries: WikiEntry[]): Record<WikiCategory, number> {
  const counts = Object.fromEntries(WIKI_CATEGORIES.map((category) => [category.id, 0])) as Record<WikiCategory, number>;
  for (const entry of entries) {
    counts[entry.category] += 1;
  }
  return counts;
}

/**
 * 검색 결과가 없을 때 "무엇으로 찾으면 되는지" 알려 줄 예시 검색어.
 * 항목의 한국어 키워드 중 짧은 것부터 골라 중복 없이 돌려줍니다.
 */
export function wikiSearchHints(entries: WikiEntry[], limit = 4): string[] {
  const pool = entries.flatMap((entry) => entry.keywords.filter((keyword) => /^[가-힣]+$/.test(keyword)));
  const unique: string[] = [];
  for (const keyword of pool.sort((a, b) => a.length - b.length)) {
    if (!unique.includes(keyword)) {
      unique.push(keyword);
    }
    if (unique.length >= limit) {
      break;
    }
  }
  return unique;
}
