import {
  addonPackages,
  findAddonPackage,
  getAddonAvailability,
  getCompatibleSkriptReleases,
  getRecommendedSkriptVersion,
  isSupportedMinecraftVersion,
  normalizeCustomAddons,
  type EnvironmentConfig
} from "../catalog";

/**
 * 저장된 환경(프로젝트 설정)을 카탈로그 기준으로 검증합니다.
 * 알 수 없는 버전이나 지금 조합에 없는 애드온은 조용히 걸러냅니다.
 *
 * 목록에 없는 26.n·"26.x"도 프로젝트 설정으로 저장될 수 있으므로
 * 단순 목록 포함 여부가 아니라 isSupportedMinecraftVersion 으로 판단합니다.
 *
 * 커스텀 애드온(customAddons)은 카탈로그에 없어도 사용자가 직접 추가한 값이므로
 * 버전 판정 없이 살리되, 이름이 없는 항목·ID 가 겹치는 항목만 정리합니다.
 * 예전 .skripttool.json 에는 이 키가 없으므로 그때는 빈 목록이 됩니다(하위 호환).
 */
export function normalizeEnvironment(value: unknown): EnvironmentConfig | null {
  if (!value || typeof value !== "object") {
    return null;
  }
  const candidate = value as Partial<EnvironmentConfig>;
  if (typeof candidate.minecraftVersion !== "string" || !isSupportedMinecraftVersion(candidate.minecraftVersion)) {
    return null;
  }
  const minecraftVersion = candidate.minecraftVersion;
  const compatibleSkript = getCompatibleSkriptReleases(minecraftVersion).map((release) => release.version);
  const skriptVersion =
    typeof candidate.skriptVersion === "string" && compatibleSkript.includes(candidate.skriptVersion)
      ? candidate.skriptVersion
      : getRecommendedSkriptVersion(minecraftVersion);

  const customAddons = normalizeCustomAddons(
    candidate.customAddons,
    addonPackages.map((addon) => addon.id)
  );

  const rawAddons = Array.isArray(candidate.addons) ? candidate.addons : [];
  const addons: string[] = [];
  for (const raw of rawAddons) {
    if (typeof raw !== "string" || addons.includes(raw)) {
      continue;
    }
    const addon = findAddonPackage(raw);
    if (!addon) {
      continue;
    }
    if (!getAddonAvailability(addon, minecraftVersion, skriptVersion).compatible) {
      continue;
    }
    addons.push(raw);
  }

  return { minecraftVersion, skriptVersion, addons, customAddons };
}
