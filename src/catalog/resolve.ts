import { addonPackages, findAddonPackage } from "./addons";
import { defaultMinecraftVersion, minecraftVersions } from "./minecraft";
import { skriptReleases } from "./skript";
import { compareVersions } from "./versions";
import type {
  AddonAvailability,
  AddonPackage,
  EnvironmentConfig,
  MinecraftVersion,
  SkriptVersion,
  VersionRangeSpec
} from "./types";

export function getCompatibleSkriptReleases(minecraftVersion: MinecraftVersion) {
  return skriptReleases.filter((release) => release.minecraft.includes(minecraftVersion));
}

/**
 * 버전이 범위 안에 있는지 확인합니다. min은 포함, max는 미포함입니다.
 * 범위가 비어 있으면 "제한 없음"으로 봅니다.
 */
export function inVersionSpec(version: string, spec?: VersionRangeSpec): boolean {
  if (!spec) {
    return true;
  }
  if (spec.min && compareVersions(version, spec.min) < 0) {
    return false;
  }
  if (spec.max && compareVersions(version, spec.max) >= 0) {
    return false;
  }
  return true;
}

/** 범위를 사람이 읽는 문구로 바꿉니다. max는 "미만"임을 분명히 적습니다. */
export function versionRangeLabel(spec: VersionRangeSpec): string {
  if (!spec.min && !spec.max) {
    return "제한 없음";
  }
  if (!spec.min) {
    return `${spec.max} 미만`;
  }
  if (!spec.max) {
    return `${spec.min} 이상`;
  }
  return `${spec.min} ~ ${spec.max} 미만`;
}

export function getRecommendedSkriptVersion(minecraftVersion: MinecraftVersion): SkriptVersion {
  const compatible = getCompatibleSkriptReleases(minecraftVersion);
  return compatible.find((release) => release.recommended)?.version ?? compatible[0]?.version ?? skriptReleases[0].version;
}

/** "1.8 ~ 1.21.8" 같은 인게임 지원 범위 문자열을 최소·최대 버전으로 나눕니다. */
export function parseInGameRange(value: string): { min: string; max: string } {
  const parts = value
    .split("~")
    .map((part) => part.trim())
    .filter(Boolean);
  const min = parts[0] ?? "";
  return { min, max: parts[parts.length - 1] ?? min };
}

/** 카드에 그대로 보이는 인게임 지원 버전 문구 (예: "인게임 MC 1.19.4 ~ 1.21.8"). */
export function inGameVersionLabel(addon: AddonPackage): string {
  return `인게임 MC ${addon.inGameVersions}`;
}

/**
 * 구버전·최신 겸용 애드온에 붙는 안내 문구.
 * 겸용이 아니면 빈 문자열이라 그대로 조건부 렌더링에 써도 됩니다.
 */
export function legacyAndLatestHint(addon: AddonPackage): string {
  if (!addon.supportsLegacyAndLatest) {
    return "";
  }
  const { min, max } = parseInGameRange(addon.inGameVersions);
  if (!min || min === max) {
    return "구버전 서버부터 최신 버전 서버까지 같은 버전으로 쓸 수 있습니다.";
  }
  return `같은 버전 하나로 구버전 MC ${min} 서버부터 최신 MC ${max} 서버까지 쓸 수 있습니다.`;
}

function describeVersionRange(spec: VersionRangeSpec | undefined): string {
  return versionRangeLabel(spec ?? {});
}

/** 한 애드온이 이 MC/Skript 조합에서 쓸 수 있는지, 못 쓴다면 왜인지 돌려줍니다. */
export function getAddonAvailability(
  addon: AddonPackage,
  minecraftVersion: MinecraftVersion,
  skriptVersion: SkriptVersion
): AddonAvailability {
  const latestVersion = addon.versions[0] ?? "latest";

  if (addon.compatibility === "all") {
    return { addon, compatible: true, reasons: [], latestVersion };
  }

  const reasons: string[] = [];
  const { minecraft, skript } = addon.compatibility;

  if (!inVersionSpec(minecraftVersion, minecraft)) {
    reasons.push(`Minecraft ${minecraftVersion} 미지원 (지원: ${describeVersionRange(minecraft)})`);
  }
  if (!inVersionSpec(skriptVersion, skript)) {
    reasons.push(`Skript ${skriptVersion} 미지원 (지원: ${describeVersionRange(skript)})`);
  }

  return { addon, compatible: reasons.length === 0, reasons, latestVersion };
}

/** 호환되는 애드온을 먼저, 비호환은 뒤로 정렬해 전부 돌려줍니다. */
export function listAddonAvailability(
  minecraftVersion: MinecraftVersion,
  skriptVersion: SkriptVersion
): AddonAvailability[] {
  return addonPackages
    .map((addon) => getAddonAvailability(addon, minecraftVersion, skriptVersion))
    .sort((left, right) => {
      if (left.compatible !== right.compatible) {
        return left.compatible ? -1 : 1;
      }
      return left.addon.name.localeCompare(right.addon.name);
    });
}

export function getCompatibleAddons(
  minecraftVersion: MinecraftVersion,
  skriptVersion: SkriptVersion
): AddonPackage[] {
  return listAddonAvailability(minecraftVersion, skriptVersion)
    .filter((entry) => entry.compatible)
    .map((entry) => entry.addon);
}

export function createDefaultEnvironment(
  minecraftVersion: MinecraftVersion = defaultMinecraftVersion,
  skriptVersion?: SkriptVersion
): EnvironmentConfig {
  const mc = minecraftVersions.includes(minecraftVersion) ? minecraftVersion : defaultMinecraftVersion;
  const skript =
    skriptVersion && getCompatibleSkriptReleases(mc).some((release) => release.version === skriptVersion)
      ? skriptVersion
      : getRecommendedSkriptVersion(mc);

  // 새 프로젝트는 애드온 없이 시작합니다. 필요한 애드온은 확장 패널에서 골라 추가합니다.
  return { minecraftVersion: mc, skriptVersion: skript, addons: [] };
}

/** 버전이 바뀌었을 때 호환되지 않게 된 애드온을 정리합니다. */
function pruneAddons(
  addons: string[],
  minecraftVersion: MinecraftVersion,
  skriptVersion: SkriptVersion
): { kept: string[]; dropped: AddonPackage[] } {
  const kept: string[] = [];
  const dropped: AddonPackage[] = [];

  for (const id of addons) {
    const addon = findAddonPackage(id);
    if (!addon) {
      continue;
    }
    const availability = getAddonAvailability(addon, minecraftVersion, skriptVersion);
    if (availability.compatible) {
      kept.push(id);
    } else {
      dropped.push(addon);
    }
  }

  return { kept, dropped };
}

export function resolveEnvironmentOnMinecraftChange(
  current: EnvironmentConfig,
  minecraftVersion: MinecraftVersion
): { environment: EnvironmentConfig; dropped: AddonPackage[] } {
  const skriptVersion = getRecommendedSkriptVersion(minecraftVersion);
  const { kept, dropped } = pruneAddons(current.addons, minecraftVersion, skriptVersion);
  return {
    environment: { minecraftVersion, skriptVersion, addons: kept },
    dropped
  };
}

export function resolveEnvironmentOnSkriptChange(
  current: EnvironmentConfig,
  skriptVersion: SkriptVersion
): { environment: EnvironmentConfig; dropped: AddonPackage[] } {
  const { kept, dropped } = pruneAddons(current.addons, current.minecraftVersion, skriptVersion);
  return {
    environment: { ...current, skriptVersion, addons: kept },
    dropped
  };
}

/** 애드온 하나를 추가/제거한 새 환경을 만듭니다. */
export function toggleAddon(
  current: EnvironmentConfig,
  addonId: string
): { environment: EnvironmentConfig; added: boolean; blockedReason?: string } {
  const addon = findAddonPackage(addonId);
  if (!addon) {
    return { environment: current, added: false, blockedReason: "카탈로그에 없는 애드온입니다." };
  }

  if (current.addons.includes(addonId)) {
    return { environment: { ...current, addons: current.addons.filter((id) => id !== addonId) }, added: false };
  }

  const availability = getAddonAvailability(addon, current.minecraftVersion, current.skriptVersion);
  if (!availability.compatible) {
    return { environment: current, added: false, blockedReason: availability.reasons.join(" · ") };
  }

  return { environment: { ...current, addons: [...current.addons, addonId] }, added: true };
}
