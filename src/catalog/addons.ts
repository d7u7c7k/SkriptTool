import { openYearLineMax } from "./minecraft";
import type { AddonPackage } from "./types";

/**
 * 확장(애드온) 카탈로그.
 * compatibility 는 "이 MC/Skript 조합에서 쓸 수 있는가"를 판단하는 데 쓰입니다.
 * 버전은 배열이 아니라 범위(min 포함, max 미포함)로 적습니다. 26.x 라인이 새로 나와도
 * 목록을 다시 채우지 않고 범위만 맞추면 되고, 26.3 같은 새 버전에서도 호환이 그대로 보입니다.
 *
 * 26.x 라인 정책 (2026-12-05 정비)
 *  - 활성(legacy 가 아닌) 애드온은 minecraft.max 를 openYearLineMax("27.0")로 열어
 *    26.1 ~ 26.4 는 물론 아직 나오지 않은 26.n 드롭과 "26.x" 표기까지 호환으로 판정합니다.
 *    그래야 26.4(Deep Freeze, 2026-12-08)나 그다음 드롭이 나온 날 카탈로그를 다시 손대지
 *    않아도 됩니다. 대신 실제로 동작하지 않는 판이 확인되면 그때 하한/상한을 좁힙니다.
 *  - category: "legacy"(TuSKe·Skellet·SkRayFall)는 마지막으로 동작한 판에서 끊어 둡니다.
 *    이 판정이 흐려지면 "구형" 분류의 의미가 없어집니다.
 *
 * inGameVersions 는 확장 패널·새 프로젝트 화면에 그대로 보이는 "인게임 지원 버전"입니다.
 * compatibility 의 범위와 어긋나지 않게 적고(가장 낮은 버전 ~ 가장 높은 버전),
 * 26 라인 전체를 연 애드온은 끝에 "+"를 붙입니다("1.18.2 ~ 26.4+" = 26.4 이후 26.x 포함).
 * 같은 버전 하나로 구버전과 최신 버전을 모두 커버하는 애드온(skript-yaml 등)만
 * supportsLegacyAndLatest 로 표시해 카드에서 따로 구분합니다.
 *
 * 2026-12-05 확인한 26.x 지원 현황:
 *  - SkBee 3.26.0 (2026-09-26): MC 26.1 ~ 26.3, Skript 2.15.0+, 1.21.x 지원은 3.25.x까지
 *  - skript-gui 1.4.0 (2026-07-20): Skript 2.14.3+, 인게임 표기는 1.21/26.1 (API 애드온)
 *  - DiSky 5.0.0-b1 (2026-10-26): Paper MC 1.21.5 ~ 26.3, Skript 2.16.1+
 *  - skript-db 2.0.0 (2026-09-16): MC 1.21 ~ 26.3 표기, "26.x 까지" 대상으로 재작성, Skript 2.14+
 *  - SkQuery 4.4.0 (2026-09-28 커밋 · 11-30 배포): MC 1.21 ~ 26.3+, Skript 2.17.1 로 빌드
 *  - skript-yaml 1.7.2: 한 jar 로 구버전 ~ 최신 MC (compatibility: "all")
 */
export const addonPackages: AddonPackage[] = [
  {
    id: "skripttool-nametag",
    name: "SkriptTool NameTag",
    description:
      "SkriptTool이 직접 만든 자체 지원 플러그인입니다. 플레이어 머리 위 이름표(네임태그)를 문구·접두사·접미사로 꾸미고 숨기거나 되돌립니다.",
    versions: ["1.0.0"],
    inGameVersions: "1.19.4 ~ 26.4+",
    category: "integration",
    selfSupported: true,
    sample: 'set nametag of player to "&6[왕] &f%player\'s name%"',
    examples: [
      'set nametag of player to "&6[왕] &f%player\'s name%"',
      'set nametag prefix of player to "&6[길드] "',
      'set nametag suffix of player to " &7신입"',
      "reset nametag of player",
      "hide nametag of player",
      "show nametag of player",
      "nametag of player"
    ],
    requires: ["Skript"],
    notes: [
      "플레이어 머리 위에 뜨는 글자는 TextDisplay(1.19.4+)와 스코어보드 팀의 이름표 가시성으로 그립니다. 그래서 1.19.4 이상 서버를 권장합니다.",
      "이 문법은 서버의 plugins 폴더에 SkriptTool-NameTag.jar 가 있고 Skript 가 설치되어 있어야 동작합니다. (SkriptTool 확장 패널에서 추가해도 jar 는 따로 넣어야 합니다)",
      "이름표 문구는 접두사 + 문구 + 접미사 순서로 합쳐집니다. 하나만 지우려면 그 자리에 빈 문자열 \"\" 을 넣으세요.",
      "reset nametag of player 는 직접 정한 문구를 모두 지우고 원래 플레이어 이름으로 돌립니다. 숨긴 이름표도 다시 보입니다."
    ],
    compatibility: {
      // 네임태그는 TextDisplay(1.19.4+)와 스코어보드 팀만 써서 1.19.4 이후 전부에서 동작합니다.
      minecraft: { min: "1.19.4", max: openYearLineMax },
      skript: { min: "2.7.3" }
    }
  },
  {
    id: "skbee",
    name: "SkBee",
    description: "NBT, 스코어보드, 탭리스트, 보스바, 조합법 같은 최신 기능을 추가합니다. (3.26.0은 MC 26.1+, Skript 2.15+)",
    versions: ["3.26.0", "3.25.4", "3.9.0"],
    inGameVersions: "1.18.2 ~ 26.4+",
    category: "core",
    sample: "nbt of player / scoreboard / tablist / bossbar",
    notes: [
      "3.26.0 은 Minecraft 26.1 이상 전용입니다. 1.21.x 서버에서는 3.25.x 를 쓰세요.",
      "NBT 를 직접 바꾸는 문법(set nbt of ...)은 되돌리기 어렵습니다. 서버를 백업한 뒤 시험하세요."
    ],
    compatibility: {
      // 3.26.0은 26.1 이상 전용, 1.21.x 서버는 3.25.x를 씁니다. 카탈로그는 최신 버전 기준.
      minecraft: { min: "1.18.2", max: openYearLineMax },
      skript: { min: "2.10.0" }
    }
  },
  {
    id: "skript-gui",
    name: "skript-gui",
    description: "코드로 GUI 인벤토리를 만들고 슬롯을 채우는 문법을 추가합니다. (1.4.0은 Skript 2.14.3+ 필요)",
    versions: ["1.4.0", "1.3.2", "1.2.1"],
    inGameVersions: "1.20.6 ~ 26.4+",
    category: "gui",
    sample: "create a gui / make gui slot ... with stone",
    notes: [
      "GUI 슬롯 번호는 0 부터 시작합니다(왼쪽 위 → 오른쪽). 3줄 GUI 는 27칸입니다.",
      "클릭 처리는 on inventory click: 에서 GUI 이름으로 나눠야 합니다. cancel event 를 넣어 기본 이동을 막는 것이 안전합니다."
    ],
    compatibility: {
      minecraft: { min: "1.20.6", max: openYearLineMax },
      skript: { min: "2.10.2" }
    }
  },
  {
    id: "skript-reflect",
    name: "skript-reflect",
    description: "자바 클래스와 메서드를 Skript에서 직접 호출합니다. 다른 애드온이 없을 때 쓰는 확장용 애드온입니다.",
    versions: ["2.5.1", "2.4.0", "2.3.0"],
    inGameVersions: "1.19.4 ~ 26.4+",
    category: "integration",
    sample: "import org.bukkit.Bukkit / new java class ...",
    notes: [
      "자바 클래스·메서드 이름은 서버 버전마다 달라집니다. 서버를 올린 뒤에는 꼭 다시 시험하세요.",
      "다른 확장이 이미 하는 일을 자바 호출로 다시 만들면 유지보수가 어려워집니다. 전용 애드온을 먼저 찾으세요."
    ],
    compatibility: {
      minecraft: { min: "1.19.4", max: openYearLineMax },
      skript: { min: "2.7.3" }
    }
  },
  {
    id: "skript-yaml",
    name: "skript-yaml",
    description: "YAML 파일을 읽고 쓰는 문법을 추가합니다. 설정 저장에 자주 씁니다.",
    versions: ["1.7.2", "1.7.1", "1.5.0"],
    inGameVersions: "1.8 ~ 26.4+",
    supportsLegacyAndLatest: true,
    category: "data",
    sample: "set yaml value \"path\" of \"cfg\" to 1",
    notes: [
      "YAML 파일 경로는 서버 폴더 기준입니다. 먼저 load yaml 로 불러와야 값을 읽고 쓸 수 있습니다.",
      "파일에 반영하려면 저장 문법을 함께 써야 합니다. 저장하지 않으면 서버를 재시작할 때 값이 사라집니다."
    ],
    compatibility: "all"
  },
  {
    id: "skript-db",
    name: "skript-db",
    description: "데이터베이스 연결과 쿼리 실행 문법을 추가합니다. (2.0.0은 MC 1.21+, Skript 2.14+)",
    versions: ["2.0.0", "1.5.0"],
    inGameVersions: "1.21 ~ 26.4+",
    category: "data",
    sample: "execute query \"SELECT * FROM ...\"",
    notes: [
      "데이터베이스 접속 정보는 애드온 설정에서 먼저 만들어야 합니다.",
      "2.0.0 은 Minecraft 1.21 이상 · Skript 2.14 이상이 필요합니다."
    ],
    compatibility: {
      minecraft: { min: "1.21", max: openYearLineMax },
      skript: { min: "2.14.0" }
    }
  },
  {
    id: "skript-placeholders",
    name: "Skript-Placeholders",
    description: "PlaceholderAPI 자리표시자를 Skript 값으로 쓸 수 있게 합니다.",
    versions: ["1.7.1", "1.7.0", "1.5.2"],
    inGameVersions: "1.19.4 ~ 26.4+",
    category: "integration",
    sample: "placeholder \"player_health\" from player",
    requires: ["PlaceholderAPI"],
    notes: [
      "PlaceholderAPI 플러그인이 함께 설치되어 있어야 합니다. 없으면 문법이 등록되지 않습니다.",
      "문자열 안에서 쓸 때는 %%placeholder_...%% 처럼 두 번 감쌉니다."
    ],
    compatibility: {
      minecraft: { min: "1.19.4", max: openYearLineMax },
      skript: { min: "2.10.2" }
    }
  },
  {
    id: "skript-packet",
    name: "Skript-Packet",
    description: "패킷을 직접 보내는 문법을 추가합니다. ProtocolLib와 Skript 2.10+가 필요합니다.",
    versions: ["3.0.0", "2.2.2", "1.1.0"],
    inGameVersions: "1.20.4 ~ 26.4+",
    category: "integration",
    sample: "send packet ... / packet of player",
    requires: ["ProtocolLib"],
    notes: [
      "ProtocolLib 플러그인이 함께 필요합니다.",
      "패킷은 클라이언트 버전에 민감합니다. 서버와 클라이언트 버전이 다르면 다르게 보일 수 있습니다."
    ],
    compatibility: {
      minecraft: { min: "1.20.4", max: openYearLineMax },
      skript: { min: "2.10.0" }
    }
  },
  {
    id: "skript-advancements",
    name: "Skript-Advancements",
    description: "발전 과제(advancement)를 코드로 만들고 지급합니다.",
    versions: ["1.6.3", "1.6.2", "1.5.9"],
    inGameVersions: "1.20.6 ~ 26.4+",
    category: "integration",
    sample: "advancement \"story/root\" of player",
    notes: [
      "발전 과제 이름은 story/root 처럼 네임스페이스를 포함합니다.",
      "서버에 없는 발전 과제를 지급하면 아무 일도 일어나지 않습니다. datapack 으로 먼저 만들어 두세요."
    ],
    compatibility: {
      minecraft: { min: "1.20.6", max: openYearLineMax },
      skript: { min: "2.10.0" }
    }
  },
  {
    id: "disky",
    name: "DiSky",
    description: "디스코드 봇을 Skript로 만듭니다. 슬래시 명령·버튼·모달 UI까지 다룹니다. (5.0.0-b1은 Skript 2.16.1+, 봇 토큰 필요)",
    versions: ["5.0.0-b1"],
    inGameVersions: "1.21.5 ~ 26.4+",
    category: "integration",
    sample: "send message \"...\" to channel ... of {_bot}",
    notes: [
      "디스코드 봇 토큰이 필요합니다. 토큰은 스크립트에 그대로 적지 말고 별도 설정 파일에 두세요.",
      "5.0.0-b1 은 Paper 1.21.5 이상 · Skript 2.16.1 이상에서 동작합니다."
    ],
    compatibility: {
      minecraft: { min: "1.21.5", max: openYearLineMax },
      skript: { min: "2.16.1" }
    }
  },
  {
    id: "skquery",
    name: "SkQuery",
    description: "고전 GUI·유틸 문법. 4.4.0부터 26.3까지 지원합니다.",
    versions: ["4.4.0", "4.1.1", "4.0.0"],
    inGameVersions: "1.19.4 ~ 26.4+",
    category: "gui",
    sample: "open virtual chest / format slot",
    notes: [
      "고전 방식입니다. 새 프로젝트라면 skript-gui 를 먼저 고려하세요.",
      "4.4.0 은 Skript 2.17.1 로 빌드되어 오래된 Skript 와 함께 쓰면 문법이 등록되지 않을 수 있습니다."
    ],
    compatibility: {
      minecraft: { min: "1.19.4", max: openYearLineMax },
      skript: { min: "2.7.3" }
    }
  },
  {
    id: "skrayfall",
    name: "SkRayFall",
    description: "타이틀, 보스바, 홀로그램 같은 오래된 편의 문법을 모아 둔 애드온입니다.",
    versions: ["1.9.28", "1.9.25"],
    inGameVersions: "1.19.4 ~ 1.21.1",
    category: "legacy",
    sample: "send title \"...\" with subtitle \"...\"",
    notes: [
      "구형 애드온입니다. Minecraft 1.21.2 부터는 호환이 아니라고 판정합니다.",
      "타이틀은 최신 버전에서 Skript 기본 문법(send title)으로도 보낼 수 있습니다. 먼저 기본 문법을 확인하세요."
    ],
    compatibility: {
      minecraft: { min: "1.19.4", max: "1.21.2" },
      skript: { min: "2.8.7", max: "2.12.1" }
    }
  },
  {
    id: "skellett",
    name: "Skellett",
    description: "홀로그램, 커스텀 엔티티 등 추가 기능을 제공하는 오래된 애드온입니다.",
    versions: ["2.0.10", "1.9.6"],
    inGameVersions: "1.19.4 ~ 1.20.4",
    category: "legacy",
    sample: "create a hologram / custom entity",
    notes: [
      "구형 애드온입니다. Minecraft 1.20.5 부터는 호환이 아니라고 판정합니다.",
      "홀로그램은 최신 버전에서 TextDisplay 로 대신 만드는 편이 안전합니다."
    ],
    compatibility: {
      minecraft: { min: "1.19.4", max: "1.20.5" },
      skript: { min: "2.7.3", max: "2.9.0" }
    }
  },
  {
    id: "tuske",
    name: "TuSKe",
    description: "구형 GUI·조합법 문법. 최신 Skript와 함께 쓰기 어렵습니다.",
    versions: ["1.8.2", "1.7.5"],
    inGameVersions: "1.19.4",
    category: "legacy",
    sample: "create a custom inventory ...",
    notes: [
      "구형 애드온입니다. 최신 Skript 와 함께 쓰기 어렵습니다. 새 프로젝트에는 권하지 않습니다.",
      "같은 기능을 skript-gui 로 대신 만드는 편이 좋습니다."
    ],
    compatibility: {
      minecraft: { min: "1.19.4", max: "1.19.5" },
      skript: { min: "2.7.3", max: "2.8.0" }
    }
  }
];

export function findAddonPackage(id: string): AddonPackage | undefined {
  return addonPackages.find((addon) => addon.id === id);
}
