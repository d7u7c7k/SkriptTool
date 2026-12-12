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
  },
  {
    id: "condition-flying",
    category: "condition",
    title: "is flying",
    feeling: "지금 날고 있는지 판단해요. 비행 금지 구역이나 엘리트라 이동을 막을 때 씁니다.",
    syntax: "%players% (is|are) flying",
    examples: [
      {
        code: 'on move:\n  if player is flying:\n    send action bar "&c여기서는 날 수 없습니다" to player',
        description: "날고 있으면 액션바로 경고합니다."
      },
      {
        code: "on move:\n  if player is flying:\n    cancel event",
        description: "날아서 움직이는 것을 막습니다."
      },
      {
        code: "if player is not flying:\n  send \"&7땅에 있습니다\" to player",
        description: "`is not`으로 반대 경우를 확인합니다."
      }
    ],
    keywords: ["날기", "비행", "flying", "fly", "이동 제한"]
  },
  {
    id: "condition-on-ground",
    category: "condition",
    title: "is on ground",
    feeling: "발이 땅에 닿아 있는지 판단해요. 점프·낙하 함정이나 대기 상태 확인에 씁니다.",
    syntax: "%entities% (is|are) on [the] ground",
    examples: [
      {
        code: 'on move:\n  if player is on ground:\n    send action bar "&a착지" to player',
        description: "땅에 닿으면 액션바로 알려 줍니다."
      },
      {
        code: "on move:\n  if player is not on ground:\n    apply slow falling 1 to player for 1 second",
        description: "공중에 있으면 천천히 떨어지게 합니다."
      },
      {
        code: "if player is on ground:\n  set {착지::%player's uuid%} to true",
        description: "착지 상태를 변수에 남깁니다."
      }
    ],
    keywords: ["땅", "지면", "on ground", "착지", "점프", "공중"]
  },
  {
    id: "condition-in-liquid",
    category: "condition",
    title: "is in water (물·용암 속)",
    feeling: "물이나 용암, 거품 기둥 속에 있는지 판단해요. 수영장·익사 방지·용암 함정에 씁니다.",
    syntax: "%entities% (is|are) in (water|lava|[a] bubble column|rain)",
    examples: [
      {
        code: 'on move:\n  if player is in water:\n    send action bar "&b물속" to player',
        description: "물속에 들어가면 알려 줍니다."
      },
      {
        code: "on move:\n  if player is in lava:\n    apply fire resistance 1 to player for 5 seconds",
        description: "용암에 빠지면 잠깐 화염 저항을 줍니다."
      },
      {
        code: "on move:\n  if player is in water:\n    set {수영중::%player's uuid%} to true",
        description: "물속 상태를 변수에 저장합니다."
      }
    ],
    keywords: ["물", "물속", "용암", "in water", "수영", "익사"]
  },
  {
    id: "condition-burning",
    category: "condition",
    title: "is burning",
    feeling: "불이 붙어 있는지 판단해요. 불 붙은 동안만 효과를 주거나, 불을 꺼 주는 장치에 씁니다.",
    syntax: "%entities% (is|are) (burning|ignited|on fire)",
    examples: [
      {
        code: 'on damage:\n  if victim is burning:\n    send "&c불에 타고 있습니다!" to victim',
        description: "불 붙은 채로 맞으면 알려 줍니다."
      },
      {
        code: "on move:\n  if player is burning:\n    extinguish player",
        description: "불이 붙으면 바로 꺼 줍니다."
      },
      {
        code: "on move:\n  if player is burning:\n    apply regeneration 1 to player for 2 seconds",
        description: "불 붙은 동안 잠깐 회복을 줍니다."
      }
    ],
    keywords: ["불", "화상", "burning", "on fire", "용암", "불끄기"]
  },
  {
    id: "condition-has-cooldown",
    category: "condition",
    title: "has cooldown",
    feeling: "아이템 쿨타임이 남아 있는지 판단해요. 같은 아이템을 연달아 쓰지 못하게 할 때 씁니다.",
    syntax: "%players% (has|have) [an item] cooldown (on|for) <아이템>",
    examples: [
      {
        code: 'on rightclick with blaze rod:\n  if player has cooldown on blaze rod:\n    cancel event\n    send "&7아직 쿨타임입니다" to player',
        description: "쿨타임이면 사용을 막습니다."
      },
      {
        code: 'on rightclick with blaze rod:\n  set cooldown of blaze rod for player to 5 seconds',
        description: "사용하면 5초 쿨타임을 겁니다."
      },
      {
        code: "if player does not have cooldown on blaze rod:\n  send \"&a지금 쓸 수 있습니다\" to player",
        description: "쿨타임이 없을 때만 안내합니다."
      }
    ],
    keywords: ["쿨타임", "cooldown", "재사용", "대기", "아이템"]
  },
  {
    id: "condition-can-hold",
    category: "condition",
    title: "can hold (자리 있는지)",
    feeling: "인벤토리에 그 아이템이 들어갈 자리가 있는지 판단해요. 보상을 주기 전에 확인하면 아이템이 사라지지 않습니다.",
    syntax: "%inventories% (can hold|ha(s|ve) [enough] space for) <아이템>",
    examples: [
      {
        code: 'if player\'s inventory can hold 1 diamond:\n  give 1 diamond to player',
        description: "자리가 있을 때만 보상을 줍니다."
      },
      {
        code: 'if player\'s inventory cannot hold 1 diamond:\n  send "&c인벤토리를 비워 주세요" to player',
        description: "자리가 없으면 안내만 합니다."
      },
      {
        code: 'on break of diamond ore:\n  if player\'s inventory can hold 1 diamond:\n    give 1 diamond to player',
        description: "캘 때 자리가 있으면 보너스를 줍니다."
      }
    ],
    keywords: ["자리", "공간", "can hold", "인벤토리", "가득", "보상"]
  },
  {
    id: "condition-sleeping",
    category: "condition",
    title: "is sleeping",
    feeling: "지금 침대에서 자고 있는지 판단해요. 잠든 사람에게만 효과를 주거나, 잠을 깨울 때 씁니다.",
    syntax: "%living entities% (is|are) sleeping",
    examples: [
      {
        code: 'on move:\n  if player is sleeping:\n    send action bar "&7자는 중" to player',
        description: "자는 동안 상태를 보여 줍니다."
      },
      {
        code: "every 10 seconds:\n  loop all players:\n    if loop-player is sleeping:\n      apply regeneration 1 to loop-player for 5 seconds",
        description: "자는 사람에게만 회복을 줍니다."
      },
      {
        code: 'command /깨우기:\n  trigger:\n    loop all players:\n      if loop-player is sleeping:\n        send "&e일어날 시간입니다" to loop-player',
        description: "자는 사람에게만 알립니다."
      }
    ],
    keywords: ["잠", "수면", "sleeping", "침대", "자는 중"]
  },
  {
    id: "condition-sprinting",
    category: "condition",
    title: "is sprinting",
    feeling: "달리는 중인지 판단해요. 달릴 때만 스태미나를 줄이거나, 특정 구간에서 달리기를 제한할 때 씁니다.",
    syntax: "%players% (is|are) sprinting",
    examples: [
      {
        code: 'on move:\n  if player is sprinting:\n    send action bar "&e달리는 중" to player',
        description: "달리는 동안 액션바를 띄웁니다."
      },
      {
        code: "on move:\n  if player is sprinting and player is in water:\n    cancel event",
        description: "물속에서 달리기를 막습니다."
      },
      {
        code: "on move:\n  if player is not sprinting:\n    stop",
        description: "달리지 않으면 아래 코드를 건너뜁니다(부하 줄이기)."
      }
    ],
    keywords: ["달리기", "sprinting", "스프린트", "속도", "이동"]
  },
  {
    id: "condition-valid",
    category: "condition",
    title: "is valid",
    feeling: "그 대상이 아직 살아 있는(유효한) 객체인지 판단해요. 이미 사라진 엔티티를 건드려 오류가 나는 것을 막습니다.",
    syntax: "%entities/scripts% (is|are) valid",
    examples: [
      {
        code: "if {_boss} is valid:\n  send \"&c보스가 아직 살아 있습니다\" to all players",
        description: "보스가 살아 있을 때만 안내합니다."
      },
      {
        code: "if {_zombie} is not valid:\n  stop",
        description: "이미 사라진 엔티티면 아래 코드를 실행하지 않습니다."
      },
      {
        code: "on damage:\n  if attacker is valid:\n    send \"&7공격자: %attacker%\" to victim",
        description: "공격자가 살아 있을 때만 이름을 보여 줍니다."
      }
    ],
    keywords: ["유효", "valid", "살아 있음", "오류 방지", "엔티티"]
  },
  {
    id: "condition-world-environment",
    category: "condition",
    title: "world environment is (월드 종류)",
    feeling: "그 월드가 일반·네더·엔더 중 무엇인지 판단해요. 차원에 따라 규칙을 다르게 할 때 씁니다.",
    syntax: "[the] [world] environment of <월드> is <normal|nether|the end>",
    examples: [
      {
        code: 'on world change:\n  if environment of player\'s world is nether:\n    send "&c네더에 들어왔습니다" to player',
        description: "네더로 이동하면 알려 줍니다."
      },
      {
        code: 'on join:\n  if environment of player\'s world is the end:\n    send "&5엔더에서는 침대를 쓰지 마세요" to player',
        description: "엔더에서만 주의 문구를 띄웁니다."
      },
      {
        code: 'if environment of player\'s world is normal:\n  send "&a평화로운 월드입니다" to player',
        description: "일반 월드인지 확인합니다."
      }
    ],
    keywords: ["월드", "차원", "environment", "네더", "엔더", "normal"]
  },
  {
    id: "condition-within-radius",
    category: "condition",
    title: "is within radius (거리 안)",
    feeling: "그 위치가 어떤 지점에서 몇 블록 안에 있는지 판단해요. 구역·폭발 범위·상점 거리 제한에 씁니다.",
    syntax: "%locations% (is|are) within <숫자> blocks (around|of) <위치>",
    examples: [
      {
        code: "if location of player is within 10 blocks of location(0, 65, 0):\n  send \"&a중앙 광장에 있습니다\" to player",
        description: "중앙에서 10블록 안인지 확인합니다."
      },
      {
        code: 'on break:\n  if location of event-block is within 5 blocks of location(0, 65, 0):\n    cancel event\n    send "&c이 구역은 보호됩니다" to player',
        description: "보호 구역 안의 블록 캐기를 막습니다."
      },
      {
        code: "on move:\n  if player is within 3 blocks of {_npc}:\n    send action bar \"&e말을 걸어 보세요\" to player",
        description: "NPC 가까이 가면 안내합니다."
      }
    ],
    keywords: ["거리", "범위", "within", "radius", "구역", "보호"]
  },
  {
    id: "condition-empty",
    category: "condition",
    title: "is empty (비었는지)",
    feeling: "목록·인벤토리·문자열이 비어 있는지 판단해요. 값이 없을 때 오류를 피하는 안전장치로 자주 씁니다.",
    syntax: "%objects% (is|are) empty",
    examples: [
      {
        code: "if {참가자::*} is empty:\n  send \"&7아직 참가자가 없습니다\" to player",
        description: "목록이 비었을 때 안내합니다."
      },
      {
        code: "if {_args::*} is not empty:\n  send \"&e입력: %{_args::*}%\" to player",
        description: "값이 있을 때만 보여 줍니다."
      },
      {
        code: 'if event-inventory is empty:\n  send "&7상자가 비어 있습니다" to player',
        description: "상자가 비었는지 확인합니다."
      }
    ],
    keywords: ["비었음", "empty", "목록", "값 없음", "안전장치"]
  },
];
