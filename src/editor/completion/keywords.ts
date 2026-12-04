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

  // ── 반복 ────────────────────────────────────────────────────────────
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
    detail: "표현식 · 반복 중인 엔티티",
    doc: "`loop all entities:` 안에서 지금 차례인 엔티티입니다.",
    where: "body",
    group: "expression",
    order: 906,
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
  }
];

/** 자동완성 후보로 쓰일 때의 정렬 가중치 (스니펫보다는 뒤, 변수보다는 앞). */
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
