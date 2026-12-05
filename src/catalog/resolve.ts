import { addonPackages, findAddonPackage } from "./addons";
import { customAddonAvailability } from "./customAddons";
import { defaultMinecraftVersion, isSupportedMinecraftVersion, openYearLineMax } from "./minecraft";
import { skriptReleases } from "./skript";
import { compareVersions, expandWildcardVersion } from "./versions";
import type {
  AddonAvailability,
  AddonPackage,
  CustomAddonEntry,
  EnvironmentConfig,
  MinecraftVersion,
  SkriptRelease,
  SkriptVersion,
  VersionRangeSpec
} from "./types";

/**
 * 버전이 범위 안에 있는지 확인합니다. min은 포함, max는 미포함입니다.
 * 범위가 비어 있으면 "제한 없음"으로 봅니다.
 *
 * "26.x" 같은 와일드카드는 그 라인 전체를 뜻하므로, 라인의 가장 낮은 버전과 가장 높은
 * 버전이 모두 범위 안에 들어와야 참입니다. (예: { min: "1.19.4", max: "27.0" } 안에는
 * 들어오지만, { min: "26.2" } 나 { max: "26.4" } 에는 들어오지 않습니다.)
 */
export function inVersionSpec(version: string, spec?: VersionRangeSpec): boolean {
  if (!spec) {
    return true;
  }
  const wildcard = expandWildcardVersion(version);
  if (wildcard) {
    return inVersionSpec(wildcard.low, spec) && inVersionSpec(wildcard.high, spec);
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

/**
 * 이 Skript 릴리스가 해당 Minecraft 버전에서 (카탈로그 판정상) 동작하는지.
 * 릴리스 표에 적힌 버전이면 참이고, 표에 없는 26.n·"26.x"는 minecraftRange 로 판정합니다.
 */
export function releaseSupportsMinecraft(release: SkriptRelease, minecraftVersion: MinecraftVersion): boolean {
  if (release.minecraft.includes(minecraftVersion)) {
    return true;
  }
  return release.minecraftRange ? inVersionSpec(minecraftVersion, release.minecraftRange) : false;
}

export function getCompatibleSkriptReleases(minecraftVersion: MinecraftVersion) {
  return skriptReleases.filter((release) => releaseSupportsMinecraft(release, minecraftVersion));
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

/** 인게임 지원 범위 끝의 "+" (예: "26.4+" = 26.4 이후 26.x 포함) 를 뗀 값. */
export function inGameRangeTop(value: string): string {
  return parseInGameRange(value).max.replace(/\+$/, "");
}

/** 인게임 지원 범위가 "26.4+"처럼 이후 26.x 드롭까지 열려 있는지. */
export function inGameRangeIsOpen(value: string): boolean {
  return parseInGameRange(value).max.endsWith("+");
}

/**
 * inGameVersions 표기가 compatibility.minecraft 범위와 어긋나지 않는지 확인합니다.
 * 화면에 보이는 "인게임 지원 버전"과 실제 판정이 다르면 사용자를 헷갈리게 하므로
 * 검증(verify:completion)에서 전체 애드온을 이 함수로 확인합니다.
 */
export function checkInGameVersionLabel(addon: AddonPackage): { ok: boolean; reason: string } {
  if (addon.compatibility === "all") {
    return { ok: true, reason: "" };
  }
  const minecraft = addon.compatibility.minecraft;
  if (!minecraft) {
    return { ok: true, reason: "" };
  }
  const { min, max } = parseInGameRange(addon.inGameVersions);
  if (minecraft.min && min !== minecraft.min) {
    return {
      ok: false,
      reason: `${addon.name}: 인게임 범위 시작 ${min || "없음"} ≠ compatibility.min ${minecraft.min}`
    };
  }
  const top = inGameRangeTop(addon.inGameVersions);
  if (!top) {
    return { ok: false, reason: `${addon.name}: 인게임 범위 끝이 비어 있음` };
  }
  if (inGameRangeIsOpen(addon.inGameVersions)) {
    // "26.4+" 는 26 라인 전체를 연 표기이므로 compatibility.max 가 27 라인 직전이어야 합니다.
    if (minecraft.max !== openYearLineMax) {
      return {
        ok: false,
        reason: `${addon.name}: "+" 표기인데 compatibility.max 가 ${minecraft.max ?? "없음"} (기대: ${openYearLineMax})`
      };
    }
  }
  if (!inVersionSpec(top, minecraft)) {
    return {
      ok: false,
      reason: `${addon.name}: 인게임 범위 끝 ${top} 이 compatibility 범위 밖`
    };
  }
  return { ok: true, reason: "" };
}

export function getRecommendedSkriptVersion(minecraftVersion: MinecraftVersion): SkriptVersion {
  const compatible = getCompatibleSkriptReleases(minecraftVersion);
  return compatible.find((release) => release.recommended)?.version ?? compatible[0]?.version ?? skriptReleases[0].version;
}

/** 카드에 그대로 보이는 인게임 지원 버전 문구 (예: "인게임 MC 1.19.4 ~ 1.21.8"). */
export function inGameVersionLabel(addon: AddonPackage): string {
  const label = `인게임 MC ${addon.inGameVersions}`;
  if (inGameRangeIsOpen(addon.inGameVersions)) {
    const major = inGameRangeTop(addon.inGameVersions).split(".")[0] || "26";
    return `${label} (이후 ${major}.x 포함)`;
  }
  return label;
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
  const top = max.replace(/\+$/, "");
  if (!min || min === top) {
    return "구버전 서버부터 최신 버전 서버까지 같은 버전으로 쓸 수 있습니다.";
  }
  return `같은 버전 하나로 구버전 MC ${min} 서버부터 최신 MC ${top} 서버까지 쓸 수 있습니다.`;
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
  skriptVersion: SkriptVersion,
  customAddons: CustomAddonEntry[] = []
): AddonAvailability[] {
  const catalog = addonPackages.map((addon) => getAddonAvailability(addon, minecraftVersion, skriptVersion));
  // 커스텀 애드온은 사용자가 "내 서버에서 돈다"고 알려 준 값이라 버전 판정 없이 호환으로 둡니다.
  const custom = customAddons.map((entry) => customAddonAvailability(entry));
  return [...catalog, ...custom].sort((left, right) => {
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
  const mc = isSupportedMinecraftVersion(minecraftVersion) ? minecraftVersion : defaultMinecraftVersion;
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
    environment: { ...current, minecraftVersion, skriptVersion, addons: kept },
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

/**
 * 카탈로그·커스텀 애드온을 함께 다루는 조회. 카드·자동완성·진단이 이 함수를 씁니다.
 * (커스텀 애드온은 AddonPackage 모양으로 바꿔 돌려줍니다.)
 */
export function findEnvironmentAddon(
  environment: Pick<EnvironmentConfig, "customAddons"> | null | undefined,
  id: string
): AddonPackage | undefined {
  const catalog = findAddonPackage(id);
  if (catalog) {
    return catalog;
  }
  const custom = (environment?.customAddons ?? []).find((entry) => entry.id === id);
  if (!custom) {
    return undefined;
  }
  return customAddonAvailability(custom).addon;
}
