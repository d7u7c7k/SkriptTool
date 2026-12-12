import type { MinecraftVersion } from "./types";

/**
 * 최신 버전이 앞에 오도록 정렬합니다.
 *
 * 2026년부터 Mojang은 연도 기반 표기(26.x)를 씁니다.
 * Java Edition은 게임 드롭마다 한 자리씩 올라갑니다.
 * (26.1 = Tiny Takeover, 26.2 = Chaos Cubed, 26.3 = Wilderness Bound · 2026-09-15,
 *  26.4 = Deep Freeze · 2026-12-08 출시)
 * 예전 1.21.x 서버도 아직 많이 쓰이므로 함께 둡니다.
 *
 * "26.x"는 특정 드롭이 아니라 "26 라인 전체"를 고르는 표기입니다. 새 26.n 드롭이
 * 나와도 프로젝트를 다시 만들 필요가 없고, 카탈로그 판정도 라인 단위로 하게 됩니다.
 */
export const minecraftVersions: MinecraftVersion[] = [
  "26.4",
  "26.3",
  "26.2",
  "26.1",
  "26.x",
  "1.21.8",
  "1.21.5",
  "1.21.4",
  "1.21.1",
  "1.20.6",
  "1.20.4",
  "1.19.4",
  "1.18.2"
];

export const defaultMinecraftVersion: MinecraftVersion = "1.21.4";

/** 카탈로그에서 가장 최신 Minecraft 버전 (26.x 라인의 현재 최신 드롭) */
export const latestMinecraftVersion: MinecraftVersion = minecraftVersions[0];

/**
 * 26.x 라인 "전체"를 열어 두는 상한입니다. (27 라인 직전)
 *
 * 애드온·Skript 의 compatibility.max 에 이 값을 쓰면, 아직 나오지 않은 26.n 드롭까지
 * 호환으로 판정합니다. 새 드롭이 나올 때마다 카탈로그를 고치지 않아도 되고,
 * 실제로 동작하지 않는 판이 나오면 그때 하한만 좁히면 됩니다.
 */
export const openYearLineMax = "27.0";

export type MinecraftVersionGroup = {
  label: string;
  versions: MinecraftVersion[];
};

/** 버전 선택 UI에서 라인별로 묶어 보여 줄 때 쓰는 그룹. */
export const minecraftVersionGroups: MinecraftVersionGroup[] = [
  { label: "2026년 라인 (26.x)", versions: minecraftVersions.filter((version) => isYearBasedVersion(version)) },
  { label: "1.21.x 이하", versions: minecraftVersions.filter((version) => !isYearBasedVersion(version)) }
];

/**
 * 26.x(연도 표기) 라인인지 — UI에서 "최신 라인" 배지를 붙일 때 씁니다.
 * "26.x" 같은 와일드카드 표기도 같은 라인으로 봅니다.
 */
export function isYearBasedVersion(version: MinecraftVersion): boolean {
  return /^2\d\.(?:x|\*|\d+)(?:\.\d+)*$/i.test(version.trim());
}

/**
 * 목록에 없더라도 받아들일 수 있는 버전인지.
 *
 * 26.x는 새 드롭이 계속 나오므로 "26.5", "26.10" 같은 목록 밖 버전이나 "26.x" 표기를
 * 그대로 프로젝트 설정에 저장할 수 있어야 합니다. 1.21.x 이하는 확인된 것만 받습니다.
 */
export function isSupportedMinecraftVersion(version: MinecraftVersion): boolean {
  return minecraftVersions.includes(version) || isYearBasedVersion(version);
}

/** 버전 선택 목록에 그대로 보이는 문구. 예: "26.4 (최신)", "26.x (26 라인 전체)" */
export function minecraftVersionOptionLabel(version: MinecraftVersion): string {
  const wildcard = /^(\d+)\.(?:x|\*)$/i.exec(version.trim());
  if (wildcard) {
    return `${wildcard[1]}.x (${wildcard[1]} 라인 전체)`;
  }
  if (version === latestMinecraftVersion) {
    return `${version} (최신)`;
  }
  return version;
}
