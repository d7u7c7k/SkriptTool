import type { WikiEntry } from "../types";

/** 조건 — if와 함께 "경우"를 나누는 판단식. */
export const conditionEntries: WikiEntry[] = [
  {
    id: "condition-op",
    category: "condition",
    title: "%player% is op",
    feeling: "그 사람이 관리자(op)인지 봅니다. 관리자 전용 기능을 열거나 닫을 때 가장 먼저 씁니다.",
    syntax: "%player% is [not] op",
    examples: [
      {
        code: 'if player is op:\n  send "&c관리자 명령을 쓸 수 있습니다" to player',
        description: "관리자일 때만 안내합니다."
      },
      {
        code: 'if player is not op:\n  cancel event\n  send "&c관리자만 쓸 수 있습니다" to player',
        description: "관리자가 아니면 막습니다."
      },
      {
        code: 'command /청소:\n  trigger:\n    if player is op:\n      kill all zombies\n      send "&a좀비를 정리했습니다" to player',
        description: "명령어를 관리자에게만 허용합니다."
      }
    ],
    keywords: ["관리자", "op", "운영자", "권한", "is op"]
  },
  {
    id: "condition-permission",
    category: "condition",
    title: '%player% has permission "<권한>"',
    feeling: "권한 노드(permission)를 가지고 있는지 봅니다. op보다 세밀하게 '이 기능만' 허용할 수 있어요.",
    syntax: '%player% has [permission] "<권한 이름>"',
    examples: [
      {
        code: 'if player has permission "shop.use":\n  open chest inventory with 3 rows named "&6상점" to player',
        description: "상점 권한이 있는 사람에게만 GUI를 엽니다."
      },
      {
        code: 'if player does not have permission "build.admin":\n  cancel event',
        description: "권한이 없으면 막습니다."
      },
      {
        code: 'if player has permission "vip":\n  give 1 diamond to player\n  send "&eVIP 선물입니다" to player',
        description: "VIP에게만 선물을 줍니다."
      }
    ],
    keywords: ["권한", "permission", "펄미션", "허용", "vip"]
  },
  {
    id: "condition-compare",
    category: "condition",
    title: "%숫자% is greater than <숫자>",
    feeling: "두 값을 비교합니다. `greater than`(초과) · `less than`(미만) · `greater than or equal to`(이상) · `is between A and B`(사이)를 씁니다.",
    syntax: "%숫자% is (greater|less) than [(or equal to)] <숫자> / is between <숫자> and <숫자>",
    examples: [
      {
        code: 'if {코인::%player\'s uuid%} is greater than or equal to 100:\n  remove 100 from {코인::%player\'s uuid%}\n  give 1 diamond to player',
        description: "100 이상일 때만 결제합니다."
      },
      {
        code: 'if player\'s health is less than 5:\n  send "&c위험합니다! 도망가세요" to player',
        description: "체력이 5 미만이면 경고합니다."
      },
      {
        code: 'if {레벨} is between 1 and 10:\n  send "&a초보 구간입니다" to player',
        description: "1~10 사이인지 한 번에 봅니다."
      },
      {
        code: 'if number of all players is greater than 10:\n  broadcast "&e사람이 많아요!"',
        description: "값이 아니라 개수도 비교할 수 있습니다."
      }
    ],
    keywords: ["비교", "크다", "작다", "이상", "미만", "between", "greater", "less"]
  },
  {
    id: "condition-is-set",
    category: "condition",
    title: "%값% is set",
    feeling: "변수에 값이 들어 있는지 봅니다. 처음 온 사람의 변수가 비어 있을 때 기본값을 넣는 패턴에 꼭 씁니다.",
    syntax: "%값% is [not] set",
    examples: [
      {
        code: "if {코인::%player's uuid%} is not set:\n  set {코인::%player's uuid%} to 0",
        description: "처음 온 사람에게 0코인을 만들어 줍니다."
      },
      {
        code: "if {스폰} is set:\n  teleport player to {스폰}",
        description: "스폰이 저장돼 있을 때만 이동합니다."
      },
      {
        code: "if {참가자::*} is not set:\n  send \"&7아직 참가자가 없습니다\" to player",
        description: "목록이 비어 있는지도 같은 방법으로 봅니다."
      }
    ],
    keywords: ["값 있음", "비어 있음", "is set", "초기화", "변수 확인"]
  },
  {
    id: "condition-holding",
    category: "condition",
    title: "%player% is holding <아이템>",
    feeling: "손에 그 아이템을 들고 있는지 봅니다. 우클릭 이벤트와 묶어 '다이아를 들고 눌렀을 때'를 만듭니다.",
    syntax: "%player% is [not] holding <아이템>",
    examples: [
      {
        code: 'on rightclick:\n  if player is holding diamond:\n    send "&b다이아를 들고 있네요" to player',
        description: "다이아를 들고 우클릭했을 때만 반응합니다."
      },
      {
        code: 'if player is holding stick:\n  send "&e막대기를 들었습니다" to player',
        description: "막대기를 들었는지 봅니다."
      },
      {
        code: 'if player is not holding diamond:\n  send "&7다이아를 들어 주세요" to player',
        description: "반대 경우를 처리합니다."
      }
    ],
    keywords: ["들고 있음", "손에 든", "holding", "tool", "다이아", "아이템"]
  },
  {
    id: "condition-sneaking",
    category: "condition",
    title: "%player% is sneaking",
    feeling: "웅크리고 있는지 봅니다. '웅크린 채 우클릭하면 설정 열기' 같은 비밀 기능에 씁니다.",
    syntax: "%player% is [not] sneaking",
    examples: [
      {
        code: 'on rightclick with stick:\n  if player is sneaking:\n    send "&e비밀 메뉴를 열었습니다" to player',
        description: "웅크리고 막대기로 우클릭하면 비밀 메뉴를 엽니다."
      },
      {
        code: 'if player is sneaking:\n  apply speed 2 to player for 3 seconds',
        description: "웅크리면 잠깐 빠르게 합니다."
      },
      {
        code: 'if player is not sneaking:\n  send "&7웅크려 주세요" to player',
        description: "웅크리지 않았을 때 안내합니다."
      }
    ],
    keywords: ["웅크리기", "앉기", "sneaking", "shift", "비밀 기능"]
  },
  {
    id: "condition-gamemode",
    category: "condition",
    title: "%player's gamemode% is <게임모드>",
    feeling: "서바이벌·크리에이티브·관전 중 무엇인지 봅니다. 크리에이티브에서만 블록을 못 놓게 하는 식으로 씁니다.",
    syntax: "%player's gamemode% is <survival|creative|adventure|spectator>",
    examples: [
      {
        code: 'if player\'s gamemode is creative:\n  send "&b크리에이티브 모드입니다" to player',
        description: "크리에이티브일 때만 알려 줍니다."
      },
      {
        code: 'on break:\n  if player\'s gamemode is survival:\n    add 1 to {블록수::%player\'s uuid%}',
        description: "서바이벌 플레이어의 채굴량만 셉니다."
      },
      {
        code: 'if player\'s gamemode is not survival:\n  cancel event\n  send "&c서바이벌에서만 가능합니다" to player',
        description: "서바이벌이 아니면 막습니다."
      }
    ],
    keywords: ["게임모드", "gamemode", "크리에이티브", "서바이벌", "관전"]
  },
  {
    id: "condition-health",
    category: "condition",
    title: "%player's health% is less than <숫자>",
    feeling: "체력을 숫자로 비교합니다. 최대 체력은 20(하트 10칸)이라 4 미만이면 아주 위험한 상태예요.",
    syntax: "%entity's health% is (greater|less) than <숫자>",
    examples: [
      {
        code: 'on damage:\n  if victim\'s health is less than 4:\n    send "&c위험! 체력이 얼마 없습니다" to victim',
        description: "맞은 쪽 체력이 4 미만이면 경고합니다."
      },
      {
        code: "if player's health is greater than 18:\n  send \"&a아직 건강합니다\" to player",
        description: "체력이 충분한지 봅니다."
      },
      {
        code: "if player's health is 20:\n  send \"&a가득 찼습니다\" to player",
        description: "정확히 같은 값인지도 볼 수 있습니다."
      }
    ],
    keywords: ["체력", "health", "하트", "위험", "생명력"]
  },
  {
    id: "condition-block-is",
    category: "condition",
    title: "%블록% is <블록>",
    feeling: "그 블록이 무엇인지 봅니다. 캐기·설치 이벤트에서 `event-block`과 함께 쓰면 특정 블록만 골라낼 수 있어요.",
    syntax: "%블록% is <블록 종류>",
    examples: [
      {
        code: 'on break:\n  if event-block is diamond ore:\n    give 1 diamond to player',
        description: "다이아 원석일 때만 다이아를 줍니다."
      },
      {
        code: 'set {_b} to block at location(0, 70, 0)\nif {_b} is chest:\n  send "&e그 자리에 상자가 있습니다" to player',
        description: "좌표의 블록을 읽어 확인합니다."
      },
      {
        code: 'on place:\n  if event-block is chest:\n    send "&7상자를 설치했습니다" to player',
        description: "설치한 블록을 확인합니다."
      }
    ],
    keywords: ["블록", "block", "event-block", "다이아 원석", "상자", "재질"]
  },
  {
    id: "condition-inventory-contains",
    category: "condition",
    title: "%인벤토리% contains <아이템>",
    feeling: "인벤토리에 그 아이템이 있는지 봅니다. 상점 결제 전에 '재료가 있나' 확인하는 데 씁니다.",
    syntax: "%inventory% [does not] contain[s] <아이템>",
    examples: [
      {
        code: "if player's inventory contains diamond:\n  send \"&b다이아가 있습니다\" to player",
        description: "다이아를 가지고 있는지 봅니다."
      },
      {
        code: "if player's inventory contains 3 emerald:\n  remove 3 emerald from player\n  give 1 diamond to player",
        description: "3개 이상 있을 때만 교환합니다."
      },
      {
        code: "if player's inventory does not contain bread:\n  send \"&e빵이 없습니다\" to player",
        description: "없는 경우를 처리합니다."
      }
    ],
    keywords: ["인벤토리", "가지고 있음", "contains", "재료", "아이템 확인"]
  },
  {
    id: "condition-string-contains",
    category: "condition",
    title: "%문자열% contains <문자열>",
    feeling: "글자 안에 어떤 말이 들어 있는지 봅니다. 채팅 금지어·명령어 인자 검사에 씁니다.",
    syntax: "%문자열% [does not] contain[s] <문자열>",
    examples: [
      {
        code: 'on chat:\n  if message contains "금지어":\n    cancel event',
        description: "채팅에 금지어가 들어 있으면 막습니다."
      },
      {
        code: 'if "%{_text}%" contains "상점":\n  send "&6상점을 찾았습니다" to player',
        description: "변수 안의 글자도 검사합니다."
      },
      {
        code: 'command /찾기 <text>:\n  trigger:\n    if arg-1 contains "다이아":\n      send "&b다이아 검색" to player',
        description: "명령어 인자에 특정 단어가 있는지 봅니다."
      }
    ],
    keywords: ["문자열", "포함", "contains", "금지어", "채팅", "검색"]
  },
  {
    id: "condition-alive",
    category: "condition",
    title: "%대상% is alive",
    feeling: "그 대상이 살아 있는지 봅니다. 이미 죽은 몹에게 또 명령하지 않도록 막는 안전장치예요.",
    syntax: "%entity% is [not] alive",
    examples: [
      {
        code: 'on damage:\n  if victim is alive:\n    send "&7아직 살아 있습니다" to player',
        description: "맞고도 살아 있을 때만 반응합니다."
      },
      {
        code: 'loop all zombies:\n  if loop-value is alive:\n    damage loop-value by 1',
        description: "살아 있는 좀비에게만 피해를 줍니다."
      },
      {
        code: 'on death of zombie:\n  if event-entity is not alive:\n    give 1 rotten flesh to attacker',
        description: "확실히 죽었을 때만 보상을 줍니다."
      }
    ],
    keywords: ["살아 있음", "alive", "죽음", "엔티티", "안전장치"]
  }
];
