export type MinecraftVersion = string;
export type SkriptVersion = string;

export type SkriptRelease = {
  version: string;
  /** Minecraft versions this Skript release supports */
  minecraft: MinecraftVersion[];
  /**
   * 표에 적지 않은 Minecraft 버전까지 판정하는 범위입니다. min 포함, max 미포함.
   * 26.x 라인을 지원하는 릴리스에만 적습니다. 아직 나오지 않은 26.n 드롭이나 "26.x"
   * 표기를 이 범위로 판정하므로, 새 드롭마다 릴리스 표를 고칠 필요가 없습니다.
   */
  minecraftRange?: VersionRangeSpec;
  recommended?: boolean;
};

export type AddonCategory = "core" | "gui" | "data" | "integration" | "legacy";

/**
 * 버전 범위. `min` 은 포함, `max` 는 미포함입니다.
 * (예: { min: "1.19.4", max: "26.2" } → 1.19.4 이상 26.2 미만)
 *
 * 예전에는 지원 버전을 배열로 일일이 나열했는데, 26.x처럼 새 버전 라인이 나올 때마다
 * 목록을 고쳐야 해서 26.3을 골라도 애드온이 전부 "미지원"으로 보였습니다.
 *
 * 활성 애드온의 max 는 보통 openYearLineMax("27.0")로 두어 26.x 라인 전체를 엽니다.
 * 구형(legacy) 애드온은 실제로 마지막으로 동작한 판에서 끊어 둡니다.
 */
export type VersionRangeSpec = {
  min?: string;
  max?: string;
};

export type AddonCompatibility =
  | "all"
  | {
      minecraft?: VersionRangeSpec;
      skript?: VersionRangeSpec;
    };

export type AddonPackage = {
  id: string;
  name: string;
  description: string;
  versions: string[];
  compatibility: AddonCompatibility;
  /**
   * 인게임(실제 서버)에서 이 애드온이 동작하는 Minecraft 버전 범위입니다.
   * 표시용 문자열이라 "1.20.4 ~ 26.3"처럼 적고, compatibility 의 범위와 어긋나지 않게 맞춥니다.
   * 끝에 "+"를 붙이면(예: "1.18.2 ~ 26.4+") 그 판 이후의 26.x 드롭까지 지원한다는 뜻이고,
   * 이때 compatibility.minecraft.max 는 openYearLineMax 여야 합니다.
   */
  inGameVersions: string;
  /** 같은 버전 하나로 구버전 MC와 최신 MC를 함께 커버하는 애드온인지 (예: skript-yaml 1.8 ~ 26.4+) */
  supportsLegacyAndLatest?: boolean;
  category: AddonCategory;
  /** 확장 패널에 보여 줄 대표 문법 한 줄 */
  sample?: string;
  /** 이 애드온과 함께 설치해야 하는 플러그인 */
  requires?: string[];
};

/** 프로젝트 환경(.skripttool.json)에 저장되는 값. 애드온은 카탈로그 ID 목록입니다. */
export type EnvironmentConfig = {
  minecraftVersion: MinecraftVersion;
  skriptVersion: SkriptVersion;
  addons: string[];
};

/** 현재 MC/Skript 조합에서의 애드온 상태. 비호환이면 이유를 함께 돌려줍니다. */
export type AddonAvailability = {
  addon: AddonPackage;
  compatible: boolean;
  reasons: string[];
  latestVersion: string;
};
