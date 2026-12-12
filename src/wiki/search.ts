import { WIKI_CATEGORIES, type WikiCategory, type WikiEntry } from "./types";

export type WikiCategoryFilter = WikiCategory | "all";

export type WikiFilter = {
  category: WikiCategoryFilter;
  /** 한글 뜻·영문 이름·태그 어느 것으로 쳐도 걸립니다. */
  query: string;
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

/** 원래 순서(카테고리 → 정의 순서)를 지키면서 걸러 냅니다. */
export function filterWikiEntries(entries: WikiEntry[], filter: WikiFilter): WikiEntry[] {
  return entries.filter((entry) => matchesWikiCategory(entry, filter.category) && matchesWikiQuery(entry, filter.query));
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
