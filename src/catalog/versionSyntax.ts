import { atLeast, compareVersions } from "./versions";
import type { EnvironmentConfig } from "./types";

/**
 * 프로젝트가 고른 MC/Skript 버전보다 "나중에 생긴" 문법을 찾아내는 규칙.
 *
 * 진단기는 이 규칙에 걸린 줄을 노란줄(경고)로 표시하고,
 *  ① 이 문법이 몇 버전부터 생겼는지
 *  ② 지금 프로젝트 버전에서는 왜 안 되는지
 *  ③ 지금 버전에서 어떻게 쓰면 되는지
 * 를 함께 보여 줍니다.
 *
 * 규칙을 늘릴 때 지켜야 할 것
 *  - 정규식은 그 문법에서만 나오는 낱말에 건다. (예: `mace` 대신 `\bmace\b` + 아이템 자리)
 *  - 흔한 단어를 단독으로 걸지 않는다. (오탐이 생기면 노란줄을 통째로 무시하게 됩니다)
 *  - 문자열·주석을 지운 줄에만 적용한다. (`send "mace"` 같은 안내 문구는 문법이 아닙니다)
 */
export type NewerSyntaxRule = {
  id: string;
  /** 사람이 읽는 문법 이름 (진단 목록에 그대로 나옵니다) */
  label: string;
  pattern: RegExp;
  /** 이 문법이 동작하기 시작한 Skript 버전 */
  minSkript?: string;
  /** 이 문법이 동작하기 시작한 Minecraft 버전 */
  minMinecraft?: string;
  /**
   * 문법이 문자열 안에 들어가는 경우 (예: `<#ff0000>` 색상 코드, 소리 이름).
   * true 면 따옴표 안 글자까지 보고 검사합니다.
   */
  inString?: boolean;
  /** 한 줄 요약 (무엇이 문제인지) */
  message: string;
  /** 지금 버전에서는 왜 안 되는지 */
  reason: string;
  /** 지금 버전에서 쓸 수 있는 대안 */
  fix: string;
  /** 바로 따라 쓸 수 있는 예시 */
  example?: string;
};

/** Skript 버전이 올라가며 생긴 문법. (프로젝트 카탈로그의 릴리스 표 기준) */
export const newerSkriptSyntax: NewerSyntaxRule[] = [
  {
    id: "switch-case",
    label: "switch / case",
    pattern: /^switch\b[^:]*:$/i,
    minSkript: "2.10.0",
    message: "`switch` / `case` 분기는 Skript 2.10 이상에서만 동작합니다.",
    reason:
      "이 버전의 Skript는 switch 문법을 모릅니다. 서버에 올리면 그 줄을 '알 수 없는 문장'으로 보고 스크립트 전체 로드가 실패할 수 있습니다.",
    fix: "같은 갈래를 `if` / `else if` 로 바꾸거나, 환경 메뉴에서 Skript를 2.10 이상으로 올리세요.",
    example:
      'if {_mode} is "상점":\n  openShop(player)\nelse if {_mode} is "설정":\n  openSettings(player)'
  },
  {
    id: "display-name-of",
    label: "display name of",
    pattern: /\bdisplay name of\b/i,
    minSkript: "2.7.0",
    message: "`display name of` 는 Skript 2.7 이상에서만 동작합니다.",
    reason: "2.7에서 이름 표현식이 `name of` 에서 `display name of` 로 나뉘었습니다. 그 아래 버전은 이 표현식을 모릅니다.",
    fix: "Skript를 2.7 이상으로 올리거나, 지금 버전에서는 `name of <아이템>` 을 쓰세요.",
    example: 'send "이름: %name of player\'s tool%" to player'
  },
  {
    id: "damage-cause-of-event",
    label: "damage cause of event",
    pattern: /\bdamage cause of (?:the )?event\b/i,
    minSkript: "2.8.0",
    message: "`damage cause of event` 는 Skript 2.8 이상에서만 동작합니다.",
    reason: "2.8에서 데미지 원인 표현식이 이벤트를 대상으로 바뀌었습니다. 그 아래 버전은 이 표기를 해석하지 못합니다.",
    fix: "Skript를 2.8 이상으로 올리거나, 지금 버전에서는 `damage cause` 로 쓰세요.",
    example: "on damage:\n  if damage cause is fall:\n    cancel event"
  },
  {
    id: "hex-color",
    label: "헥스 색상 <#RRGGBB>",
    pattern: /<#[0-9a-fA-F]{6}>/,
    inString: true,
    minSkript: "2.6.0",
    message: "`<#RRGGBB>` 헥스 색상은 Skript 2.6 이상에서만 색으로 바뀝니다.",
    reason: "2.6 미만은 이 표기를 글자 그대로 채팅에 보냅니다. 색이 적용되지 않고 `<#ff0000>` 이 그대로 보입니다.",
    fix: "Skript를 2.6 이상으로 올리거나, 지금 버전에서는 `&c` 같은 기본 색상 코드를 쓰세요.",
    example: 'send "&c빨간 글자" to player'
  },
  {
    id: "mini-message",
    label: "MiniMessage",
    pattern: /\bmini ?message\b|<(?:red|gold|yellow|green|aqua|blue|light_purple|gradient)(?:[:>])/i,
    inString: true,
    minSkript: "2.11.0",
    message: "MiniMessage(`<red>`, `<gradient:...>`) 표기는 Skript 2.11 이상에서만 해석됩니다.",
    reason: "2.11에서 텍스트 컴포넌트·MiniMessage 지원이 들어왔습니다. 그 아래 버전은 태그를 글자 그대로 보냅니다.",
    fix: "Skript를 2.11 이상으로 올리거나, 지금 버전에서는 `&c` 색상 코드와 `&l` 굵게 같은 기본 코드를 쓰세요.",
    example: 'send "&c&l중요&r &7안내" to player'
  }
];

/** Minecraft 버전이 올라가며 생긴 아이템·표기. */
export const newerMinecraftSyntax: NewerSyntaxRule[] = [
  {
    id: "mc-hex-color",
    label: "헥스 색상 (Minecraft 1.16+)",
    pattern: /<#[0-9a-fA-F]{6}>/,
    inString: true,
    minMinecraft: "1.16",
    message: "헥스 색상 `<#RRGGBB>` 는 Minecraft 1.16 이상에서만 색으로 보입니다.",
    reason: "1.16에서 RGB 색상이 생겼습니다. 그 아래 서버는 16색 코드만 이해합니다.",
    fix: "MC를 1.16 이상으로 올리거나, `&c` 같은 기본 색상 코드를 쓰세요.",
    example: 'send "&c빨간 글자" to player'
  },
  {
    id: "mc-netherite",
    label: "네더라이트 장비",
    pattern: /\bnetherite(?:[ _](?:sword|pickaxe|axe|shovel|hoe|helmet|chestplate|leggings|boots|ingot|scrap|block))\b/i,
    minMinecraft: "1.16",
    message: "네더라이트 아이템은 Minecraft 1.16 이상에만 있습니다.",
    reason: "1.16 네더 업데이트에서 추가된 아이템입니다. 그 아래 서버에는 이 아이템 ID가 없어 실행에 실패합니다.",
    fix: "MC를 1.16 이상으로 올리거나, 지금 버전에서는 `diamond` 장비로 바꾸세요.",
    example: "give 1 diamond sword to player"
  },
  {
    id: "mc-mace",
    label: "메이스 (Minecraft 1.21+)",
    pattern: /\b(?:give|take|drop|set)\b[^"]*\bmace\b/i,
    minMinecraft: "1.21",
    message: "`mace`(메이스)는 Minecraft 1.21 이상에만 있습니다.",
    reason: "1.21에서 추가된 무기입니다. 그 아래 서버에는 이 아이템 ID가 없습니다.",
    fix: "MC를 1.21 이상으로 올리거나, 지금 버전에서는 `netherite axe` 같은 무기로 바꾸세요.",
    example: "give 1 netherite axe to player"
  },
  {
    id: "mc-display-entity",
    label: "디스플레이 엔티티",
    pattern: /\b(?:spawn|create)\s+(?:a\s+|an\s+|the\s+)?(?:text|item|block|display)\s+display\b/i,
    minMinecraft: "1.19.4",
    message: "디스플레이 엔티티(글자·아이템 표시)는 Minecraft 1.19.4 이상에서만 동작합니다.",
    reason: "1.19.4에서 추가된 엔티티입니다. 그 아래 서버에서는 소환에 실패합니다.",
    fix: "MC를 1.19.4 이상으로 올리거나, 지금 버전에서는 `armor stand` 로 비슷하게 표시하세요.",
    example: "spawn an armor stand at player's location"
  },
  {
    id: "mc-trial-spawner",
    label: "시련 생성기·불길한 병",
    pattern: /\b(?:trial spawner|ominous bottle|ominous trial spawner)\b/i,
    minMinecraft: "1.21",
    message: "`trial spawner` · `ominous bottle` 은 Minecraft 1.21 이상에만 있습니다.",
    reason: "1.21에서 추가된 블록·아이템입니다. 그 아래 서버에는 ID가 없습니다.",
    fix: "MC를 1.21 이상으로 올리거나, 지금 버전에서는 일반 `spawner` 로 바꾸세요.",
    example: "give 1 spawner to player"
  },
  {
    id: "mc-copper-gear",
    label: "구리 장비·구리 골렘",
    pattern: /\bcopper[ _](?:sword|pickaxe|axe|shovel|hoe|helmet|chestplate|leggings|boots|golem|chest)\b/i,
    minMinecraft: "1.21.9",
    message: "구리 장비·구리 골렘은 Minecraft 1.21.9 이상에만 있습니다.",
    reason: "구리 장비가 추가되기 전 버전에는 이 아이템 ID가 없습니다.",
    fix: "MC를 1.21.9 이상으로 올리거나, 지금 버전에서는 `iron` 장비로 바꾸세요.",
    example: "give 1 iron sword to player"
  }
];

const ALL_NEWER_RULES: NewerSyntaxRule[] = [...newerSkriptSyntax, ...newerMinecraftSyntax];

export function findNewerSyntaxRule(id: string): NewerSyntaxRule | undefined {
  return ALL_NEWER_RULES.find((rule) => rule.id === id);
}

/** 이 규칙이 요구하는 최소 버전 문구. 예: "Skript 2.10 이상 · MC 1.16 이상" */
export function versionRequirementLabel(rule: NewerSyntaxRule): string {
  const parts: string[] = [];
  if (rule.minSkript) {
    parts.push(`Skript ${rule.minSkript} 이상`);
  }
  if (rule.minMinecraft) {
    parts.push(`MC ${rule.minMinecraft} 이상`);
  }
  return parts.join(" · ");
}

/**
 * 지금 프로젝트 버전에서 아직 쓸 수 없는 문법을 한 줄에서 찾습니다.
 * 반환값은 "어떤 버전이 모자란지"까지 담아, 진단 바가 바로 이유를 보여 줄 수 있게 합니다.
 */
export function newerSyntaxHits(
  codeText: string,
  versions: { skriptVersion?: string | null; minecraftVersion?: string | null },
  /** 따옴표 안 글자까지 남긴 줄 (색상 코드·소리 이름처럼 문자열 안 문법을 검사할 때) */
  originalText: string = codeText
): Array<{ rule: NewerSyntaxRule; missing: string[] }> {
  const hits: Array<{ rule: NewerSyntaxRule; missing: string[] }> = [];
  for (const rule of ALL_NEWER_RULES) {
    const missing: string[] = [];
    if (rule.minSkript) {
      if (!versions.skriptVersion) {
        continue;
      }
      if (!atLeast(versions.skriptVersion, rule.minSkript)) {
        missing.push(`Skript ${versions.skriptVersion} → ${rule.minSkript} 이상 필요`);
      }
    }
    if (rule.minMinecraft) {
      if (!versions.minecraftVersion) {
        continue;
      }
      // "26.x" 같은 라인 표기는 가장 낮은 드롭으로 비교합니다. (라인 전체를 고른 경우 보수적으로 판정)
      const minecraft = versions.minecraftVersion.replace(/\.x$/i, ".0");
      if (compareVersions(minecraft, rule.minMinecraft) < 0) {
        missing.push(`MC ${versions.minecraftVersion} → ${rule.minMinecraft} 이상 필요`);
      }
    }
    if (missing.length === 0) {
      continue;
    }
    rule.pattern.lastIndex = 0;
    if (rule.pattern.test(rule.inString ? originalText : codeText)) {
      hits.push({ rule, missing });
    }
  }
  return hits;
}

/** 프로젝트 환경에서 이 규칙을 쓸 수 있는지 (환경 메뉴·애드온 안내에서 재사용) */
export function environmentSupportsRule(
  rule: NewerSyntaxRule,
  environment: Pick<EnvironmentConfig, "skriptVersion" | "minecraftVersion">
): boolean {
  const missing: string[] = [];
  if (rule.minSkript && !atLeast(environment.skriptVersion, rule.minSkript)) {
    missing.push(`Skript ${rule.minSkript} 이상 필요`);
  }
  if (rule.minMinecraft) {
    const minecraft = environment.minecraftVersion.replace(/\.x$/i, ".0");
    if (compareVersions(minecraft, rule.minMinecraft) < 0) {
      missing.push(`MC ${rule.minMinecraft} 이상 필요`);
    }
  }
  return missing.length === 0;
}

/**
 * 환경 메뉴에 보여 줄 "이 조합에서 쓸 수 있는 문법 / 아직 안 되는 문법" 요약.
 * 같은 문법이 Skript·MC 두 규칙으로 잡혀도 한 번만 보여 줍니다.
 */
export function versionSyntaxSummary(
  environment: Pick<EnvironmentConfig, "skriptVersion" | "minecraftVersion">
): { available: string[]; blocked: Array<{ label: string; requirement: string; fix: string }> } {
  const available: string[] = [];
  const blocked = new Map<string, { label: string; requirement: string; fix: string }>();
  for (const rule of ALL_NEWER_RULES) {
    if (environmentSupportsRule(rule, environment)) {
      if (!available.includes(rule.label)) {
        available.push(rule.label);
      }
      continue;
    }
    if (!blocked.has(rule.label)) {
      blocked.set(rule.label, {
        label: rule.label,
        requirement: versionRequirementLabel(rule),
        fix: rule.fix
      });
    }
  }
  return { available, blocked: [...blocked.values()] };
}
