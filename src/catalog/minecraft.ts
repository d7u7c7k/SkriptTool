import type { MinecraftVersion } from "./types";

/**
 * 최신 버전이 앞에 오도록 정렬합니다.
 *
 * 2026년부터 Mojang은 연도 기반 표기(26.x)를 씁니다.
 * Java Edition은 게임 드롭마다 한 자리씩 올라갑니다. (26.1 = Tiny Takeover, 26.2 = Chaos Cubed,
 * 26.3 = Wilderness Bound · 2026-09-15 출시)
 * 예전 1.21.x 서버도 아직 많이 쓰이므로 함께 둡니다.
 */
export const minecraftVersions: MinecraftVersion[] = [
  "26.3",
  "26.2",
  "26.1",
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

/** 카탈로그에서 가장 최신 Minecraft 버전 (26.x 라인의 현재 최신) */
export const latestMinecraftVersion: MinecraftVersion = minecraftVersions[0];

/** 26.x(연도 표기) 라인인지 — UI에서 "최신 라인" 배지를 붙일 때 씁니다. */
export function isYearBasedVersion(version: MinecraftVersion): boolean {
  return /^2\d\./.test(version);
}
