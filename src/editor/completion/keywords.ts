/**
 * Skript 기본 키워드·표현식 자동완성 카탈로그.
 *
 * 스니펫 카탈로그(`catalog/snippets.ts`)는 "블록 하나를 통째로 넣는" 템플릿이라
 * 이벤트 이름·효과 이름을 낱개로 찾기 어려웠습니다.
 * 여기서는 초보자가 가장 먼저 치는 단어(`on`, `command`, `send`, `player`, `loop` …)를
 * 단어 앞부분만 쳐도 바로 찾을 수 있게 낱개 후보로 모읍니다.
 *
 * - `where: "root"`  : 들여쓰기 0(트리거·명령어 머리)에서 주로 쓰는 것
 * - `where: "body"`  : 블록 안에서 쓰는 효과·조건·표현식
 * - `where: "any"`   : 어디서나 (표현식·값)
 * - `match`          : 목록 필터에 같이 걸리게 할 다른 표기 (한글 이름 등)
 */
export type KeywordWhere = "root" | "body" | "any";

export type KeywordGroup = "event" | "structure" | "condition" | "effect" | "control" | "expression";

export type KeywordSpec = {
  /** 목록에 보이는 글자 */
  label: string;
  /** 에디터에 들어갈 코드 (Monaco 스니펫 문법 사용 가능) */
  insert: string;
  /** 목록 오른쪽 한 줄 설명 */
  detail: string;
  /** 설명 패널 (Markdown) */
  doc: string;
  where: KeywordWhere;
  group: KeywordGroup;
  /** 작을수록 위에 옵니다. */
  order?: number;
  /** 추가로 검색될 단어 */
  match?: string[];
  /** 이 후보를 보여 줄 Skript 버전 범위 (없으면 모든 버전) */
  skript?: KeywordVersionRange;
  /** 이 후보를 보여 줄 Minecraft 버전 범위 (없으면 모든 버전) */
  minecraft?: KeywordVersionRange;
  /**
   * 표기가 버전에 따라 다른 문법. 최신 표기를 배열 앞에 두고,
   * 지금 프로젝트 버전에 맞는 표기 하나만 후보로 나옵니다.
   */
  variants?: KeywordVariant[];
};

/** 키워드 후보의 버전 범위. `min` 포함, `max` 미포함. */
export type KeywordVersionRange = { min?: string; max?: string };

export type KeywordVariant = {
  label: string;
  insert: string;
  detail?: string;
  doc?: string;
  range?: KeywordVersionRange;
  /** 목록·설명에 붙는 짧은 안내 (예: "Skript 2.8+ 표기") */
  note?: string;
};

const doc = (lines: string[]): string => lines.filter(Boolean).join("\n\n");

export const keywordSpecs: KeywordSpec[] = [
  // ── 트리거(이벤트) ──────────────────────────────────────────────────
  {
    label: "on respawn:",
    insert: "on respawn:\n  ${0:# 부활했을 때}",
    detail: "이벤트 · 플레이어가 부활했을 때",
    doc: doc([
      "`on respawn:` 은 플레이어가 죽은 뒤 다시 살아났을 때 실행됩니다.",
      "이벤트 안에서 `player` 는 부활한 플레이어입니다.",
      "```skript\non respawn:\n  send \"다시 일어났습니다\" to player\n```"
    ]),
    where: "root",
    group: "event",
    order: 56,
    match: ["respawn", "부활", "리스폰"]
  },
  {
    label: "on death of player:",
    insert: "on death:\n  if victim is a player:\n    ${0:# 플레이어가 죽었을 때}",
    detail: "이벤트 · 플레이어가 죽었을 때만",
    doc: doc([
      "`on death:` 는 엔티티가 죽을 때마다 실행됩니다. 플레이어만 처리하려면 `if victim is a player:` 로 거릅니다.",
      "`victim` 은 죽은 쪽, `attacker` 는 공격한 쪽입니다."
    ]),
    where: "root",
    group: "event",
    order: 51,
    match: ["death", "사망", "죽음"]
  },
  {
    label: "on walk:",
    insert: "on walk:\n  ${0:# 걸을 때}",
    detail: "이벤트 · 플레이어가 걸을 때",
    doc: "`on walk:` 는 플레이어가 이동할 때마다 실행됩니다. 아주 자주 불리므로 무거운 코드를 넣지 마세요.",
    where: "root",
    group: "event",
    order: 200,
    match: ["walk", "이동", "걷기"]
  },
  {
    label: "on shoot:",
    insert: "on shoot:\n  ${0:# 활을 쐈을 때}",
    detail: "이벤트 · 활을 쐈을 때",
    doc: "`on shoot:` 는 플레이어가 활을 쐈을 때 실행됩니다. `projectile` 은 날아간 화살입니다.",
    where: "root",
    group: "event",
    order: 210,
    match: ["shoot", "활", "발사"]
  },
  {
    label: "on consume:",
    insert: "on consume:\n  ${0:# 음식을 먹었을 때}",
    detail: "이벤트 · 음식을 먹었을 때",
    doc: "`on consume:` 는 플레이어가 음식이나 물약을 먹었을 때 실행됩니다.",
    where: "root",
    group: "event",
    order: 215,
    match: ["consume", "먹기", "음식"]
  },
  {
    label: "on break of block:",
    insert: "on break of ${1:stone}:\n  ${0:# 그 블록을 캤을 때}",
    detail: "이벤트 · 특정 블록을 캤을 때",
    doc: "`on break of <블록>:` 처럼 블록을 지정하면 그 블록을 캤을 때만 실행됩니다.",
    where: "root",
    group: "event",
    order: 81,
    match: ["break", "캐기", "파괴", "부수기"]
  },
  {
    label: "on place of block:",
    insert: "on place of ${1:stone}:\n  ${0:# 그 블록을 설치했을 때}",
    detail: "이벤트 · 특정 블록을 설치했을 때",
    doc: "`on place of <블록>:` 은 그 블록을 설치했을 때 실행됩니다. `event-block` 은 설치한 블록입니다.",
    where: "root",
    group: "event",
    order: 82,
    match: ["place", "설치", "놓기"]
  },

  // ── 구조(트리거 머리·명령어 설정) ──────────────────────────────────
  {
    label: "on pickup:",
    insert: "on pickup:\n  ${0:# 아이템을 주웠을 때}",
    detail: "이벤트 · 아이템을 주웠을 때",
    doc: "`on pickup:` 은 플레이어가 바닥의 아이템을 주울 때 실행됩니다. 주운 아이템은 `event-item`, 준 사람은 `event-player` 로 읽습니다.",
    where: "root",
    group: "event",
    order: 220,
    skript: { min: "2.6.0" },
    match: ["pickup", "줍기", "아이템"]
  },
  {
    label: "on drop:",
    insert: "on drop:\n  ${0:# 아이템을 버렸을 때}",
    detail: "이벤트 · 아이템을 버렸을 때",
    doc: "`on drop:` 은 플레이어가 아이템을 버릴 때 실행됩니다. 버리지 못하게 하려면 `cancel event` 를 씁니다.",
    where: "root",
    group: "event",
    order: 221,
    match: ["drop", "버리기", "아이템"]
  },
  {
    label: "on move:",
    insert: "on move:\n  ${0:# 움직일 때}",
    detail: "이벤트 · 플레이어가 움직일 때",
    doc: "`on move:` 는 플레이어가 움직일 때마다 실행됩니다. 아주 자주 불리므로 무거운 코드를 넣지 말고, `every 5 seconds` 같은 주기 이벤트를 먼저 고려하세요.",
    where: "root",
    group: "event",
    order: 222,
    match: ["move", "움직임", "이동"]
  },
  {
    label: "on flight toggle:",
    insert: "on flight toggle:\n  ${0:# 비행 모드가 바뀔 때}",
    detail: "이벤트 · 비행 모드가 바뀔 때",
    doc: "플레이어가 비행을 켜고 끌 때 실행됩니다. 서버 규칙에 따라 비행을 막으려면 `cancel event` 또는 `set flight mode of player to false` 를 씁니다.",
    where: "root",
    group: "event",
    order: 223,
    skript: { min: "2.6.0" },
    match: ["flight", "비행", "날기"]
  },
  {
    label: "on gamemode change:",
    insert: "on gamemode change:\n  ${0:# 게임모드가 바뀔 때}",
    detail: "이벤트 · 게임모드가 바뀔 때",
    doc: "게임모드가 바뀔 때 실행됩니다. 바뀐 모드는 `event-player's gamemode` 로 읽습니다.",
    where: "root",
    group: "event",
    order: 224,
    match: ["gamemode", "게임모드"]
  },
  {
    label: "on world change:",
    insert: "on world change:\n  ${0:# 월드가 바뀔 때}",
    detail: "이벤트 · 다른 월드로 이동할 때",
    doc: "플레이어가 다른 월드로 이동할 때 실행됩니다. 입장 안내나 이동 제한을 만들 때 씁니다.",
    where: "root",
    group: "event",
    order: 225,
    match: ["world", "월드", "차원"]
  },
  {
    label: "on level change:",
    insert: "on level change:\n  ${0:# 경험치 레벨이 바뀔 때}",
    detail: "이벤트 · 경험치 레벨이 바뀔 때",
    doc: "플레이어의 경험치 레벨이 바뀔 때 실행됩니다. 레벨업 보상에 쓸 수 있습니다.",
    where: "root",
    group: "event",
    order: 226,
    match: ["level", "레벨", "경험치"]
  },
  {
    label: "on projectile hit:",
    insert: "on projectile hit:\n  ${0:# 화살·눈덩이 같은 투사체가 맞혔을 때}",
    detail: "이벤트 · 투사체가 무언가에 맞았을 때",
    doc: "화살·눈덩이·삼지창 같은 투사체가 블록이나 개체에 맞았을 때 실행됩니다. 쏘아 보낸 사람은 `shooter`, 맞은 대상은 `event-entity` 입니다.",
    where: "root",
    group: "event",
    order: 227,
    match: ["projectile", "투사체", "화살"]
  },
  {
    label: "on tame:",
    insert: "on tame:\n  ${0:# 동물을 길들였을 때}",
    detail: "이벤트 · 동물을 길들였을 때",
    doc: "플레이어가 늑대·고양이 같은 동물을 길들였을 때 실행됩니다. `event-entity` 가 길든 동물입니다.",
    where: "root",
    group: "event",
    order: 228,
    match: ["tame", "길들임"]
  },
  {
    label: "on breed:",
    insert: "on breed:\n  ${0:# 동물이 새끼를 낳았을 때}",
    detail: "이벤트 · 동물 번식",
    doc: "두 동물이 번식해 새끼가 생겼을 때 실행됩니다. 번식 보상을 줄 때 씁니다.",
    where: "root",
    group: "event",
    order: 229,
    match: ["breed", "번식"]
  },
  {
    label: "on fish:",
    insert: "on fish:\n  ${0:# 낚시로 무언가를 낚았을 때}",
    detail: "이벤트 · 낚시 성공",
    doc: "플레이어가 낚시로 물고기나 아이템을 낚았을 때 실행됩니다. `event-item` 이 낚인 것입니다.",
    where: "root",
    group: "event",
    order: 230,
    match: ["fish", "낚시"]
  },
  {
    label: "on bed enter:",
    insert: "on bed enter:\n  ${0:# 침대에 누웠을 때}",
    detail: "이벤트 · 침대에 누웠을 때",
    doc: "플레이어가 침대에 누웠을 때 실행됩니다. 수면 규칙이나 밤 넘기기 안내에 씁니다.",
    where: "root",
    group: "event",
    order: 231,
    skript: { min: "2.6.0" },
    match: ["bed", "침대", "수면"]
  },
  {
    label: "on portal:",
    insert: "on portal:\n  ${0:# 포탈을 탔을 때}",
    detail: "이벤트 · 포탈로 이동할 때",
    doc: "플레이어가 네더·엔드 포탈을 탈 때 실행됩니다. 특정 월드로 못 가게 막을 때 `cancel event` 를 씁니다.",
    where: "root",
    group: "event",
    order: 232,
    match: ["portal", "포탈"]
  },
  {
    label: "on command \"/...\":",
    insert: "on command \"/${1:test}\":\n  ${0:# 그 명령어가 실행될 때}",
    detail: "이벤트 · 다른 플러그인 명령어를 감시",
    doc: "`command /이름:` 으로 직접 만드는 명령어와 다릅니다. 이미 있는 명령어(예: `/spawn`)가 실행될 때 끼어들어 검사할 때 씁니다.",
    where: "root",
    group: "event",
    order: 233,
    skript: { min: "2.6.0" },
    match: ["command", "명령어", "감시"]
  },
  {
    label: "on script load:",
    insert: "on script load:\n  ${0:# 스크립트가 로드될 때}",
    detail: "이벤트 · 이 스크립트가 로드될 때",
    doc: "스크립트가 서버에 올라갈 때 한 번 실행됩니다. 기본값을 만들 때 씁니다. 예전 표기 `on load:` 도 같은 뜻입니다.",
    where: "root",
    group: "event",
    order: 234,
    skript: { min: "2.6.0" },
    match: ["load", "로드"]
  },
  {
    label: "every X seconds:",
    insert: "every ${1:5} seconds:\n  ${0:# 주기 실행}",
    detail: "이벤트 · 일정 초마다",
    doc: "정한 초마다 실행됩니다. 주기가 짧을수록 서버 부하가 커지니 꼭 필요한 주기로 정하세요.",
    where: "root",
    group: "event",
    order: 240,
    match: ["every", "주기", "반복", "초"]
  },
  {
    label: "every X minutes:",
    insert: "every ${1:1} minute:\n  ${0:# 주기 실행}",
    detail: "이벤트 · 일정 분마다",
    doc: "정한 분마다 실행됩니다. 저장·정산처럼 자주 할 필요 없는 일에 씁니다.",
    where: "root",
    group: "event",
    order: 241,
    match: ["every", "주기", "분"]
  },
  {
    label: "every tick:",
    insert: "every tick:\n  ${0:# 매 틱 — 꼭 필요할 때만}",
    detail: "이벤트 · 매 틱(초당 20회)",
    doc: "매 틱(1초에 20회) 실행됩니다. 서버에 가장 큰 부하를 주는 트리거라 정말 필요할 때만 쓰세요.",
    where: "root",
    group: "event",
    order: 242,
    match: ["every", "tick", "틱"]
  },
  {
    label: "options:",
    insert: "options:\n  ${1:prefix}: ${2:&6[서버]}",
    detail: "구조 · 파일 맨 위 공통 값",
    doc: "파일 맨 위에서 색상·쿨타임 같은 공통 값을 이름으로 정해 둡니다. 코드에서는 `{@이름}` 으로 씁니다. 한 곳만 고치면 파일 전체에 반영됩니다.",
    where: "root",
    group: "structure",
    order: 60,
    match: ["options", "옵션", "설정"]
  },
  {
    label: "command /name <인자>:",
    insert:
      "command /${1:givecoin} <${2:player}> <${3:amount}>:\n  trigger:\n    send \"&e%{_${3:amount}}%코인을 받았습니다\" to ${2:player}",
    detail: "구조 · 인자를 받는 명령어",
    doc: "`<player>` 처럼 꺾쇠로 감싸면 그 자리에 값을 받습니다. `[값]` 은 있어도 되고 없어도 되는 인자입니다. 받은 값은 `{_이름}` 처럼 지역 변수로 바로 쓸 수 있습니다.",
    where: "root",
    group: "structure",
    order: 61,
    match: ["command", "명령어", "인자", "argument"]
  },
  {
    label: "switch ...:",
    insert:
      "switch ${1:{_mode}}:\n  case ${2:상점}:\n    ${3:# 상점일 때}\n  default:\n    ${0:# 그 밖의 경우}",
    detail: "구조 · 값에 따라 갈래 나누기 (Skript 2.10+)",
    doc: "한 값을 여러 경우와 비교해 갈래를 나눕니다. `if` / `else if` 를 여러 번 쓰는 것보다 읽기 쉬울 때가 많습니다. `default:` 는 어느 경우에도 맞지 않을 때 실행됩니다.",
    where: "body",
    group: "structure",
    order: 209,
    skript: { min: "2.10.0" },
    match: ["switch", "case", "분기", "선택"]
  },
  {
    label: "chance of X%:",
    insert: "chance of ${1:50}%:\n  ${0:# 이 확률일 때만}",
    detail: "구조 · 확률로 실행",
    doc: "적은 확률로 보상을 줄 때 씁니다. `chance of 1%:` 처럼 쓰면 100번에 1번꼴로 실행됩니다.",
    where: "body",
    group: "structure",
    order: 208,
    match: ["chance", "확률"]
  },
  {
    label: "trigger:",
    insert: "${1:trigger}:\n  ${0:# 명령어가 실행할 코드}",
    detail: "구조 · command 안의 실행 부분",
    doc: doc([
      "`command /이름:` 아래에는 `trigger:` 섹션이 필요합니다. 명령어가 실제로 하는 일은 그 아래에 씁니다.",
      "```skript\ncommand /안녕:\n  trigger:\n    send \"안녕\" to player\n```"
    ]),
    where: "any",
    group: "structure",
    order: 62,
    match: ["trigger", "트리거"]
  },
  {
    label: "permission:",
    insert: "${1:permission}:\n  ${0:my.permission}",
    detail: "구조 · 명령어 권한",
    doc: "command 블록에서 이 명령어를 쓸 수 있는 권한 노드를 정합니다. 권한이 없는 플레이어는 실행할 수 없습니다.",
    where: "any",
    group: "structure",
    order: 63,
    match: ["permission", "권한"]
  },
  {
    label: "description:",
    insert: "${1:description}:\n  ${0:명령어 설명}",
    detail: "구조 · 명령어 설명",
    doc: "명령어 목록(`/help`)에 보이는 설명을 정합니다.",
    where: "any",
    group: "structure",
    order: 64,
    match: ["description", "설명"]
  },
  {
    label: "aliases:",
    insert: "${1:aliases}:\n  ${0:/별명}",
    detail: "구조 · 명령어 별명",
    doc: "`aliases:` 에 다른 이름을 적으면 같은 명령어를 그 이름으로도 실행할 수 있습니다.",
    where: "any",
    group: "structure",
    order: 65,
    match: ["aliases", "별명"]
  },
  {
    label: "usage:",
    insert: "${1:usage}:\n  ${0:/명령어 <인자>}",
    detail: "구조 · 명령어 사용법",
    doc: "명령어를 잘못 썼을 때 보여 줄 사용법 문구입니다.",
    where: "any",
    group: "structure",
    order: 66,
    match: ["usage", "사용법"]
  },

  // ── 효과 (손코딩에서 자주 쓰는 것부터) ─────────────────────────────────
  {
    label: "set slot ... of ... to ...",
    insert: "set slot ${1:0} of ${2:player's current inventory} to ${3:stone}",
    detail: "효과 · GUI 슬롯 채우기",
    doc: "연 인벤토리의 지정한 칸에 아이템을 넣습니다. 슬롯 번호는 0부터라서 첫 줄 첫 칸이 0, 두 번째 칸이 1 입니다. 클릭 처리는 `on inventory click:` 에서 `clicked slot` 로 구분합니다.",
    where: "body",
    group: "effect",
    order: 559,
    match: ["slot", "슬롯", "gui", "인벤토리"]
  },
  {
    label: "set block at ... to ...",
    insert: "set block at ${1:location of player} to ${2:stone}",
    detail: "효과 · 블록 설치",
    doc: "지정한 위치의 블록을 바꿉니다. `location(x, y, z, world \"world\")` 로 좌표를 만들거나 `location of player` 를 씁니다.",
    where: "body",
    group: "effect",
    order: 560,
    match: ["set block", "블록", "설치"]
  },
  {
    label: "set name of ... to ...",
    insert: 'set name of ${1:player\'s tool} to "${2:&6전설의 검}"',
    detail: "효과 · 아이템 이름 바꾸기",
    variants: [
      {
        label: "set display name of ... to ...",
        insert: 'set display name of ${1:player\'s tool} to "${2:&6전설의 검}"',
        range: { min: "2.7.0" },
        note: "Skript 2.7+ 표기"
      },
      {
        label: "set name of ... to ...",
        insert: 'set name of ${1:player\'s tool} to "${2:&6전설의 검}"',
        range: { max: "2.7.0" },
        note: "Skript 2.7 미만 표기"
      }
    ],
    doc: "손에 든 아이템이나 상자 속 아이템의 이름을 바꿉니다. 색상 코드는 따옴표 안에 씁니다.",
    where: "body",
    group: "effect",
    order: 561,
    match: ["name", "이름", "아이템"]
  },
  {
    label: "set lore of ... to ...",
    insert: 'set lore of ${1:player\'s tool} to "${2:&7전설에 나오는 검}|${3:&7공격력 +5}"',
    detail: "효과 · 아이템 설명줄",
    doc: "아이템에 마우스를 올렸을 때 보이는 설명줄을 정합니다. 여러 줄은 `|` 로 나눠 씁니다.",
    where: "body",
    group: "effect",
    order: 562,
    match: ["lore", "설명", "아이템"]
  },
  {
    label: "clear {_list::*}",
    insert: "clear {_${1:list}::*}",
    detail: "효과 · 목록·인벤토리 비우기",
    doc: "목록 변수를 통째로 비웁니다. `clear player's inventory` 처럼 쓰면 인벤토리를 비웁니다. 지우기 전에 한 번 확인하는 습관을 들이세요.",
    where: "body",
    group: "effect",
    order: 563,
    match: ["clear", "비우기", "초기화"]
  },
  {
    label: "apply ... to ...",
    insert: "apply ${1:speed} ${2:1} to ${3:player} for ${4:30} seconds",
    detail: "효과 · 포션 효과 주기",
    doc: "대상에게 포션 효과를 줍니다. 강도는 1부터, 시간은 `seconds`·`minutes` 로 적습니다. `infinite` 를 쓰면 시간 제한이 없습니다.",
    where: "body",
    group: "effect",
    order: 564,
    match: ["apply", "potion", "포션", "효과"]
  },
  {
    label: "spawn ... at ...",
    insert: "spawn ${1:zombie} at ${2:location of player}",
    detail: "효과 · 몹 소환",
    doc: "지정한 위치에 몹을 소환합니다. 소환한 몹을 나중에 쓰려면 `set {_mob} to spawn ...` 처럼 변수에 담으세요.",
    where: "body",
    group: "effect",
    order: 565,
    match: ["spawn", "소환", "몹"]
  },
  {
    label: "explode ...",
    insert: "explode ${1:location of player} with force ${2:2}",
    detail: "효과 · 폭발",
    doc: "지정한 위치에서 폭발을 일으킵니다. 블록이 부서지지 않게 하려면 `with force 0` 을 쓰고 데미지만 줍니다.",
    where: "body",
    group: "effect",
    order: 566,
    match: ["explode", "폭발"]
  },
  {
    label: "ignite ...",
    insert: "ignite ${1:player} for ${2:5} seconds",
    detail: "효과 · 불 붙이기",
    doc: "대상에게 불을 붙입니다. `extinguish` 로 끌 수 있습니다.",
    where: "body",
    group: "effect",
    order: 567,
    match: ["ignite", "불", "화염"]
  },
  {
    label: "extinguish ...",
    insert: "extinguish ${1:player}",
    detail: "효과 · 불 끄기",
    doc: "대상의 불을 끕니다. 물·비 효과를 흉내 낼 때 씁니다.",
    where: "body",
    group: "effect",
    order: 568,
    match: ["extinguish", "불끄기"]
  },
  {
    label: "drop ... at ...",
    insert: "drop ${1:1} ${2:diamond} at ${3:location of player}",
    detail: "효과 · 아이템 떨어뜨리기",
    doc: "아이템을 바닥에 떨어뜨립니다. 상자 대신 바닥에 보상이 나오게 할 때 씁니다. `without velocity` 를 붙이면 튀지 않습니다.",
    where: "body",
    group: "effect",
    order: 569,
    match: ["drop", "떨어뜨리기", "아이템"]
  },
  {
    label: "strike lightning ...",
    insert: "strike lightning at ${1:location of player}",
    detail: "효과 · 번개",
    doc: "지정한 위치에 번개를 칩니다. `strike lightning effect at ...` 은 소리·번쩍임만 내고 불은 붙이지 않습니다.",
    where: "body",
    group: "effect",
    order: 570,
    match: ["lightning", "번개"]
  },
  {
    label: "kick ... due to ...",
    insert: 'kick ${1:player} due to "${2:서버 규칙을 위반했습니다}"',
    detail: "효과 · 서버에서 내보내기",
    doc: "플레이어를 서버에서 내보냅니다. 사유는 그 플레이어 화면에 보이는 문구입니다. 밴 목록에 남기지 않습니다.",
    where: "body",
    group: "effect",
    order: 571,
    match: ["kick", "추방", "내보내기"]
  },
  {
    label: "ban ...",
    insert: 'ban ${1:player} due to "${2:서버 규칙을 위반했습니다}"',
    detail: "효과 · 서버 밴",
    doc: "플레이어를 서버 밴 목록에 올립니다. 되돌리려면 콘솔에서 `pardon <이름>` 을 실행해야 하니, 정말 필요할 때만 쓰세요.",
    where: "body",
    group: "effect",
    order: 572,
    match: ["ban", "밴", "차단"]
  },
  {
    label: "send title ...",
    insert:
      'send title "${1:&6안내}" with subtitle "${2:&7잠시 후 시작합니다}" to ${3:player} for ${4:3} seconds',
    detail: "효과 · 화면 가운데 큰 글씨",
    doc: "화면 가운데에 큰 제목과 작은 부제를 띄웁니다. 이벤트 시작·경고에 눈에 띕니다.",
    where: "body",
    group: "effect",
    order: 573,
    match: ["title", "제목", "안내"]
  },
  {
    label: "hide bossbar ...",
    insert: "hide bossbar \"${1:안내}\" from ${2:player}",
    detail: "효과 · 보스바 숨기기",
    doc: "`show bossbar` 로 띄운 보스바를 숨깁니다. 보여 준 문구와 같은 이름을 적어야 합니다.",
    where: "body",
    group: "effect",
    order: 574,
    match: ["bossbar", "보스바"]
  },
  {
    label: "execute player command ...",
    insert: 'execute player command "${1:spawn}"',
    detail: "효과 · 플레이어 권한으로 명령 실행",
    doc: "플레이어가 직접 친 것처럼 명령을 실행합니다. 권한 검사가 플레이어 기준으로 이뤄집니다. 콘솔 권한으로 실행하려면 `execute console command` 를 쓰세요.",
    where: "body",
    group: "effect",
    order: 575,
    match: ["execute", "player", "명령"]
  },

  // ── 조건 ────────────────────────────────────────────────────────────
  {
    label: "else:",
    insert: "else:\n  ${0:# 위 조건이 거짓일 때}",
    detail: "조건 · 위 if 가 거짓일 때",
    doc: "`if` 블록 바로 아래 같은 들여쓰기로 `else:` 를 쓰면, 조건이 거짓일 때 실행할 코드를 붙일 수 있습니다.",
    where: "body",
    group: "condition",
    order: 343,
    match: ["else", "아니면", "그외"]
  },
  {
    label: "else if ...:",
    insert: "else if ${1:player is op}:\n  ${0:# 다른 조건}",
    detail: "조건 · 앞 조건이 거짓일 때 다른 조건 검사",
    doc: "앞의 `if` 가 거짓일 때 다음 조건을 검사합니다. 여러 갈래를 이어 붙일 때 씁니다.",
    where: "body",
    group: "condition",
    order: 344,
    match: ["else if", "아니면만약"]
  },
  {
    label: "if ... contains ...:",
    insert: "if ${1:message} contains \"${2:단어}\":\n  ${0:# 포함할 때}",
    detail: "조건 · 값에 글자가 들어 있는지",
    doc: "문자열이나 목록에 특정 값이 들어 있는지 검사합니다. 금지어 필터에 자주 씁니다.",
    where: "body",
    group: "condition",
    order: 350,
    match: ["contains", "포함"]
  },
  {
    label: "if player has permission ...:",
    insert: "if player has permission \"${1:my.permission}\":\n  ${0:# 권한이 있을 때}",
    detail: "조건 · 권한 보유 검사",
    doc: "플레이어가 해당 권한을 가지고 있는지 검사합니다. 관리자 전용 기능을 만들 때 씁니다.",
    where: "body",
    group: "condition",
    order: 355,
    match: ["permission", "권한"]
  },

  {
    label: "if ... is set:",
    insert: "if {_${1:value}} is set:\n  ${0:# 값이 있을 때}",
    detail: "조건 · 값이 비어 있지 않은지",
    doc: "변수나 표현식에 값이 들어 있는지 검사합니다. 반대로 비었는지 보려면 `if ... is not set:` 을 씁니다.",
    where: "body",
    group: "condition",
    order: 356,
    match: ["is set", "값", "비어"]
  },
  {
    label: "if ... is not set:",
    insert: "if {_${1:value}} is not set:\n  ${0:# 값이 없을 때}",
    detail: "조건 · 값이 비어 있는지",
    doc: "변수가 아직 만들어지지 않았거나 비었을 때를 검사합니다. 초기값을 넣기 전에 확인할 때 씁니다.",
    where: "body",
    group: "condition",
    order: 357,
    match: ["is not set", "비었", "값"]
  },
  {
    label: "if ... is greater than ...:",
    insert: "if ${1:{_count}} is greater than ${2:10}:\n  ${0:# 더 클 때}",
    detail: "조건 · 숫자 크기 비교",
    doc: "숫자를 비교합니다. `is greater than`(초과), `is less than`(미만), `is at least`(이상), `is at most`(이하)를 골라 쓰세요.",
    where: "body",
    group: "condition",
    order: 358,
    match: ["greater", "less", "크다", "작다", "비교"]
  },
  {
    label: "if ... is between ... and ...:",
    insert: "if ${1:player's health} is between ${2:1} and ${3:5}:\n  ${0:# 그 사이일 때}",
    detail: "조건 · 범위 안인지",
    doc: "값이 두 숫자 사이(양 끝 포함)인지 검사합니다. 체력·좌표 범위를 나눌 때 편합니다.",
    where: "body",
    group: "condition",
    order: 359,
    match: ["between", "사이", "범위"]
  },
  {
    label: "if ... is not ...:",
    insert: 'if ${1:event-block} is not ${2:air}:\n  ${0:# 다를 때}',
    detail: "조건 · 값이 다를 때",
    doc: "두 값이 다를 때만 실행합니다. `unless` 로 같은 뜻을 더 짧게 쓸 수도 있습니다.",
    where: "body",
    group: "condition",
    order: 360,
    match: ["is not", "다르", "아닐"]
  },
  {
    label: "if player is sneaking:",
    insert: "if player is sneaking:\n  ${0:# 웅크리고 있을 때}",
    detail: "조건 · 웅크린 상태",
    doc: "플레이어가 웅크리고(Shift) 있는지 검사합니다. 아이템 우클릭과 웅크림을 구분할 때 자주 씁니다.",
    where: "body",
    group: "condition",
    order: 361,
    match: ["sneak", "웅크", "쉬프트"]
  },
  {
    label: "if player is flying:",
    insert: "if player is flying:\n  ${0:# 날고 있을 때}",
    detail: "조건 · 비행 상태",
    doc: "플레이어가 비행 중인지 검사합니다. 비행을 막거나 안내할 때 씁니다.",
    where: "body",
    group: "condition",
    order: 362,
    match: ["flying", "비행"]
  },
  {
    label: "if player's gamemode is ...:",
    insert: "if gamemode of player is ${1:creative}:\n  ${0:# 그 게임모드일 때}",
    detail: "조건 · 게임모드 검사",
    doc: "게임모드를 이름(`survival`·`creative`·`adventure`·`spectator`)으로 비교합니다. 숫자로 비교하는 표기는 MC 1.13에서 없어졌습니다.",
    where: "body",
    group: "condition",
    order: 363,
    match: ["gamemode", "게임모드"]
  },
  {
    label: "if block at ... is ...:",
    insert: "if block at ${1:location of player} is ${2:water}:\n  ${0:# 그 블록일 때}",
    detail: "조건 · 위치의 블록 검사",
    doc: "특정 좌표의 블록이 무엇인지 검사합니다. 함정·상점 터를 확인할 때 씁니다.",
    where: "body",
    group: "condition",
    order: 364,
    match: ["block", "블록", "위치"]
  },
  {
    label: "if event-block is ...:",
    insert: "if event-block is ${1:chest}:\n  ${0:# 그 블록일 때}",
    detail: "조건 · 이벤트 블록 검사",
    doc: "`on break:` · `on place:` 안에서 방금 캐거나 설치한 블록을 검사합니다.",
    where: "body",
    group: "condition",
    order: 365,
    match: ["event-block", "블록"]
  },

  // ── 반복 ────────────────────────────────────────────────────────────
  {
    label: "wait until ...:",
    insert: "wait until {_${1:ready}} is true",
    detail: "제어 · 조건이 될 때까지 기다리기",
    doc: "조건이 참이 될 때까지 기다립니다. 무한정 기다릴 수 있으니 `wait until ... or {_timeout} is true` 처럼 탈출 조건을 함께 두세요.",
    where: "body",
    group: "control",
    order: 388,
    match: ["wait", "until", "기다리기"]
  },
  {
    label: "loop all players:",
    insert: "loop all players:\n  ${0:# 모든 플레이어}",
    detail: "반복 · 모든 플레이어",
    doc: "서버의 모든 플레이어를 한 명씩 반복합니다. 반복 중인 플레이어는 `loop-player` 입니다.",
    where: "body",
    group: "control",
    order: 380,
    match: ["loop", "반복", "모든플레이어"]
  },
  {
    label: "loop all entities:",
    insert: "loop all entities:\n  ${0:# 모든 엔티티}",
    detail: "반복 · 모든 엔티티",
    doc: "모든 엔티티를 하나씩 반복합니다. 현재 대상은 `loop-entity` 입니다. 대상이 많은 서버에서는 부하가 큽니다.",
    where: "body",
    group: "control",
    order: 381,
    match: ["loop", "반복", "엔티티"]
  },
  {
    label: "loop all blocks:",
    insert: "loop all blocks in ${1:radius 5 around player}:\n  ${0:# 블록 반복}",
    detail: "반복 · 블록들",
    doc: "지정한 범위의 블록을 하나씩 반복합니다. 범위를 좁히지 않으면 매우 무겁습니다.",
    where: "body",
    group: "control",
    order: 382,
    match: ["loop", "반복", "블록"]
  },

  // ── 효과 ────────────────────────────────────────────────────────────
  {
    label: "send ... to ...",
    insert: "send \"${1:&a메시지}\" to ${2:player}",
    detail: "효과 · 메시지 보내기",
    doc: "메시지를 보냅니다. 색상 코드는 문자열 안에 `&a`, `&c` 처럼 씁니다.",
    where: "body",
    group: "effect",
    order: 460,
    match: ["send", "message", "메시지", "보내기"]
  },
  {
    label: "broadcast ...",
    insert: "broadcast \"${1:&e메시지}\"",
    detail: "효과 · 전체 공지",
    doc: "서버의 모든 플레이어에게 한 번에 보냅니다.",
    where: "body",
    group: "effect",
    order: 470,
    match: ["broadcast", "공지", "방송"]
  },
  {
    label: "set ... to ...",
    insert: "set {_${1:값}} to ${2:0}",
    detail: "효과 · 값 저장",
    doc: "변수나 속성에 값을 저장합니다. `{_이름}` 은 이 트리거 안에서만, `{이름}` 은 서버 전체에 남습니다.",
    where: "body",
    group: "effect",
    order: 480,
    match: ["set", "저장", "변수"]
  },
  {
    label: "add ... to ...",
    insert: "add ${1:1} to {_${2:값}}",
    detail: "효과 · 더하기/목록에 추가",
    doc: "숫자에 더하거나 목록 변수에 항목을 추가합니다.",
    where: "body",
    group: "effect",
    order: 481,
    match: ["add", "더하기", "추가"]
  },
  {
    label: "remove ... from ...",
    insert: "remove ${1:1} from {_${2:값}}",
    detail: "효과 · 빼기/목록에서 제거",
    doc: "숫자에서 빼거나 목록 변수에서 항목을 지웁니다.",
    where: "body",
    group: "effect",
    order: 482,
    match: ["remove", "빼기", "제거"]
  },
  {
    label: "delete {_...}",
    insert: "delete {_${1:값}}",
    detail: "효과 · 변수 삭제",
    doc: "변수를 지웁니다. 목록 변수는 통째로 비워집니다.",
    where: "body",
    group: "effect",
    order: 483,
    match: ["delete", "삭제", "지우기"]
  },
  {
    label: "wait ...",
    insert: "wait ${1:1} ${2:second}",
    detail: "효과 · 기다리기",
    doc: "지정한 시간만큼 이 트리거를 멈춥니다. 반복문 안에서 쓰면 반복 전체가 멈춥니다.",
    where: "body",
    group: "effect",
    order: 490,
    match: ["wait", "기다리기", "대기"]
  },
  {
    label: "cancel event",
    insert: "cancel event",
    detail: "효과 · 이벤트 취소",
    doc: "발생한 이벤트를 취소해 원래 게임 동작을 막습니다. 블록이 캐지거나 아이템이 옮겨지는 것을 막을 때 씁니다.",
    where: "body",
    group: "effect",
    order: 500,
    match: ["cancel", "취소"]
  },
  {
    label: "give ... to ...",
    insert: "give ${1:1} ${2:diamond} to ${3:player}",
    detail: "효과 · 아이템 지급",
    doc: "아이템을 지급합니다. 개수와 아이템 이름을 그대로 적고, 마지막에 받을 대상을 씁니다.",
    where: "body",
    group: "effect",
    order: 510,
    match: ["give", "지급", "아이템"]
  },
  {
    label: "take ... from ...",
    insert: "take ${1:1} ${2:diamond} from ${3:player}",
    detail: "효과 · 아이템 회수",
    doc: "아이템을 회수합니다. 상점에서 값을 치르게 할 때 씁니다.",
    where: "body",
    group: "effect",
    order: 511,
    match: ["take", "회수", "아이템"]
  },
  {
    label: "teleport ... to ...",
    insert: "teleport ${1:player} to ${2:location of player}",
    detail: "효과 · 순간이동",
    doc: "대상을 지정한 위치로 옮깁니다. `teleport player to spawn` 처럼 위치나 플레이어를 씁니다.",
    where: "body",
    group: "effect",
    order: 520,
    match: ["teleport", "이동", "순간이동"]
  },
  {
    label: "damage ...",
    insert: "damage ${1:player} by ${2:1}",
    detail: "효과 · 데미지 주기",
    doc: "대상에게 피해를 줍니다. `damage player by 2` 는 하트 두 칸만큼 줄입니다.",
    where: "body",
    group: "effect",
    order: 521,
    match: ["damage", "데미지", "피해"]
  },
  {
    label: "heal ...",
    insert: "heal ${1:player}",
    detail: "효과 · 체력 회복",
    doc: "대상의 체력을 가득 채웁니다. `heal player` 처럼 누구를 회복할지 적습니다.",
    where: "body",
    group: "effect",
    order: 522,
    match: ["heal", "회복", "힐"]
  },
  {
    label: "kill ...",
    insert: "kill ${1:player}",
    detail: "효과 · 즉사",
    doc: "대상을 즉시 죽입니다. `kill player` 처럼 대상만 적으면 됩니다.",
    where: "body",
    group: "effect",
    order: 523,
    match: ["kill", "죽이기"]
  },
  {
    label: "play sound ...",
    insert: "play sound \"${1:entity.player.levelup}\" with volume ${2:1} at ${3:player}",
    detail: "효과 · 소리 재생",
    doc: "플레이어에게 소리를 재생합니다. 상점에서 구매했을 때 효과음을 넣기 좋습니다.",
    where: "body",
    group: "effect",
    order: 530,
    match: ["play sound", "소리", "사운드"]
  },
  {
    label: "show bossbar ...",
    insert: "show bossbar \"${1:안내}\" to ${2:player}",
    detail: "효과 · 보스바 보이기",
    doc: "화면 위쪽 보스바를 보여 줍니다. 숨기려면 `hide bossbar` 를 씁니다.",
    where: "body",
    group: "effect",
    order: 531,
    match: ["bossbar", "보스바"]
  },
  {
    label: "call function ...",
    insert: "${1:giveReward}(player, 1)",
    detail: "효과 · 함수 호출",
    doc: "`function 이름():` 으로 만든 함수를 호출합니다. 자동완성에서 함수 이름과 매개변수가 함께 나옵니다.",
    where: "body",
    group: "effect",
    order: 540,
    match: ["call", "function", "함수"]
  },
  {
    label: "execute console command ...",
    insert: "execute console command \"${1:say 안녕}\"",
    detail: "효과 · 콘솔 명령 실행",
    doc: "서버 콘솔 권한으로 다른 명령을 실행합니다. 명령 앞에 `/` 를 쓰지 않습니다.",
    where: "body",
    group: "effect",
    order: 541,
    match: ["execute", "console", "명령"]
  },
  {
    label: "open chest inventory ...",
    insert: "open chest inventory with ${1:3} rows named \"${2:상점}\" to ${3:player}",
    detail: "효과 · 상자 GUI 열기",
    doc: "상자 모양 인벤토리를 열어 GUI로 씁니다. `Ctrl+I` 도구 팔레트의 상점 빌더를 쓰면 슬롯과 클릭 처리까지 한 번에 만들 수 있습니다.",
    where: "body",
    group: "effect",
    order: 545,
    match: ["open", "gui", "상점", "인벤토리"]
  },
  {
    label: "close inventory of ...",
    insert: "close ${1:player}'s inventory",
    detail: "효과 · GUI 닫기",
    doc: "열려 있는 인벤토리를 닫습니다. GUI에서 나가기 버튼을 만들 때 씁니다.",
    where: "body",
    group: "effect",
    order: 546,
    match: ["close", "닫기", "인벤토리"]
  },
  {
    label: "stop",
    insert: "stop",
    detail: "제어 · 이 트리거 즉시 끝내기",
    doc: "이 지점에서 트리거 실행을 바로 멈춥니다. 조건을 일찍 걸러 낼 때 씁니다.",
    where: "body",
    group: "control",
    order: 550,
    match: ["stop", "멈춤", "중단"]
  },
  {
    label: "return ...",
    insert: "return ${1:값}",
    detail: "제어 · 함수 결과 돌려주기",
    doc: "함수를 끝내고 호출한 쪽에 값을 돌려줍니다.",
    where: "body",
    group: "control",
    order: 551,
    match: ["return", "반환"]
  },

  // ── 표현식(값) ──────────────────────────────────────────────────────
  {
    label: "player",
    insert: "player",
    detail: "표현식 · 이 이벤트의 플레이어",
    doc: "이벤트를 일으킨 플레이어입니다. `on join:` 이면 방금 접속한 사람, `command` 면 명령어를 실행한 사람입니다.",
    where: "any",
    group: "expression",
    order: 900,
    match: ["player", "플레이어"]
  },
  {
    label: "event-player",
    insert: "event-player",
    detail: "표현식 · 이벤트를 일으킨 플레이어",
    doc: "`player` 와 같은 뜻의 명시적 표기입니다. 이벤트 문맥이 분명할 때 읽기 쉽습니다.",
    where: "body",
    group: "expression",
    order: 901,
    match: ["event-player", "이벤트플레이어"]
  },
  {
    label: "attacker",
    insert: "attacker",
    detail: "표현식 · 공격한 쪽",
    doc: "`on damage:` · `on death:` 안에서 데미지를 준 쪽입니다.",
    where: "body",
    group: "expression",
    order: 902,
    match: ["attacker", "공격자"]
  },
  {
    label: "victim",
    insert: "victim",
    detail: "표현식 · 피해를 받은 쪽",
    doc: "`on damage:` · `on death:` 안에서 데미지를 받은 쪽입니다. 플레이어만 골라내려면 `if victim is a player:` 를 씁니다.",
    where: "body",
    group: "expression",
    order: 903,
    match: ["victim", "피해자"]
  },
  {
    label: "loop-player",
    insert: "loop-player",
    detail: "표현식 · 반복 중인 플레이어",
    doc: "`loop all players:` 안에서 지금 차례인 플레이어입니다.",
    where: "body",
    group: "expression",
    order: 904,
    match: ["loop-player", "반복플레이어"]
  },
  {
    label: "loop-value",
    insert: "loop-value",
    detail: "표현식 · 반복 중인 값",
    doc: "`loop 목록:` 안에서 지금 차례인 값입니다.",
    where: "body",
    group: "expression",
    order: 905,
    match: ["loop-value", "반복값"]
  },
  {
    label: "loop-entity",
    insert: "loop-entity",
    detail: "표현식 · 반복 중인 엔티티 (구버전 표기)",
    doc: "`loop all entities:` 안에서 지금 차례인 엔티티입니다. Skript 2.7부터는 `loop-value` 로 쓰는 것이 권장되어, 2.7 이상 프로젝트에는 이 후보가 나오지 않습니다.",
    where: "body",
    group: "expression",
    order: 906,
    skript: { max: "2.7.0" },
    match: ["loop-entity", "반복엔티티"]
  },
  {
    label: "event-block",
    insert: "event-block",
    detail: "표현식 · 이벤트가 일어난 블록",
    doc: "`on break:` · `on place:` 안에서 캤거나 설치한 블록입니다.",
    where: "body",
    group: "expression",
    order: 907,
    match: ["event-block", "이벤트블록"]
  },
  {
    label: "sender",
    insert: "sender",
    detail: "표현식 · 명령어를 실행한 사람",
    doc: "`command` 블록에서 명령어를 실행한 주체입니다. 콘솔에서 실행하면 콘솔이 됩니다.",
    where: "body",
    group: "expression",
    order: 908,
    match: ["sender", "실행자"]
  },
  {
    label: "player's name",
    insert: "player's name",
    detail: "표현식 · 플레이어 이름",
    doc: "플레이어의 닉네임을 문자열로 가져옵니다. 문구 안에서는 `%player's name%` 으로 씁니다.",
    where: "any",
    group: "expression",
    order: 910,
    match: ["name", "이름", "닉네임"]
  },
  {
    label: "player's health",
    insert: "player's health",
    detail: "표현식 · 플레이어 체력",
    doc: "현재 체력(하트 단위)을 숫자로 가져옵니다.",
    where: "any",
    group: "expression",
    order: 911,
    match: ["health", "체력", "피"]
  },
  {
    label: "player's inventory",
    insert: "player's inventory",
    detail: "표현식 · 플레이어 인벤토리",
    doc: "플레이어의 인벤토리입니다. 아이템을 넣거나 비울 때 씁니다. (`Ctrl+I` 는 이제 도구 팔레트를 엽니다.)",
    where: "any",
    group: "expression",
    order: 912,
    match: ["inventory", "인벤토리"]
  },
  {
    label: "player's location",
    insert: "player's location",
    detail: "표현식 · 플레이어 위치",
    doc: "플레이어의 현재 위치입니다. `teleport ... to player's location` 처럼 씁니다.",
    where: "any",
    group: "expression",
    order: 913,
    match: ["location", "위치", "좌표"]
  },
  {
    label: "number of players",
    insert: "number of players",
    detail: "표현식 · 접속자 수",
    doc: "지금 서버에 있는 플레이어 수입니다.",
    where: "any",
    group: "expression",
    order: 914,
    match: ["number", "접속자", "인원"]
  },
  {
    label: "now",
    insert: "now",
    detail: "표현식 · 현재 시각",
    doc: "지금 시각입니다. `difference between now and {_last}` 로 시간 차이를 잽니다.",
    where: "any",
    group: "expression",
    order: 915,
    match: ["now", "시간", "시각"]
  },
  {
    label: "player's uuid",
    insert: "player's uuid",
    detail: "표현식 · 플레이어 고유 ID",
    doc: "닉네임을 바꿔도 변하지 않는 ID 입니다. 플레이어별 값을 저장할 때 `{코인::%player's uuid%}` 처럼 키로 씁니다.",
    where: "any",
    group: "expression",
    order: 916,
    match: ["uuid", "고유", "id"]
  },
  {
    label: "player's world",
    insert: "player's world",
    detail: "표현식 · 플레이어가 있는 월드",
    doc: "플레이어가 있는 월드입니다. `if player's world is \"world_nether\":` 처럼 월드별로 나누어 처리합니다.",
    where: "any",
    group: "expression",
    order: 917,
    match: ["world", "월드", "차원"]
  },
  {
    label: "player's gamemode",
    insert: "player's gamemode",
    detail: "표현식 · 플레이어 게임모드",
    doc: "현재 게임모드입니다. `survival`·`creative`·`adventure`·`spectator` 중 하나로 읽힙니다.",
    where: "any",
    group: "expression",
    order: 918,
    match: ["gamemode", "게임모드"]
  },
  {
    label: "player's food level",
    insert: "player's food level",
    detail: "표현식 · 배고픔 수치",
    doc: "배고픔 수치(0~20)입니다. 20이 가득 참이고 0이면 굶고 있는 상태입니다.",
    where: "any",
    group: "expression",
    order: 919,
    match: ["food", "배고픔", "허기"]
  },
  {
    label: "player's level",
    insert: "player's level",
    detail: "표현식 · 경험치 레벨",
    doc: "경험치 레벨 숫자입니다. 레벨 조건 보상을 줄 때 씁니다.",
    where: "any",
    group: "expression",
    order: 920,
    match: ["level", "레벨", "경험치"]
  },
  {
    label: "player's tool",
    insert: "player's tool",
    detail: "표현식 · 손에 든 아이템",
    doc: "주 손에 든 아이템입니다. 보조손은 `player's off hand tool`, 인벤토리는 `player's inventory` 입니다.",
    where: "any",
    group: "expression",
    order: 921,
    match: ["tool", "손", "아이템"]
  },
  {
    label: "event-item",
    insert: "event-item",
    detail: "표현식 · 이벤트의 아이템",
    doc: "`on pickup:` · `on drop:` · `on inventory click:` 같은 이벤트에서 문제의 아이템입니다.",
    where: "body",
    group: "expression",
    order: 922,
    match: ["event-item", "아이템"]
  },
  {
    label: "event-location",
    insert: "event-location",
    detail: "표현식 · 이벤트가 일어난 위치",
    doc: "이벤트가 발생한 좌표입니다. 블록·개체 이벤트에서 위치를 바로 꺼내 쓸 수 있습니다.",
    where: "body",
    group: "expression",
    order: 923,
    match: ["event-location", "위치"]
  },
  {
    label: "event-entity",
    insert: "event-entity",
    detail: "표현식 · 이벤트의 개체",
    doc: "이벤트의 주인공이 된 개체(몹·동물)입니다. 플레이어가 아닌 대상을 다룰 때 씁니다.",
    where: "body",
    group: "expression",
    order: 924,
    match: ["event-entity", "개체", "엔티티"]
  },
  {
    label: "clicked slot",
    insert: "clicked slot",
    detail: "표현식 · 클릭한 슬롯 번호",
    doc: "`on inventory click:` 안에서 클릭한 슬롯 번호(0부터)입니다. 같은 번호로 GUI 버튼을 구분합니다.",
    where: "body",
    group: "expression",
    order: 925,
    match: ["slot", "슬롯", "클릭"]
  },
  {
    label: "clicked item",
    insert: "clicked item",
    detail: "표현식 · 클릭한 슬롯의 아이템",
    doc: "클릭한 칸에 있던 아이템입니다. `if clicked item is diamond:` 처럼 검사합니다.",
    where: "body",
    group: "expression",
    order: 926,
    match: ["clicked", "클릭", "아이템"]
  },
  {
    label: "cursor item",
    insert: "cursor item",
    detail: "표현식 · 마우스에 들린 아이템",
    doc: "GUI에서 마우스 커서에 들려 있는 아이템입니다. 아이템을 옮기지 못하게 검사할 때 씁니다.",
    where: "body",
    group: "expression",
    order: 927,
    match: ["cursor", "마우스", "커서"]
  },
  {
    label: "block at ...",
    insert: "block at ${1:location of player}",
    detail: "표현식 · 그 위치의 블록",
    doc: "지정한 좌표의 블록입니다. `if block at player's location is lava:` 처럼 검사합니다.",
    where: "any",
    group: "expression",
    order: 928,
    match: ["block", "블록", "위치"]
  },
  {
    label: "target block of player",
    insert: "target block of player",
    detail: "표현식 · 바라보는 블록",
    doc: "플레이어가 크로스헤어로 보고 있는 블록입니다. 최대 5칸 안에서만 잡힙니다.",
    where: "any",
    group: "expression",
    order: 929,
    match: ["target", "바라보", "블록"]
  },
  {
    label: "all players",
    insert: "all players",
    detail: "표현식 · 모든 플레이어",
    doc: "접속 중인 모든 플레이어입니다. `send ... to all players` 처럼 바로 보내거나 `loop all players:` 로 돌립니다.",
    where: "any",
    group: "expression",
    order: 930,
    match: ["all players", "모든플레이어"]
  },
  {
    label: "players in radius ...",
    insert: "players in radius ${1:5} around ${2:player}",
    detail: "표현식 · 주변 플레이어",
    doc: "지정한 반경 안의 플레이어만 꺼냅니다. `loop players in radius 10 around player:` 처럼 범위를 좁혀 부하를 줄일 수 있습니다.",
    where: "any",
    group: "expression",
    order: 931,
    match: ["radius", "반경", "주변"]
  },
  {
    label: "random number between ...",
    insert: "random number between ${1:1} and ${2:10}",
    detail: "표현식 · 범위 안의 무작위 수",
    doc: "두 수 사이의 무작위 정수를 만듭니다. 확률 보상·랜덤 뽑기에 씁니다.",
    where: "any",
    group: "expression",
    order: 932,
    match: ["random", "무작위", "랜덤"]
  },
  {
    label: "size of ...",
    insert: "size of {_${1:list}::*}",
    detail: "표현식 · 개수",
    doc: "목록의 항목 수나 인벤토리의 빈 칸 수 등을 셉니다. `if size of {_list::*} is greater than 0:` 처럼 씁니다.",
    where: "any",
    group: "expression",
    order: 933,
    match: ["size", "개수", "길이"]
  },
  {
    label: "difference between ... and ...",
    insert: "difference between ${1:now} and ${2:{_last}}",
    detail: "표현식 · 두 시각의 차이",
    doc: "두 시각 사이의 시간을 돌려줍니다. `if difference between now and {_last} is less than 5 seconds:` 처럼 쿨타임을 만듭니다.",
    where: "any",
    group: "expression",
    order: 934,
    match: ["difference", "차이", "시간"]
  },
  {
    label: "loop-index",
    insert: "loop-index",
    detail: "표현식 · 반복 중인 순번",
    doc: "반복이 지금 몇 번째인지 알려 줍니다. 목록 반복이면 키 이름, 숫자 반복이면 1·2·3 입니다.",
    where: "body",
    group: "expression",
    order: 935,
    match: ["loop-index", "순번", "인덱스"]
  },
  {
    label: "damage cause of event",
    insert: "damage cause of event",
    detail: "표현식 · 데미지 원인",
    variants: [
      {
        label: "damage cause of event",
        insert: "damage cause of event",
        range: { min: "2.8.0" },
        note: "Skript 2.8+ 표기"
      },
      {
        label: "damage cause",
        insert: "damage cause",
        range: { max: "2.8.0" },
        note: "Skript 2.8 미만 표기"
      }
    ],
    doc: "`on damage:` 안에서 피해 원인(`fall`·`fire`·`entity attack` 등)을 꺼냅니다.",
    where: "body",
    group: "expression",
    order: 936,
    match: ["damage cause", "데미지", "피해"]
  },
  {
    label: "projectile",
    insert: "projectile",
    detail: "표현식 · 날아가는 투사체",
    doc: "`on shoot:` · `on projectile hit:` 안에서 화살·눈덩이 같은 투사체입니다.",
    where: "body",
    group: "expression",
    order: 937,
    match: ["projectile", "투사체"]
  },
  {
    label: "shooter",
    insert: "shooter",
    detail: "표현식 · 투사체를 쏜 쪽",
    doc: "`on shoot:` · `on projectile hit:` 안에서 투사체를 쏘아 보낸 플레이어·개체입니다.",
    where: "body",
    group: "expression",
    order: 938,
    match: ["shooter", "쏜", "발사"]
  }
];

/** 자동완성 후보로 쓰일 때의 정렬 가중치 (스니펫보다는 뒤, 변수보다는 앞). */
/** 지금 프로젝트 버전에 이 후보가 나오는지 */
export function keywordAvailable(
  spec: KeywordSpec,
  versions: { skriptVersion?: string | null; minecraftVersion?: string | null }
): boolean {
  if (spec.skript && !inKeywordRange(versions.skriptVersion, spec.skript)) {
    return false;
  }
  if (spec.minecraft && !inKeywordRange(versions.minecraftVersion, spec.minecraft)) {
    return false;
  }
  return true;
}

function inKeywordRange(version: string | null | undefined, range?: KeywordVersionRange): boolean {
  if (!range) {
    return true;
  }
  // 버전을 모르면(프로젝트가 열리기 전) 최신 표기를 보여 주려고 통과시킵니다.
  if (!version) {
    return true;
  }
  const normalized = version.replace(/\.x$/i, ".0");
  if (range.min && compareKeywordVersions(normalized, range.min) < 0) {
    return false;
  }
  if (range.max && compareKeywordVersions(normalized, range.max) >= 0) {
    return false;
  }
  return true;
}

function compareKeywordVersions(a: string, b: string): number {
  const left = a.split(/[._-]/).map((part) => Number.parseInt(part, 10));
  const right = b.split(/[._-]/).map((part) => Number.parseInt(part, 10));
  for (let index = 0; index < Math.max(left.length, right.length); index += 1) {
    const leftPart = Number.isFinite(left[index]) ? left[index] : 0;
    const rightPart = Number.isFinite(right[index]) ? right[index] : 0;
    if (leftPart !== rightPart) {
      return leftPart - rightPart;
    }
  }
  return 0;
}

/**
 * 지금 버전에 맞는 표기 하나를 고릅니다.
 * `variants` 가 있으면 맞는 표기만 돌려주고, 하나도 없으면 null (이 버전에서는 쓸 수 없음).
 */
export function resolveKeyword(
  spec: KeywordSpec,
  versions: { skriptVersion?: string | null; minecraftVersion?: string | null }
): { label: string; insert: string; detail: string; doc: string; note?: string } | null {
  if (!keywordAvailable(spec, versions)) {
    return null;
  }
  if (!spec.variants || spec.variants.length === 0) {
    return { label: spec.label, insert: spec.insert, detail: spec.detail, doc: spec.doc };
  }
  const variant = spec.variants.find((candidate) => inKeywordRange(versions.skriptVersion, candidate.range));
  if (!variant) {
    return null;
  }
  const note = variant.note ?? otherVariantNote(spec.variants, variant, versions.skriptVersion);
  return {
    label: variant.label,
    insert: variant.insert,
    detail: variant.detail ?? spec.detail,
    doc: [variant.doc ?? spec.doc, note ? `> ${note}` : ""].filter(Boolean).join("\n\n"),
    note
  };
}

/** 다른 버전에서 쓰는 표기를 "Skript 2.8 미만에서는 `…`" 처럼 안내합니다. */
function otherVariantNote(
  variants: KeywordVariant[],
  chosen: KeywordVariant,
  skriptVersion: string | null | undefined
): string | undefined {
  if (!skriptVersion) {
    return chosen.note;
  }
  const other = variants.find((variant) => variant !== chosen && variant.range);
  if (!other) {
    return chosen.note;
  }
  if (other.range?.min) {
    return `Skript ${other.range.min} 이상에서는 \`${other.label}\` 표기를 씁니다.`;
  }
  if (other.range?.max) {
    return `Skript ${other.range.max} 미만(구버전)에서는 \`${other.label}\` 표기를 씁니다.`;
  }
  return chosen.note;
}

export function keywordSortText(spec: KeywordSpec): string {
  const groupBase: Record<KeywordGroup, number> = {
    event: 2600,
    structure: 2620,
    condition: 2640,
    effect: 2660,
    control: 2680,
    expression: 2800
  };
  return `${groupBase[spec.group] + (spec.order ?? 500)}${spec.label.toLowerCase()}`;
}
