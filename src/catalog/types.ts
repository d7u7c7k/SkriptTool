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
  /** SkriptTool이 직접 만들고 지원하는 자체 지원 플러그인인지 (카드에 "자체 지원" 배지) */
  selfSupported?: boolean;
  /** 사용자가 직접 추가한 커스텀 애드온인지 (카드에 "커스텀" 배지) */
  custom?: boolean;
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
  /** 확장 패널에 함께 보여 줄 문법 예시 (자체 지원·커스텀 애드온) */
  examples?: string[];
  /** 이 애드온과 함께 설치해야 하는 플러그인 */
  requires?: string[];
  /**
   * 확장 패널의 "설명 더 보기"에 함께 보여 줄 주의사항.
   * (에드온이 무엇으로 그려지는지, 몇 버전을 권장하는지, 꼭 같이 설치해야 하는 것)
   */
  notes?: string[];
};

/**
 * 사용자가 직접 추가한 애드온 하나.
 * 카탈로그에 없는 개인·서드파티 애드온을 프로젝트에 붙이고, 그 지원 구문을 자동완성에 넣을 때 씁니다.
 * .jar의 plugin.yml 에서 읽거나(manual/jar) 확장 패널에서 손으로 입력합니다.
 */
export type CustomAddonEntry = {
  /** 카탈로그 ID와 겹치지 않는 "custom-..." 형태의 ID */
  id: string;
  name: string;
  version: string;
  description: string;
  /** 지원 구문 목록 (예: "set nametag of %player% to %string%") */
  syntaxes: string[];
  /** 어디서 추가했는지: 손으로 입력(manual) 또는 .jar에서 읽음(jar) */
  source?: "manual" | "jar";
  /** 자동완성·진단에 쓸지 여부. 값이 없으면 켜진 것으로 봅니다. */
  enabled?: boolean;
};

/** 프로젝트 환경(.skripttool.json)에 저장되는 값. 애드온은 카탈로그 ID 목록입니다. */
export type EnvironmentConfig = {
  minecraftVersion: MinecraftVersion;
  skriptVersion: SkriptVersion;
  addons: string[];
  /**
   * 사용자가 직접 추가한 애드온. 예전 .skripttool.json에는 없으므로 비어 있을 수 있습니다.
   * (하위 호환: 없으면 빈 목록으로 읽습니다.)
   */
  customAddons?: CustomAddonEntry[];
};

/** 현재 MC/Skript 조합에서의 애드온 상태. 비호환이면 이유를 함께 돌려줍니다. */
export type AddonAvailability = {
  addon: AddonPackage;
  compatible: boolean;
  reasons: string[];
  latestVersion: string;
  /** 커스텀 애드온이면 원본 항목 (편집·삭제·토글에 씁니다) */
  custom?: CustomAddonEntry;
};
