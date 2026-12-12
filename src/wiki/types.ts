/** 문법 위키 한 항목이 속하는 다섯 갈래. */
export type WikiCategory = "event" | "effect" | "condition" | "expression" | "structure";

/** 예문 하나 — 코드와 그 코드가 하는 일을 한 줄로 적은 설명. */
export type WikiExample = {
  code: string;
  description: string;
};

/**
 * 문법 하나가 동작하는 버전 범위. `min` 은 포함, `max` 는 미포함입니다.
 * (카탈로그의 VersionRangeSpec 과 같은 규칙이라 `inVersionSpec` 을 그대로 씁니다.)
 */
export type WikiVersionRange = {
  min?: string;
  max?: string;
};

/**
 * 이 문법이 쓸 수 있는 버전. 비워 두면 "제한 없음"입니다.
 * 애드온 문법은 적지 않으면 그 애드온의 카탈로그 호환 범위를 그대로 물려받습니다
 * (`src/wiki/compatibility.ts` 의 `effectiveWikiCompatibility`).
 */
export type WikiCompatibility = {
  minecraft?: WikiVersionRange;
  skript?: WikiVersionRange;
  /** 구형 애드온·구형 표기 전용이라 최신 버전에서는 권하지 않는 문법 */
  legacy?: boolean;
};

/**
 * 위키 항목 하나.
 * 코드를 쓰다가 "이 문법이 어떤 느낌이었지" 할 때 바로 읽으라고 만든 자료입니다.
 */
export type WikiEntry = {
  /** 검색·선택에 쓰는 고유 id (영문 소문자·하이픈) */
  id: string;
  category: WikiCategory;
  /** 대표 문법 이름 (예: `on rightclick:`) */
  title: string;
  /** 어떤 느낌인지 한눈에 들어오는 직관적인 설명 */
  feeling: string;
  /** 문법 패턴 표기 (예: `on rightclick [with/on] <대상>`) */
  syntax: string;
  /** 실전 예문 1~5개 */
  examples: WikiExample[];
  /** 한국어·영어 검색용 키워드 */
  keywords: string[];
  /** 버전별 차이·주의사항 */
  versionNote?: string;
  /** 이 문법이 필요한 확장(애드온)이 있으면 그 이름 (`addons.ts` 의 이름과 같게) */
  addon?: string;
  /** 이 문법이 동작하는 MC·Skript 버전 범위 (없으면 애드온 범위를 물려받거나 제한 없음) */
  compatibility?: WikiCompatibility;
  /**
   * `src/catalog/versionSyntax.ts` 의 규칙과 같은 문법이면 그 규칙 id.
   * 위키의 버전 범위와 진단 규칙이 어긋나지 않는지 검증에서 대조합니다.
   */
  syntaxRule?: string;
};

export type WikiCategoryMeta = {
  id: WikiCategory;
  /** 탭에 보이는 짧은 이름 */
  label: string;
  /** 영문 이름 */
  english: string;
  /** 이 갈래가 무엇을 담는지 한 줄 설명 */
  description: string;
};

/** 위키가 한 항목에 담을 수 있는 예문의 최대 개수. */
export const MAX_WIKI_EXAMPLES = 5;

export const WIKI_CATEGORIES: WikiCategoryMeta[] = [
  {
    id: "event",
    label: "이벤트",
    english: "Event",
    description: "무언가 일어났을 때 시작되는 블록 — on join, on break 처럼 '언제'를 정합니다."
  },
  {
    id: "effect",
    label: "효과",
    english: "Effect",
    description: "실제로 무언가를 하는 한 줄 — send, give, teleport 처럼 '무엇을 할지'입니다."
  },
  {
    id: "condition",
    label: "조건",
    english: "Condition",
    description: "맞는지 틀리는지 판단하는 식 — if와 함께 써서 '경우'를 나눕니다."
  },
  {
    id: "expression",
    label: "표현식",
    english: "Expression",
    description: "값을 꺼내 오는 말 — player, player's health 처럼 '무엇을' 가리킵니다."
  },
  {
    id: "structure",
    label: "구조",
    english: "Structure",
    description: "코드를 담는 틀 — command, function, loop, if 처럼 '모양'을 만듭니다."
  }
];

const CATEGORY_LABELS = new Map(WIKI_CATEGORIES.map((category) => [category.id, category.label]));
const CATEGORY_BY_ENGLISH = new Map<string, WikiCategory>(
  WIKI_CATEGORIES.map((category) => [category.english.toLowerCase(), category.id])
);

export function isWikiCategory(value: unknown): value is WikiCategory {
  return typeof value === "string" && CATEGORY_LABELS.has(value as WikiCategory);
}

/** `event` → `이벤트`. 모르는 값은 그대로 돌려줍니다. */
export function wikiCategoryLabel(value: WikiCategory | "all"): string {
  if (value === "all") {
    return "전체";
  }
  return CATEGORY_LABELS.get(value) ?? value;
}

/** 탭에 보이는 이름. `Event` 처럼 영문 대문자 시작을 받아 옵니다. */
export function wikiCategoryFromEnglish(value: string): WikiCategory | null {
  return CATEGORY_BY_ENGLISH.get(value.trim().toLowerCase()) ?? null;
}

/** 출처 필터 — 코어 문법인지, 애드온이 더해 주는 문법인지. */
export type WikiSource = "all" | "core" | "addon";

export const WIKI_SOURCES: Array<{ id: WikiSource; label: string; description: string }> = [
  { id: "all", label: "전체", description: "코어와 애드온 문법을 함께 봅니다" },
  { id: "core", label: "코어", description: "Skript만 설치해도 쓰는 기본 문법" },
  { id: "addon", label: "애드온", description: "확장(애드온)을 설치해야 쓰는 문법" }
];

/** 축약 라벨 (좁은 패널의 카드 배지에 씁니다). */
export function wikiCategoryShort(value: WikiCategory): string {
  switch (value) {
    case "event":
      return "EVENT";
    case "effect":
      return "EFFECT";
    case "condition":
      return "COND";
    case "expression":
      return "EXPR";
    case "structure":
      return "STRUCT";
    default:
      return value;
  }
}
