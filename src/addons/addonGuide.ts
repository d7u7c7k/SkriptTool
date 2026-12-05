import { addonSnippetsFor } from "../catalog/addonSnippets";
import type { AddonPackage, CustomAddonEntry } from "../catalog/types";

/**
 * 확장(애드온) 카드의 "설명 더 보기" 내용을 만듭니다.
 *
 * 카드에는 이름·버전·한 줄 설명만 보이고, 펼치면
 *   1) 기능 설명(요약 문장들)
 *   2) 대표 구문별 용도 (스니펫의 summary + documentation 첫 문단)
 *   3) 주의사항 (카탈로그의 notes + 함께 설치해야 하는 플러그인 + 구형·버전 경고)
 * 를 보여 줍니다. 화면과 검증(verify:completion)이 같은 함수를 쓰므로, 카드에 적히는
 * 글과 검사하는 글이 어긋나지 않습니다.
 */

export type AddonSyntaxGuideEntry = {
  /** 카드에 보이는 구문 (스니펫 라벨 또는 예시) */
  label: string;
  /** 한 줄 용도 */
  usage: string;
  /** 자세한 설명 (없으면 빈 문자열) */
  detail: string;
};

export type AddonGuide = {
  /** 카드 요약 — 기능 설명 문장들 */
  summary: string[];
  /** 구문별 용도·예시 */
  syntaxGuide: AddonSyntaxGuideEntry[];
  /** 주의사항 */
  cautions: string[];
  /** 펼쳤을 때 보여 줄 내용이 있는지 */
  hasDetails: boolean;
};

/** 설명 문단을 문장 단위로 나눕니다. (너무 길면 카드가 답답해집니다) */
function summarySentences(description: string): string[] {
  const text = description.trim();
  if (!text) {
    return [];
  }
  const parts = text
    .split(/(?<=[.!?])\s+/)
    .map((part) => part.trim())
    .filter(Boolean);
  return parts.length > 0 ? parts : [text];
}

function firstParagraph(documentation: string): string {
  return documentation.split(/\n{2,}/)[0]?.trim() ?? "";
}

/**
 * 커스텀 애드온 항목을 고릅니다. 호출한 쪽이 원본을 넘기지 않아도
 * 카드용 패키지(custom: true)에서 지원 구문을 되살릴 수 있게 합니다.
 */
function customEntryOf(addon: AddonPackage, custom?: CustomAddonEntry | null): CustomAddonEntry | null {
  if (custom) {
    return custom;
  }
  if (addon.custom) {
    return {
      id: addon.id,
      name: addon.name,
      version: addon.versions[0] ?? "1.0.0",
      description: addon.description,
      syntaxes: [...(addon.examples ?? [])],
      enabled: true
    };
  }
  return null;
}

/** 카탈로그 애드온의 스니펫에서 구문 안내를 만듭니다. */
export function syntaxGuideFor(addon: AddonPackage, custom?: CustomAddonEntry | null): AddonSyntaxGuideEntry[] {
  const entry = customEntryOf(addon, custom);
  if (entry) {
    return entry.syntaxes.map((syntax) => ({
      label: syntax,
      usage: "이 애드온이 추가하는 구문",
      detail: ""
    }));
  }

  const snippets = addonSnippetsFor(addon.id);
  if (snippets.length > 0) {
    return snippets.map((snippet) => ({
      label: snippet.variants[0]?.label ?? snippet.summary,
      usage: snippet.summary,
      detail: firstParagraph(snippet.documentation)
    }));
  }

  // 스니펫이 없으면 카드의 예시(sample·examples)로 채웁니다.
  const examples = addon.examples?.length ? addon.examples : addon.sample ? [addon.sample] : [];
  return examples.map((example) => ({ label: example, usage: "대표 예시", detail: "" }));
}

/**
 * 주의사항. 카탈로그 notes 다음에 함께 설치해야 하는 플러그인·구형 애드온 경고를 붙입니다.
 * 같은 문장이 두 번 나오지 않게 순서를 지키며 중복을 지웁니다.
 */
export function addonCautions(addon: AddonPackage, custom?: CustomAddonEntry | null): string[] {
  const entry = customEntryOf(addon, custom);
  const cautions: string[] = [];
  const push = (value: string | undefined | null) => {
    const text = (value ?? "").trim();
    if (text && !cautions.includes(text)) {
      cautions.push(text);
    }
  };

  for (const note of addon.notes ?? []) {
    push(note);
  }

  if (entry) {
    push("커스텀 애드온은 버전 판정을 하지 않습니다. 서버에 이 .jar 가 설치되어 있는지 직접 확인해 주세요.");
    push("적어 둔 지원 구문은 자동완성·진단에만 쓰입니다. 실제 문법이 다르면 서버 콘솔의 오류를 보고 고쳐 주세요.");
    return cautions;
  }

  if (addon.requires && addon.requires.length > 0) {
    push(`함께 설치: ${addon.requires.join(", ")} — 없으면 이 애드온의 문법이 등록되지 않습니다.`);
  }
  if (addon.category === "legacy") {
    push(`구형 애드온입니다. 인게임 지원 ${addon.inGameVersions} 범위 밖에서는 동작하지 않습니다.`);
  }
  if (addon.selfSupported) {
    push("SkriptTool이 직접 만든 자체 지원 플러그인입니다. 서버에는 jar 를 넣고, 확장 패널에서는 켜서 자동완성을 켭니다.");
  }
  if (addon.supportsLegacyAndLatest) {
    push(`한 버전으로 구버전부터 최신까지 커버합니다 (인게임 ${addon.inGameVersions}). 서버 MC 버전이 바뀌어도 같은 jar 를 씁니다.`);
  }
  push(`인게임 지원 버전: ${addon.inGameVersions}. 프로젝트 버전과 다르면 확장 패널이 호환 여부를 다시 판정합니다.`);
  return cautions;
}

/** 카드의 펼친 설명 전체를 만듭니다. */
export function buildAddonGuide(addon: AddonPackage, custom?: CustomAddonEntry | null): AddonGuide {
  const summary = summarySentences(addon.description);
  const syntaxGuide = syntaxGuideFor(addon, custom);
  const cautions = addonCautions(addon, custom);
  return {
    summary,
    syntaxGuide,
    cautions,
    hasDetails: syntaxGuide.length > 0 || cautions.length > 0 || summary.length > 1
  };
}

/** 검색어가 설명·주의사항까지 걸리는지 (확장 패널 검색용) */
export function addonGuideMatches(addon: AddonPackage, custom: CustomAddonEntry | null | undefined, needle: string): boolean {
  const query = needle.trim().toLowerCase();
  if (!query) {
    return true;
  }
  const guide = buildAddonGuide(addon, custom);
  const haystack = [
    addon.name,
    addon.description,
    addon.sample ?? "",
    ...(addon.examples ?? []),
    ...guide.summary,
    ...guide.cautions,
    ...guide.syntaxGuide.flatMap((entry) => [entry.label, entry.usage, entry.detail])
  ]
    .join(" \n ")
    .toLowerCase();
  return haystack.includes(query);
}
