import { openYearLineMax } from "./minecraft";
import type { SkriptRelease } from "./types";

/**
 * Skript 릴리스와 그 릴리스가 지원하는 Minecraft 버전.
 *
 * 출처: SkriptLang GitHub Releases / Hangar 버전 목록 (2026-12-05 기준)
 *  - 2.17.2 (2026-12-02) : Paper 1.21.5 ~ 26.3
 *  - 2.17.1 (2026-10-21) : Paper 1.21.5 ~ 26.3  (26.3 build 211+ 로딩 문제 긴급 수정)
 *  - 2.17.0 (2026-10-15) : Paper 1.21.5 ~ 26.3
 *  - 2.16.2 (2026-09-01) : Paper 1.21.4 ~ 26.2
 *  - 2.16.0 (2026-07-15) : Paper 1.21.4 ~ 26.2
 *  - 2.15.4 (2026-07-01) : Paper 1.21.1 ~ 26.1.2
 *  - 2.15.0 (2026-04-15) : Paper 1.21.1 ~ 26.1.1
 *
 * 26.x 라인을 지원하는 릴리스에는 minecraftRange 를 함께 적습니다. 그래야 아직 나오지
 * 않은 26.4·26.5 같은 드롭이나 "26.x" 표기를 골라도 Skript 목록이 비지 않습니다.
 *
 * 최신 릴리스(2.17.2)의 범위는 max 를 openYearLineMax("27.0")로 열어 두었습니다.
 * Skript 는 "새 버전에서도 대개 동작하지만 릴리스 시점에는 시험하지 않았다"는 방침을
 * 쓰고, 26.4(Deep Freeze, 2026-12-08)는 Skript 가 예고한 기술 변경이 들어가는 드롭이라
 * 26.4 까지는 그대로 이어 쓸 수 있게 열어 둡니다. 27 라인이 시작되면 2.18.x 로 옮깁니다.
 */
export const skriptReleases: SkriptRelease[] = [
  {
    version: "2.17.2",
    minecraft: ["26.4", "26.3", "26.2", "26.1", "1.21.8", "1.21.5"],
    minecraftRange: { min: "1.21.5", max: openYearLineMax },
    recommended: true
  },
  {
    version: "2.17.1",
    minecraft: ["26.3", "26.2", "26.1", "1.21.8", "1.21.5"],
    minecraftRange: { min: "1.21.5", max: "26.4" }
  },
  {
    version: "2.17.0",
    minecraft: ["26.3", "26.2", "26.1", "1.21.8", "1.21.5"],
    minecraftRange: { min: "1.21.5", max: "26.4" }
  },
  {
    version: "2.16.2",
    minecraft: ["26.2", "26.1", "1.21.8", "1.21.5", "1.21.4"],
    minecraftRange: { min: "1.21.4", max: "26.3" }
  },
  {
    version: "2.16.0",
    minecraft: ["26.2", "26.1", "1.21.8", "1.21.5", "1.21.4", "1.21.1"],
    minecraftRange: { min: "1.21.1", max: "26.3" }
  },
  {
    version: "2.15.4",
    minecraft: ["26.1", "1.21.8", "1.21.5", "1.21.4", "1.21.1"],
    minecraftRange: { min: "1.21.1", max: "26.2" }
  },
  {
    version: "2.15.0",
    minecraft: ["26.1", "1.21.8", "1.21.5", "1.21.4", "1.21.1"],
    minecraftRange: { min: "1.21.1", max: "26.2" }
  },
  {
    version: "2.13.0",
    minecraft: ["1.21.8", "1.21.5", "1.21.4"]
  },
  {
    version: "2.12.1",
    minecraft: ["1.21.8", "1.21.5", "1.21.4", "1.21.1"]
  },
  {
    version: "2.11.0",
    minecraft: ["1.21.5", "1.21.4", "1.21.1", "1.20.6"]
  },
  {
    version: "2.10.0",
    minecraft: ["1.21.4", "1.21.1", "1.20.6", "1.20.4"]
  },
  {
    version: "2.9.5",
    minecraft: ["1.21.1", "1.20.6", "1.20.4", "1.19.4"]
  },
  {
    version: "2.8.7",
    minecraft: ["1.20.6", "1.20.4", "1.19.4"]
  },
  {
    version: "2.7.3",
    minecraft: ["1.20.4", "1.19.4", "1.18.2"]
  }
];

export const oldestSupportedSkript = "2.7.3";
