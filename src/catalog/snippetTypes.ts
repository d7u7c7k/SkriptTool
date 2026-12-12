import { compareVersions } from "./versions";

/**
 * 스니펫과 자동완성 후보가 따르는 버전 조건.
 * `min` 은 포함, `max` 는 미포함입니다. (예: { min: "2.8.0" } → 2.8.0 이상)
 */
export type VersionRange = {
  min?: string;
  max?: string;
};

/** 같은 자리에서 버전에 따라 표기가 달라질 때 쓰는 한 벌. 최신 표기를 배열 앞에 둡니다. */
export type SnippetVariant = {
  label: string;
  /** Monaco 스니펫 문법. 탭스톱은 ${1:기본값} 형태로 씁니다. */
  insert: string;
  /** 이 표기에만 붙는 짧은 메모 (예: "Skript 2.8+ 표기") */
  note?: string;
  range?: VersionRange;
};

/** 후보 목록에서 묶어 보여 줄 분류. */
export type SnippetGroup = "event" | "structure" | "condition" | "effect" | "pattern";

/** 이 스니펫을 쓸 수 있는 자리. root = 들여쓰기 0(트리거/설정), body = 블록 안. */
export type SnippetPlace = "root" | "body" | "any";

export type SnippetDefinition = {
  /** 카탈로그 안에서 유일한 ID */
  id: string;
  group: SnippetGroup;
  where: SnippetPlace;
  /** 후보 목록에 붙는 한 줄 요약 */
  summary: string;
  /** 제자 교육용 설명 (Markdown). 프로젝트 버전에 맞춰 고른 표기의 호환 정보가 뒤에 붙습니다. */
  documentation: string;
  variants: SnippetVariant[];
  /** 이 스니펫에 필요한 애드온 ID (코어 스니펫은 비어 있음) */
  addon?: string;
  /** 이 스니펫이 동작하는 Minecraft 버전 (애드온 기능이 MC에 묶여 있을 때) */
  minecraft?: VersionRange;
  /** 이 스니펫 자체가 동작하는 Skript 버전 (표기 차이는 variants 로 다룹니다) */
  skript?: VersionRange;
  /** 목록 정렬 가중치. 작을수록 자주 쓰는 스니펫입니다. */
  order?: number;
};

/** 지금 프로젝트 버전에 맞춰 고른 표기 하나와 그 근거. */
export type ResolvedSnippet = {
  definition: SnippetDefinition;
  variant: SnippetVariant;
  /** 지금 버전에서는 예전 표기 (max 조건에 걸린 표기) 인지 */
  legacy: boolean;
  /** 다른 버전에서 쓰는 표기 안내. 없으면 빈 문자열. */
  compatibility: string;
};

export function inVersionRange(version: string, range?: VersionRange): boolean {
  if (!range) {
    return true;
  }
  if (range.min && compareVersions(version, range.min) < 0) {
    return false;
  }
  if (range.max && compareVersions(version, range.max) >= 0) {
    return false;
  }
  return true;
}

/**
 * 지금 Skript 버전에 맞는 표기 하나를 고릅니다.
 * 맞는 표기가 하나도 없으면 null (그 버전에서는 이 스니펫을 보여 주지 않습니다).
 */
export function resolveSnippet(definition: SnippetDefinition, skriptVersion: string): ResolvedSnippet | null {
  if (!inVersionRange(skriptVersion, definition.skript)) {
    return null;
  }

  const index = definition.variants.findIndex((variant) => inVersionRange(skriptVersion, variant.range));
  if (index < 0) {
    return null;
  }

  const variant = definition.variants[index];
  return {
    definition,
    variant,
    legacy: Boolean(variant.range?.max),
    compatibility: compatibilityNote(definition.variants, index, variant)
  };
}

/** Monaco 스니펫 문법을 사람이 읽는 글자로 바꿉니다 (설명·미리보기·비교용). */
export function plainSnippetText(text: string): string {
  return text
    .replace(/\$\{\d+:((?:\\.|[^}])*)\}/g, "$1")
    .replace(/\$\{\d+\}/g, "")
    .replace(/\$\d+/g, "")
    .replace(/\\([$}\\])/g, "$1");
}

/** 두 표기에서 처음 달라지는 줄 — 다른 버전 표기를 인용할 때 씁니다. */
function firstDifferentLine(base: string, other: string): string {
  const baseLines = plainSnippetText(base).split("\n");
  const otherLines = plainSnippetText(other).split("\n");
  const length = Math.max(baseLines.length, otherLines.length);
  for (let index = 0; index < length; index += 1) {
    if ((baseLines[index] ?? "") !== (otherLines[index] ?? "")) {
      return (otherLines[index] ?? otherLines[index - 1] ?? "").trim();
    }
  }
  return otherLines.join(" ").trim();
}

/** 고른 표기 옆에 붙일 "다른 버전에서는 이렇게 씁니다" 안내. */
function compatibilityNote(
  variants: SnippetVariant[],
  chosenIndex: number,
  chosen: SnippetVariant
): string {
  const newer = variants.slice(0, chosenIndex).find((variant) => variant.range?.min);
  if (newer?.range?.min) {
    return `Skript ${newer.range.min} 이상에서는 \`${firstDifferentLine(chosen.insert, newer.insert)}\` 표기를 씁니다.`;
  }
  const older = variants.slice(chosenIndex + 1).find((variant) => variant.range?.max);
  if (older?.range?.max) {
    return `Skript ${older.range.max} 미만(구버전)에서는 \`${firstDifferentLine(chosen.insert, older.insert)}\` 표기를 씁니다.`;
  }
  return "";
}

/**
 * 애드온 스니펫이 이 프로젝트 환경에서 쓸 수 있는지 확인합니다.
 * (코어 스니펫은 addon 이 없으므로 항상 true)
 */
export function snippetAvailableForEnvironment(
  definition: SnippetDefinition,
  environment: { minecraftVersion: string; skriptVersion: string; addons: string[] }
): boolean {
  if (definition.addon && !environment.addons.includes(definition.addon)) {
    return false;
  }
  if (!inVersionRange(environment.minecraftVersion, definition.minecraft)) {
    return false;
  }
  if (!inVersionRange(environment.skriptVersion, definition.skript)) {
    return false;
  }
  return true;
}
