import { findNewerSyntaxRule } from "../catalog/versionSyntax";
import { compareVersions } from "../catalog/versions";
import { wikiAddonPackage, wikiSourceOf } from "./compatibility";
import { addonEntries } from "./data/addonEntries";
import { conditionEntries } from "./data/conditionEntries";
import { effectEntries } from "./data/effectEntries";
import { eventEntries } from "./data/eventEntries";
import { expressionEntries } from "./data/expressionEntries";
import { structureEntries } from "./data/structureEntries";
import { MAX_WIKI_EXAMPLES, WIKI_CATEGORIES, type WikiCategory, type WikiEntry } from "./types";

/**
 * 문법 위키 전체 자료.
 * 코어(event → effect → condition → expression → structure)를 먼저, 애드온 문법을 뒤에 담아
 * '전체' 탭에서도 읽는 순서가 자연스럽게 이어집니다.
 */
export const wikiEntries: WikiEntry[] = [
  ...eventEntries,
  ...effectEntries,
  ...conditionEntries,
  ...expressionEntries,
  ...structureEntries,
  ...addonEntries
];

/** 코어 문법만 (출처 필터 `코어`). */
export const coreWikiEntries: WikiEntry[] = wikiEntries.filter((entry) => wikiSourceOf(entry) === "core");

/** 애드온 문법만 (출처 필터 `애드온`). */
export const addonWikiEntries: WikiEntry[] = wikiEntries.filter((entry) => wikiSourceOf(entry) === "addon");

export const wikiEntryById = new Map(wikiEntries.map((entry) => [entry.id, entry]));

export function findWikiEntry(id: string): WikiEntry | null {
  return wikiEntryById.get(id) ?? null;
}

export function wikiEntriesOf(category: WikiCategory): WikiEntry[] {
  return wikiEntries.filter((entry) => entry.category === category);
}

/** 카테고리별 항목 수 (탭 배지에 씁니다). */
export function wikiCategoryTotals(): Array<{ id: WikiCategory; label: string; count: number }> {
  return WIKI_CATEGORIES.map((category) => ({
    id: category.id,
    label: category.label,
    count: wikiEntriesOf(category.id).length
  }));
}

export type WikiDataProblem = {
  entryId: string;
  problem: string;
};

/**
 * 위키 데이터 무결성 점검 — 화면(패널·모달)과 `npm run verify:completion`이 같은 규칙을 씁니다.
 *  - id 중복 없음, id 형식(영문 소문자·숫자·하이픈)
 *  - 카테고리·이름·느낌 설명·문법 표기·키워드가 비어 있지 않음
 *  - 예문 1~5개, 각 예문의 코드와 설명이 비어 있지 않음
 *  - 애드온 문법의 `addon` 이름이 카탈로그(addons.ts)에 실제로 있는 이름인지
 *  - `compatibility` 범위 표기가 버전 모양인지, 애드온 범위보다 넓지 않은지
 *  - `syntaxRule` 이 versionSyntax.ts 규칙과 같은 최소 버전을 말하는지
 */
export function checkWikiData(entries: WikiEntry[] = wikiEntries): WikiDataProblem[] {
  const problems: WikiDataProblem[] = [];
  const seen = new Set<string>();
  const categories = new Set(WIKI_CATEGORIES.map((category) => category.id));

  for (const entry of entries) {
    const push = (problem: string) => problems.push({ entryId: entry.id || "(id 없음)", problem });
    if (!entry.id || !/^[a-z0-9-]+$/.test(entry.id)) {
      push("id 가 비었거나 형식(영문 소문자·숫자·하이픈)이 아닙니다");
    } else if (seen.has(entry.id)) {
      push("id 가 중복됩니다");
    }
    seen.add(entry.id);

    if (!categories.has(entry.category)) {
      push(`알 수 없는 카테고리: ${String(entry.category)}`);
    }
    if (!entry.title.trim()) {
      push("title 이 비었습니다");
    }
    if (entry.feeling.trim().length < 10) {
      push("feeling(느낌 설명)이 너무 짧습니다");
    }
    if (!entry.syntax.trim()) {
      push("syntax(문법 표기)가 비었습니다");
    }
    if (!Array.isArray(entry.examples) || entry.examples.length < 1) {
      push("예문이 하나도 없습니다");
    } else if (entry.examples.length > MAX_WIKI_EXAMPLES) {
      push(`예문이 ${entry.examples.length}개입니다 (최대 ${MAX_WIKI_EXAMPLES}개)`);
    } else {
      entry.examples.forEach((example, index) => {
        if (!example.code.trim()) {
          push(`${index + 1}번째 예문 코드가 비었습니다`);
        }
        if (!example.description.trim()) {
          push(`${index + 1}번째 예문 설명이 비었습니다`);
        }
      });
    }
    if (!entry.keywords.length || entry.keywords.some((keyword) => !keyword.trim())) {
      push("keywords 가 비었습니다");
    }

    // 애드온 이름은 카탈로그 이름과 같아야 확장 패널·자동완성과 같은 애드온을 가리킵니다.
    const addon = wikiAddonPackage(entry);
    if (entry.addon && !addon) {
      push(`카탈로그에 없는 애드온 이름: ${entry.addon}`);
    }
    if (entry.addon && entry.compatibility) {
      const ceiling = addon?.compatibility !== "all" ? addon?.compatibility : undefined;
      if (ceiling?.minecraft?.min && entry.compatibility.minecraft?.min) {
        if (compareVersions(entry.compatibility.minecraft.min, ceiling.minecraft.min) < 0) {
          push(`compatibility.minecraft.min ${entry.compatibility.minecraft.min} 이 애드온 최소 ${ceiling.minecraft.min} 보다 낮습니다`);
        }
      }
      if (ceiling?.skript?.min && entry.compatibility.skript?.min) {
        if (compareVersions(entry.compatibility.skript.min, ceiling.skript.min) < 0) {
          push(`compatibility.skript.min ${entry.compatibility.skript.min} 이 애드온 최소 ${ceiling.skript.min} 보다 낮습니다`);
        }
      }
    }
    for (const [field, range] of [
      ["minecraft", entry.compatibility?.minecraft],
      ["skript", entry.compatibility?.skript]
    ] as const) {
      for (const bound of [range?.min, range?.max]) {
        if (bound && !/^\d+(\.\d+)*(\.x)?$/.test(bound)) {
          push(`compatibility.${field} 표기가 버전 모양이 아닙니다: ${bound}`);
        }
      }
      if (range?.min && range?.max && compareVersions(range.min, range.max) >= 0) {
        push(`compatibility.${field} 범위가 비었습니다 (${range.min} ~ ${range.max})`);
      }
    }

    // 위키의 버전 범위와 진단 규칙(versionSyntax)의 최소 버전이 어긋나면 안 됩니다.
    if (entry.syntaxRule) {
      const rule = findNewerSyntaxRule(entry.syntaxRule);
      if (!rule) {
        push(`versionSyntax에 없는 규칙: ${entry.syntaxRule}`);
      } else {
        if (rule.minSkript && entry.compatibility?.skript?.min !== rule.minSkript) {
          push(`syntaxRule ${rule.id} 의 Skript 최소 버전(${rule.minSkript})과 다릅니다`);
        }
        if (rule.minMinecraft && entry.compatibility?.minecraft?.min !== rule.minMinecraft) {
          push(`syntaxRule ${rule.id} 의 MC 최소 버전(${rule.minMinecraft})과 다릅니다`);
        }
      }
    }
  }

  return problems;
}
