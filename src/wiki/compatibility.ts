import { addonPackages, findAddonPackage } from "../catalog/addons";
import { openYearLineMax } from "../catalog/minecraft";
import { inVersionSpec } from "../catalog/resolve";
import { compareVersions } from "../catalog/versions";
import type { AddonPackage } from "../catalog/types";
import type { WikiCompatibility, WikiEntry, WikiSource, WikiVersionRange } from "./types";

/**
 * 위키 항목의 버전 호환성 판정.
 *
 * 카탈로그(`src/catalog/resolve.ts`)가 애드온 하나에 하는 판정을, 위키 항목 하나에
 * 똑같은 규칙(`inVersionSpec`, `compareVersions`)으로 다시 합니다. 그래야 위키에 적힌
 * "MC 1.20+ 필요"와 확장 패널의 호환 판정이 서로 다른 말을 하지 않습니다.
 *
 * 판정에 쓰는 값은 프로젝트(또는 런처 기본값)에서 옵니다.
 *  - minecraftVersion · skriptVersion : 지금 고른 버전
 *  - addonIds : 프로젝트에 추가한 카탈로그 애드온 id
 *  - addonNames : 사용자가 직접 추가한 커스텀 애드온 이름
 */
export type WikiTarget = {
  minecraftVersion?: string | null;
  skriptVersion?: string | null;
  addonIds?: string[];
  addonNames?: string[];
  /** 화면에 보여 줄 이름 (예: "현재 프로젝트", "런처 기본값") */
  label?: string;
};

export type WikiCompatibilityTone = "ok" | "warn" | "addon" | "muted";

export type WikiCompatibilityStatus = "ok" | "version" | "addon" | "unknown";

export type WikiCompatibilityVerdict = {
  status: WikiCompatibilityStatus;
  tone: WikiCompatibilityTone;
  /** 항목 머리에 붙는 한 줄 (예: `✓ 현재 버전 호환`, `⚠ MC 1.20+ 필요`) */
  label: string;
  /** 지원 버전 범위 배지 (예: `MC 1.19.4+ · Skript 2.10+`, `구형 전용`) */
  versionBadge: string;
  /** 왜 안 되는지 자세한 줄 (펼쳤을 때 보여 줍니다) */
  reasons: string[];
  /** 이 항목에 필요한 애드온의 카탈로그 id (코어 문법이면 undefined) */
  addonId?: string;
  addonName?: string;
};

/** 애드온 이름 → 카탈로그 애드온. 대소문자·앞뒤 공백은 가리지 않습니다. */
export function wikiAddonPackage(entry: WikiEntry): AddonPackage | undefined {
  if (!entry.addon) {
    return undefined;
  }
  const name = entry.addon.trim().toLowerCase();
  return addonPackages.find((addon) => addon.name.toLowerCase() === name) ?? addonPackages.find((addon) => addon.id.toLowerCase() === name);
}

/** 항목에 필요한 애드온의 카탈로그 id. 모르는 이름이면 undefined. */
export function wikiAddonId(entry: WikiEntry): string | undefined {
  return wikiAddonPackage(entry)?.id;
}

/** 코어 문법인지 애드온 문법인지. */
export function wikiSourceOf(entry: WikiEntry): Exclude<WikiSource, "all"> {
  return entry.addon ? "addon" : "core";
}

/**
 * 이 항목이 실제로 판정받는 버전 범위.
 * 항목에 적은 범위가 있으면 그것을, 없으면 그 애드온의 카탈로그 범위를 씁니다.
 * 애드온 항목에 범위를 적을 때는 카탈로그 범위보다 넓어질 수 없습니다(검증에서 확인).
 */
export function effectiveWikiCompatibility(entry: WikiEntry): WikiCompatibility {
  const addon = wikiAddonPackage(entry);
  const fromAddon: WikiCompatibility =
    addon && addon.compatibility !== "all"
      ? {
          minecraft: addon.compatibility.minecraft,
          skript: addon.compatibility.skript
        }
      : {};
  const legacy = entry.compatibility?.legacy ?? addon?.category === "legacy";
  return {
    minecraft: entry.compatibility?.minecraft ?? fromAddon.minecraft,
    skript: entry.compatibility?.skript ?? fromAddon.skript,
    ...(legacy ? { legacy: true } : {})
  };
}

/** `1.19.4+` · `1.19.4 ~ 1.21.2 미만` 처럼 범위를 짧게 적습니다. */
export function wikiRangeText(range?: WikiVersionRange): string {
  if (!range || (!range.min && !range.max)) {
    return "";
  }
  if (range.min && (!range.max || range.max === openYearLineMax)) {
    return `${range.min}+`;
  }
  if (!range.min && range.max) {
    return `~ ${range.max} 미만`;
  }
  return `${range.min} ~ ${range.max} 미만`;
}

/** 항목 머리·펼친 설명에 붙는 지원 버전 배지. */
export function wikiVersionBadge(entry: WikiEntry): string {
  const compatibility = effectiveWikiCompatibility(entry);
  const parts: string[] = [];
  if (compatibility.legacy) {
    parts.push("구형 전용");
  }
  const minecraft = wikiRangeText(compatibility.minecraft);
  if (minecraft) {
    parts.push(`MC ${minecraft}`);
  }
  const skript = wikiRangeText(compatibility.skript);
  if (skript) {
    parts.push(`Skript ${skript}`);
  }
  return parts.join(" · ");
}

/** 이 애드온이 프로젝트에 들어 있는지 (카탈로그 id 또는 커스텀 애드온 이름). */
export function targetHasAddon(target: WikiTarget | null | undefined, entry: WikiEntry): boolean {
  if (!target) {
    return false;
  }
  const addon = wikiAddonPackage(entry);
  if (!addon) {
    return false;
  }
  if ((target.addonIds ?? []).includes(addon.id)) {
    return true;
  }
  const name = addon.name.toLowerCase();
  return (target.addonNames ?? []).some((custom) => custom.trim().toLowerCase() === name);
}

function versionPhrase(label: "MC" | "Skript", range: WikiVersionRange | undefined, current: string): string {
  if (range?.max && compareVersions(current, range.max) >= 0) {
    return `구형(${label} ${range.max} 미만) 권장`;
  }
  return `${label} ${range?.min ?? "?"}+ 필요`;
}

function versionReason(label: "MC" | "Skript", range: WikiVersionRange | undefined, current: string): string {
  if (range?.max && compareVersions(current, range.max) >= 0) {
    return `${label} ${current} 은 이 문법이 쓰던 시기(${range.min ?? "?"} ~ ${range.max} 미만)보다 최신입니다. 지금 버전에서는 다른 표기를 쓰세요.`;
  }
  return `${label} ${current} → ${range?.min ?? "?"} 이상이 필요합니다.`;
}

const UNKNOWN: WikiCompatibilityVerdict = {
  status: "unknown",
  tone: "muted",
  label: "",
  versionBadge: "",
  reasons: []
};

/**
 * 지금 프로젝트(버전·애드온) 기준으로 이 문법을 쓸 수 있는지 판정합니다.
 * target 이 없으면(런처에서 아무 값도 없을 때) 판정하지 않고 범위 배지만 남깁니다.
 */
export function judgeWikiEntry(entry: WikiEntry, target?: WikiTarget | null): WikiCompatibilityVerdict {
  const addon = wikiAddonPackage(entry);
  const versionBadge = wikiVersionBadge(entry);
  const base = { versionBadge, addonId: addon?.id, addonName: addon?.name ?? entry.addon };

  if (!target || (!target.minecraftVersion && !target.skriptVersion)) {
    return { ...UNKNOWN, ...base };
  }

  // 1) 애드온이 필요한데 프로젝트에 없다 → 가장 먼저 알려 줍니다.
  if (addon && !targetHasAddon(target, entry)) {
    return {
      ...base,
      status: "addon",
      tone: "addon",
      label: `🔌 ${addon.name} 필요 (미선택)`,
      reasons: [`이 문법은 ${addon.name} 확장이 프로젝트에 추가되어 있을 때만 동작합니다.`]
    };
  }

  // 2) 버전 범위
  const compatibility = effectiveWikiCompatibility(entry);
  const reasons: string[] = [];
  const phrases: string[] = [];
  if (target.minecraftVersion && compatibility.minecraft && !inVersionSpec(target.minecraftVersion, compatibility.minecraft)) {
    reasons.push(versionReason("MC", compatibility.minecraft, target.minecraftVersion));
    phrases.push(versionPhrase("MC", compatibility.minecraft, target.minecraftVersion));
  }
  if (target.skriptVersion && compatibility.skript && !inVersionSpec(target.skriptVersion, compatibility.skript)) {
    reasons.push(versionReason("Skript", compatibility.skript, target.skriptVersion));
    phrases.push(versionPhrase("Skript", compatibility.skript, target.skriptVersion));
  }
  if (phrases.length > 0) {
    return {
      ...base,
      status: "version",
      tone: "warn",
      label: `⚠ ${phrases.join(" · ")}`,
      reasons
    };
  }

  return {
    ...base,
    status: "ok",
    tone: "ok",
    label: "✓ 현재 버전 호환",
    reasons: []
  };
}

/** 현재 버전에 맞는 문법만 남길 때 쓰는 값. target 이 없으면 필터를 켤 수 없습니다. */
export function canFilterByCompatibility(target?: WikiTarget | null): boolean {
  return Boolean(target && (target.minecraftVersion || target.skriptVersion));
}

/** 화면 위에 보여 줄 "무엇을 기준으로 판정하는지" 한 줄. */
export function wikiTargetLabel(target?: WikiTarget | null): string {
  if (!canFilterByCompatibility(target)) {
    return "";
  }
  const parts: string[] = [];
  if (target?.minecraftVersion) {
    parts.push(`MC ${target.minecraftVersion}`);
  }
  if (target?.skriptVersion) {
    parts.push(`Skript ${target.skriptVersion}`);
  }
  const addonCount = (target?.addonIds ?? []).length + (target?.addonNames ?? []).length;
  parts.push(addonCount > 0 ? `애드온 ${addonCount}개` : "애드온 없음");
  return `${target?.label ? `${target.label} · ` : ""}${parts.join(" · ")}`;
}

export type WikiCompatibilityCounts = {
  ok: number;
  version: number;
  addon: number;
  unknown: number;
};

export function wikiCompatibilityCounts(entries: WikiEntry[], target?: WikiTarget | null): WikiCompatibilityCounts {
  const counts: WikiCompatibilityCounts = { ok: 0, version: 0, addon: 0, unknown: 0 };
  for (const entry of entries) {
    counts[judgeWikiEntry(entry, target).status] += 1;
  }
  return counts;
}
