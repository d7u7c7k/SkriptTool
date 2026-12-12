import type { WikiEntry } from "../types";

/** 표현식 — 값(플레이어·아이템·숫자·위치)을 가리키는 말. */
export const expressionEntries: WikiEntry[] = [
  {
    id: "expression-player",
    category: "expression",
    title: "player",
    feeling: "지금 이 이벤트를 일으킨 플레이어를 가리켜요. `on join`이면 들어온 사람, `on break`면 캔 사람입니다.",
    syntax: "player",
    examples: [
      {
        code: 'on join:\n  send "&a안녕하세요!" to player',
        description: "방금 들어온 그 플레이어에게 보냅니다."
      },
      {
        code: "on join:\n  teleport player to location(0.5, 65, 0.5)",
        description: "이벤트의 주인공을 옮깁니다."
      },
      {
        code: 'on break of diamond ore:\n  send "&b%player\'s name%님이 다이아 원석을 캤습니다" to player',
        description: "캔 사람의 이름을 꺼내 씁니다."
      }
    ],
    keywords: ["플레이어", "이벤트 주인공", "player", "누가", "대상"]
  },
  {
    id: "expression-player-name",
    category: "expression",
    title: "player's name",
    feeling: "플레이어의 닉네임을 글자로 꺼냅니다. 문장 안에서는 `%player's name%`처럼 `%`로 감싸 끼웁니다.",
    syntax: "%player's name%",
    examples: [
      {
        code: 'send "&e%player\'s name%님 환영합니다" to player',
        description: "닉네임을 넣어 인사합니다."
      },
      {
        code: 'broadcast "&d%player\'s name%님이 퇴장했습니다"',
        description: "퇴장 소식에 이름을 넣습니다."
      },
      {
        code: "if {밴::*} contains player's name:\n  kick player",
        description: "이름으로 밴 목록을 확인합니다."
      }
    ],
    keywords: ["이름", "닉네임", "name", "플레이어 이름", "표시"]
  },
  {
    id: "expression-player-health",
    category: "expression",
    title: "player's health",
    feeling: "지금 체력을 숫자로 꺼냅니다. 20이 최대예요. `set health of player to …`로 바꿀 수도 있습니다.",
    syntax: "%entity's health%",
    examples: [
      {
        code: 'send "&c체력: %player\'s health% / 20" to player',
        description: "지금 체력을 보여 줍니다."
      },
      {
        code: "if player's health is less than 5:\n  send \"&c도망가세요!\" to player",
        description: "위험한 상태인지 확인합니다."
      },
      {
        code: "set {_before} to player's health\nheal player\nsend \"&a%{_before}% → %player's health%\" to player",
        description: "회복 전후를 비교해 보여 줍니다."
      }
    ],
    keywords: ["체력", "health", "하트", "생명력", "숫자"]
  },
  {
    id: "expression-player-location",
    category: "expression",
    title: "player's location",
    feeling: "플레이어가 서 있는 좌표를 꺼냅니다. `teleport`·`drop`·`set block`의 위치 자리에 그대로 넣을 수 있어요.",
    syntax: "location of %entity% / %entity's location%",
    examples: [
      {
        code: "set {_loc} to location of player\nsend \"&7지금 위치: %{_loc}%\" to player",
        description: "위치를 변수에 담아 보여 줍니다."
      },
      {
        code: "drop 1 diamond at location of player",
        description: "플레이어 발밑에 아이템을 떨어뜨립니다."
      },
      {
        code: 'play sound "entity.player.levelup" at location of player',
        description: "그 자리에서 소리가 나게 합니다."
      }
    ],
    keywords: ["위치", "좌표", "location", "loc", "스폰"]
  },
  {
    id: "expression-player-tool",
    category: "expression",
    title: "player's tool",
    feeling: "손에 든 아이템을 가리킵니다. `is holding`과 비슷하지만, 아이템 자체를 변수에 담거나 이름을 볼 때 씁니다.",
    syntax: "%player's tool%",
    examples: [
      {
        code: "if player's tool is diamond sword:\n  send \"&b다이아 검을 들었습니다\" to player",
        description: "들고 있는 것이 다이아 검이면 반응합니다."
      },
      {
        code: 'send "&7들고 있는 것: %player\'s tool%" to player',
        description: "들고 있는 아이템 이름을 보여 줍니다."
      },
      {
        code: "if player's tool is air:\n  send \"&e맨손입니다\" to player",
        description: "빈손인지 확인합니다."
      }
    ],
    keywords: ["손에 든", "tool", "들고 있는 아이템", "장비", "빈손"]
  },
  {
    id: "expression-loop-player",
    category: "expression",
    title: "loop-player",
    feeling: "`loop all players:` 안에서 '지금 차례인 그 플레이어'를 가리킵니다. 반복문 밖에서는 쓸 수 없어요.",
    syntax: "loop-player",
    examples: [
      {
        code: 'loop all players:\n  send "&e%loop-player\'s name%님 안녕하세요" to player',
        description: "모든 플레이어의 이름을 한 명씩 불러 줍니다."
      },
      {
        code: "loop all players:\n  heal loop-player",
        description: "모두를 차례로 회복시킵니다."
      },
      {
        code: 'on quit:\n  loop all players:\n    send "&7%player\'s name%님이 나갔습니다" to loop-player',
        description: "남은 사람들에게 한 명씩 알립니다."
      }
    ],
    keywords: ["반복 플레이어", "loop-player", "모든 플레이어", "반복문"]
  },
  {
    id: "expression-loop-value",
    category: "expression",
    title: "loop-value",
    feeling: "반복문에서 지금 차례인 값을 가리킵니다. 목록·숫자·엔티티 무엇을 돌려도 여기 들어옵니다.",
    syntax: "loop-value",
    examples: [
      {
        code: 'loop {참가자::*}:\n  send "&7참가자: %loop-value%" to player',
        description: "목록을 한 항목씩 꺼내 보여 줍니다."
      },
      {
        code: "loop all zombies:\n  kill loop-value",
        description: "모든 좀비를 차례로 죽입니다."
      },
      {
        code: 'loop 5 times:\n  send "&e%loop-value%번째" to player',
        description: "숫자 반복에서는 1, 2, 3… 이 들어옵니다."
      }
    ],
    keywords: ["반복 값", "loop-value", "목록", "반복문", "차례"]
  },
  {
    id: "expression-global-variable",
    category: "expression",
    title: "{변수}",
    feeling: "서버가 꺼졌다 켜져도 남는 변수입니다. `{코인::%player's uuid%}`처럼 `::`로 플레이어별 칸을 나눌 수 있어요.",
    syntax: "{이름} / {이름::%player's uuid%}",
    examples: [
      {
        code: "set {코인::%player's uuid%} to 0",
        description: "플레이어마다 따로 코인 칸을 만듭니다."
      },
      {
        code: 'send "&e코인: &6%{코인::%player\'s uuid%}%" to player',
        description: "그 플레이어의 코인을 보여 줍니다."
      },
      {
        code: "add 1 to {방문수}\nif {방문수} is greater than 100:\n  broadcast \"&6서버 방문 100회!\"",
        description: "모두가 함께 쓰는 값을 셉니다."
      }
    ],
    keywords: ["전역 변수", "변수", "global", "저장", "uuid", "코인"]
  },
  {
    id: "expression-local-variable",
    category: "expression",
    title: "{_변수}",
    feeling: "이 트리거 안에서만 쓰는 잠깐짜리 변수예요. 이름 앞에 `_`가 붙고, 이벤트가 끝나면 저절로 사라집니다.",
    syntax: "{_이름}",
    examples: [
      {
        code: "set {_x} to 10\nsend \"&e값: %{_x}%\" to player",
        description: "이 트리거 안에서만 쓰는 값을 담습니다."
      },
      {
        code: 'set {_title} to "&6서버 상점"\nopen chest inventory with 3 rows named {_title} to player',
        description: "같은 값을 여러 번 쓰지 않도록 담아 둡니다."
      },
      {
        code: "set {_count} to 0\nloop all players:\n  add 1 to {_count}\nsend \"&e접속자: %{_count}%\" to player",
        description: "반복문에서 세는 데 씁니다."
      }
    ],
    keywords: ["지역 변수", "임시 변수", "local", "_", "잠깐"]
  },
  {
    id: "expression-list",
    category: "expression",
    title: "{목록::*}",
    feeling: "여러 값을 한 줄로 담는 목록입니다. `::*`가 '전부'라는 표시예요. `loop`로 하나씩 꺼내 씁니다.",
    syntax: "{이름::*}",
    examples: [
      {
        code: "add player to {참가자::*}",
        description: "목록에 플레이어를 추가합니다."
      },
      {
        code: 'loop {참가자::*}:\n  send "&7참가자: %loop-value%" to player',
        description: "목록을 하나씩 돌며 보여 줍니다."
      },
      {
        code: 'send "&e참가자 수: %number of {참가자::*}%" to player',
        description: "목록 크기를 셉니다."
      }
    ],
    keywords: ["목록", "리스트", "list", "::*", "여러 값", "참가자"]
  },
  {
    id: "expression-event-block",
    category: "expression",
    title: "event-block",
    feeling: "캐기·설치·우클릭 이벤트에서 '지금 그 블록'을 가리킵니다. 블록 이벤트에서만 값이 있습니다.",
    syntax: "event-block",
    examples: [
      {
        code: 'on break:\n  if event-block is diamond ore:\n    give 1 diamond to player',
        description: "캔 블록이 다이아 원석인지 확인합니다."
      },
      {
        code: 'on place:\n  set {_b} to event-block\n  send "&7설치한 블록: %{_b}%" to player',
        description: "설치한 블록을 변수에 담습니다."
      },
      {
        code: 'on rightclick on chest:\n  send "&e상자를 눌렀고, 블록은 %event-block%" to player',
        description: "우클릭한 블록을 확인합니다."
      }
    ],
    keywords: ["이벤트 블록", "event-block", "캔 블록", "설치 블록", "블록"]
  },
  {
    id: "expression-event-item",
    category: "expression",
    title: "event-item",
    feeling: "버리기·줍기 같은 아이템 이벤트에서 '지금 그 아이템'을 가리킵니다.",
    syntax: "event-item",
    examples: [
      {
        code: 'on drop:\n  if event-item is diamond:\n    cancel event',
        description: "버린 아이템이 다이아면 막습니다."
      },
      {
        code: 'on pickup:\n  send "&e%event-item%을(를) 주웠습니다" to player',
        description: "주운 아이템 이름을 보여 줍니다."
      },
      {
        code: "on pickup:\n  add event-item to {주운것::%player's uuid%::*}",
        description: "주운 아이템을 기록합니다."
      }
    ],
    keywords: ["이벤트 아이템", "event-item", "버린 아이템", "주운 아이템", "아이템"]
  },
  {
    id: "expression-victim",
    category: "expression",
    title: "victim",
    feeling: "데미지·죽음 이벤트에서 '맞은 쪽'을 가리킵니다. 플레이어일 수도, 좀비일 수도 있어요.",
    syntax: "victim",
    examples: [
      {
        code: 'on damage:\n  send "&c아야!" to victim',
        description: "맞은 쪽에게만 메시지를 보냅니다."
      },
      {
        code: 'on death:\n  broadcast "&7%victim\'s name%님이 사망했습니다"',
        description: "죽은 사람의 이름을 씁니다."
      },
      {
        code: "on damage:\n  if victim's health is less than 4:\n    heal victim",
        description: "맞은 쪽의 체력을 확인하고 회복합니다."
      }
    ],
    keywords: ["피해자", "맞은 쪽", "victim", "데미지", "죽음"]
  },
  {
    id: "expression-attacker",
    category: "expression",
    title: "attacker",
    feeling: "데미지 이벤트에서 '때린 쪽'을 가리킵니다. 반사 피해·공격자 표시에 씁니다.",
    syntax: "attacker",
    examples: [
      {
        code: 'on damage:\n  if attacker is a player:\n    send "&7공격자: %attacker\'s name%" to victim',
        description: "플레이어가 때렸을 때만 이름을 알려 줍니다."
      },
      {
        code: "on damage:\n  damage attacker by 2",
        description: "때린 쪽에 반사 피해를 줍니다."
      },
      {
        code: 'on death of zombie:\n  give 1 rotten flesh to attacker',
        description: "몹을 잡은 사람에게 보상을 줍니다."
      }
    ],
    keywords: ["공격자", "때린 쪽", "attacker", "반사", "데미지"]
  },
  {
    id: "expression-number-of",
    category: "expression",
    title: "number of <대상>",
    feeling: "개수를 셉니다. 접속자 수, 목록 크기, 인벤토리 아이템 수를 숫자로 만들어요.",
    syntax: "number of <대상>",
    examples: [
      {
        code: 'send "&e접속자: %number of all players%명" to player',
        description: "지금 접속자 수를 보여 줍니다."
      },
      {
        code: 'if number of {참가자::*} is greater than 10:\n  broadcast "&e참가자가 10명을 넘었습니다"',
        description: "목록 크기를 비교합니다."
      },
      {
        code: 'if number of all players is less than 2:\n  send "&7혼자 놀고 있어요" to player',
        description: "사람이 적을 때 안내합니다."
      }
    ],
    keywords: ["개수", "세기", "number of", "접속자 수", "크기", "size"]
  },
  {
    id: "expression-random",
    category: "expression",
    title: "random <숫자> between <숫자> and <숫자>",
    feeling: "무작위 숫자를 하나 뽑습니다. 양 끝 값도 포함돼요(`random number between 1 and 6`은 1~6).",
    syntax: "random [number] between <숫자> and <숫자>",
    examples: [
      {
        code: 'send "&e주사위: %random number between 1 and 6%" to player',
        description: "1~6 중 하나를 뽑아 보여 줍니다."
      },
      {
        code: "set {_d} to random number between 1 and 6\nif {_d} is 6:\n  give 1 diamond to player",
        description: "6이 나오면 상을 줍니다."
      },
      {
        code: 'give random number between 1 and 3 of apple to player',
        description: "개수도 무작위로 정할 수 있습니다."
      }
    ],
    keywords: ["랜덤", "무작위", "random", "주사위", "확률", "뽑기"]
  },
  {
    id: "expression-world",
    category: "expression",
    title: "world (월드)",
    feeling: "어떤 대상이 있는 월드를 꺼내요. 위치·엔티티·플레이어에서 그 월드를 알아낼 때 씁니다.",
    syntax: "[the] world [of <위치/엔티티>]",
    examples: [
      {
        code: 'send "&7지금 월드: %world of player%" to player',
        description: "플레이어가 있는 월드 이름을 보여 줍니다."
      },
      {
        code: 'if world of player is world named "world_nether":\n  send "&c네더입니다" to player',
        description: "이름으로 월드를 비교합니다."
      },
      {
        code: "teleport player to location(0, 65, 0, world of player)",
        description: "지금 월드를 유지한 채 좌표만 옮깁니다."
      }
    ],
    keywords: ["월드", "world", "차원", "위치", "월드 이름"]
  },
  {
    id: "expression-target-block",
    category: "expression",
    title: "target block (보고 있는 블록)",
    feeling: "플레이어가 시선을 두고 있는 블록을 꺼내요. `block above`처럼 다른 표현식과 이어 쓰면 위치를 쉽게 잡습니다.",
    syntax: "[the] target[ed] block[s] [of <엔티티>]",
    examples: [
      {
        code: 'if target block of player is diamond ore:\n  send "&b다이아 원석을 보고 있습니다" to player',
        description: "보고 있는 블록이 다이아 원석인지 확인합니다."
      },
      {
        code: "set {_block} to target block of player",
        description: "보고 있는 블록을 변수에 담습니다."
      },
      {
        code: "on rightclick with blaze rod:\n  set block at target block of player to fire",
        description: "보고 있는 블록 위에 불을 붙입니다."
      }
    ],
    keywords: ["시선", "보고 있는 블록", "target block", "블록", "레이캐스트"]
  },
  {
    id: "expression-block-direction",
    category: "expression",
    title: "block above / below (위·아래 블록)",
    feeling: "어떤 위치나 블록의 위·아래·옆 블록을 꺼내요. 발밑 확인이나 계단 만들기에 유용합니다.",
    syntax: "[the] block <above|below|north|south|east|west> [<위치>]",
    examples: [
      {
        code: 'if block below player is air:\n  send "&c발밑이 비어 있습니다!" to player',
        description: "발밑이 허공인지 확인합니다."
      },
      {
        code: "set block above player to glass",
        description: "플레이어 머리 위에 유리를 놓습니다."
      },
      {
        code: "on break of stone:\n  set block below event-block to stone",
        description: "돌을 캐면 아래에 돌을 다시 채웁니다."
      }
    ],
    keywords: ["위 블록", "아래 블록", "block above", "block below", "위치", "블록"]
  },
  {
    id: "expression-all-players",
    category: "expression",
    title: "all players (모든 플레이어)",
    feeling: "지금 접속한 모든 플레이어를 목록으로 꺼내요. `loop all players:`와 함께 쓰면 전원에게 무언가 할 수 있습니다.",
    syntax: "[(all [[of] the]|the)] players",
    examples: [
      {
        code: 'loop all players:\n  send "&e서버 점검 5분 전입니다" to loop-player',
        description: "모든 플레이어에게 알립니다."
      },
      {
        code: 'send "&a환영합니다" to all players',
        description: "전원에게 한 번에 보냅니다."
      },
      {
        code: 'set {_count} to number of all players\nsend "&7접속자: %{_count}%명" to player',
        description: "접속자 수를 세서 보여 줍니다."
      }
    ],
    keywords: ["모든 플레이어", "전원", "all players", "접속자", "목록", "loop"]
  },
  {
    id: "expression-offline-player",
    category: "expression",
    title: "offline player (오프라인 플레이어)",
    feeling: "접속하지 않은 플레이어도 이름으로 찾아요. 밴·권한·마지막 접속 확인처럼 서버에 없어도 되는 일에 씁니다.",
    syntax: "[the] offline player[s] [named] <이름>",
    examples: [
      {
        code: 'if offline player "Steve" has played before:\n  send "&7Steve는 예전에 놀던 사람입니다" to player',
        description: "그 이름으로 놀았던 적이 있는지 확인합니다."
      },
      {
        code: 'if offline player "Steve" is banned:\n  send "&cSteve는 차단된 상태입니다" to player',
        description: "오프라인 상태의 차단 여부를 봅니다."
      },
      {
        code: 'set {_p} to offline player "Steve"\nsend "&7Steve의 UUID: %uuid of {_p}%" to player',
        description: "이름으로 찾은 플레이어의 UUID를 확인합니다."
      }
    ],
    keywords: ["오프라인", "offline player", "이름", "밴", "마지막 접속", "권한"]
  },
  {
    id: "expression-max-health",
    category: "expression",
    title: "max health (최대 체력)",
    feeling: "그 엔티티의 최대 체력을 꺼내요. 체력 비율을 계산하거나 체력 한계를 바꿀 때 씁니다.",
    syntax: "[the] max[imum] health of <엔티티>",
    examples: [
      {
        code: 'send "&c최대 체력: %max health of player%" to player',
        description: "최대 체력을 보여 줍니다."
      },
      {
        code: "set max health of player to 40",
        description: "최대 체력을 두 배로 올립니다."
      },
      {
        code: "on damage:\n  if victim's health is less than victim's max health / 4:\n    send \"&c위험합니다!\" to victim",
        description: "체력이 25% 아래일 때 경고합니다."
      }
    ],
    keywords: ["최대 체력", "max health", "체력", "health", "비율"]
  },
  {
    id: "expression-food-level",
    category: "expression",
    title: "food level (배고픔)",
    feeling: "플레이어의 배고픔 수치를 꺼내요. 0이면 굶주림 피해를 입고, 20이 가득 찬 상태입니다.",
    syntax: "[the] (food|hunger)[[ ](level|bar)] of <플레이어>",
    examples: [
      {
        code: 'send "&6배고픔: %food level of player% / 20" to player',
        description: "지금 배고픔을 보여 줍니다."
      },
      {
        code: "set food level of player to 20",
        description: "배고픔을 가득 채웁니다."
      },
      {
        code: 'on move:\n  if food level of player is 0:\n    send action bar "&c배고픕니다" to player',
        description: "굶주렸을 때 알려 줍니다."
      }
    ],
    keywords: ["배고픔", "food level", "허기", "포만감", "굶주림"]
  },
  {
    id: "expression-level",
    category: "expression",
    title: "level (경험치 레벨)",
    feeling: "플레이어의 경험치 레벨을 꺼내요. 레벨에 따라 능력을 주거나 상점 가격을 다르게 할 때 씁니다.",
    syntax: "[the] [xp|exp[erience]] level [of <플레이어>]",
    examples: [
      {
        code: 'send "&a레벨: %level of player%" to player',
        description: "지금 레벨을 보여 줍니다."
      },
      {
        code: "set level of player to 30",
        description: "레벨을 30으로 정합니다."
      },
      {
        code: "on join:\n  if level of player is greater than 50:\n    send \"&6고수님, 환영합니다!\" to player",
        description: "레벨이 높으면 다른 인사를 합니다."
      }
    ],
    keywords: ["레벨", "경험치", "level", "xp", "인챈트"]
  },
  {
    id: "expression-level-progress",
    category: "expression",
    title: "level progress (레벨 진행도)",
    feeling: "다음 레벨까지 얼마나 찼는지 0~1 사이 값으로 꺼내요. 경험치 바를 직접 그리거나 게이지로 보여 줄 때 씁니다.",
    syntax: "[the] level progress of <플레이어>",
    examples: [
      {
        code: 'send action bar "&a경험치 %level progress of player% / 1" to player',
        description: "진행도를 액션바에 보여 줍니다."
      },
      {
        code: "set level progress of player to 0.5",
        description: "경험치 바를 절반으로 맞춥니다."
      },
      {
        code: 'on move:\n  if level progress of player is greater than 0.9:\n    send action bar "&e곧 레벨업!" to player',
        description: "레벨업이 가까우면 알려 줍니다."
      }
    ],
    keywords: ["레벨 진행도", "level progress", "경험치 바", "게이지", "레벨업"]
  },
  {
    id: "expression-now",
    category: "expression",
    title: "now (지금 시각)",
    feeling: "지금 시각을 날짜·시간 값으로 꺼내요. 마지막 접속·쿨타임·기간 계산의 기준이 됩니다.",
    syntax: "now",
    examples: [
      {
        code: "set {마지막접속::%player's uuid%} to now",
        description: "지금 시각을 저장합니다."
      },
      {
        code: 'send "&7지금: %now%" to player',
        description: "현재 시각을 보여 줍니다."
      },
      {
        code: 'if difference between now and {마지막접속::%player\'s uuid%} is more than 1 day:\n  send "&e오랜만이네요!" to player',
        description: "마지막 접속과 지금의 차이를 확인합니다."
      }
    ],
    keywords: ["지금", "시각", "now", "날짜", "시간", "기간"]
  },
  {
    id: "expression-difference",
    category: "expression",
    title: "difference (차이)",
    feeling: "두 값의 차이를 꺼내요. 날짜·숫자·위치 사이의 거리 같은 '얼마나 다른지'를 구할 때 씁니다.",
    syntax: "difference (between|of) <값> and <값>",
    examples: [
      {
        code: 'send "&7체력 차이: %difference between player\'s health and player\'s max health%" to player',
        description: "지금 체력과 최대 체력의 차이를 보여 줍니다."
      },
      {
        code: "set {_d} to difference between now and {_start}",
        description: "두 시각의 차이를 구합니다."
      },
      {
        code: 'if difference between 10 and 3 is 7:\n  send "&a계산이 맞습니다" to player',
        description: "숫자 차이를 조건으로 씁니다."
      }
    ],
    keywords: ["차이", "difference", "거리", "계산", "시각"]
  },
  {
    id: "expression-colored",
    category: "expression",
    title: "colored / uncolored (색 코드)",
    feeling: "문자열의 색 코드를 실제 색으로 바꾸거나(colored), 색 코드를 떼어 내요(uncolored). 비교·검사 전에 정리할 때 씁니다.",
    syntax: "(colo[u]red|uncolored|formatted) <글>",
    examples: [
      {
        code: 'send colored "&6&l금색 굵은 글씨" to player',
        description: "색 코드를 실제 색으로 바꿉니다."
      },
      {
        code: 'if uncolored message contains "금지어":\n  cancel event',
        description: "색 코드를 뺀 뒤 금지어를 찾습니다(우회 방지)."
      },
      {
        code: 'set {_plain} to uncolored "&c빨간 글씨"\nsend "&7원래 글자: %{_plain}%" to player',
        description: "색을 뺀 글자만 따로 저장합니다."
      }
    ],
    keywords: ["색", "색상 코드", "colored", "uncolored", "포맷", "금지어"]
  },
  {
    id: "expression-length",
    category: "expression",
    title: "length of (글자 수)",
    feeling: "문자열의 글자 수를 꺼내요. 닉네임 길이 제한이나 입력 검사에 씁니다.",
    syntax: "[the] length of <글>",
    examples: [
      {
        code: 'if length of message is greater than 100:\n  cancel event\n  send "&c채팅이 너무 깁니다" to player',
        description: "너무 긴 채팅을 막습니다."
      },
      {
        code: 'send "&7글자 수: %length of player\'s name%" to player',
        description: "닉네임 글자 수를 보여 줍니다."
      },
      {
        code: 'if length of {_code} is not 4:\n  send "&c4자리 코드를 입력하세요" to player',
        description: "입력 길이를 검사합니다."
      }
    ],
    keywords: ["글자 수", "길이", "length", "문자열", "입력 검사"]
  },
  {
    id: "expression-split",
    category: "expression",
    title: "split (나누기)",
    feeling: "한 문자열을 구분자로 잘라 목록으로 만들어요. `a,b,c`처럼 적힌 값을 하나씩 다룰 때 씁니다.",
    syntax: "split <글> (at|by|with) <구분자>",
    examples: [
      {
        code: 'set {_list::*} to split "사과,배,감" at ","',
        description: "쉼표로 나눠 목록에 담습니다."
      },
      {
        code: 'loop split "1|2|3" at "|":\n  send "&e%loop-value%" to player',
        description: "나눈 값을 바로 반복합니다."
      },
      {
        code: 'set {_cmd::*} to split message at " "\nsend "&7첫 낱말: %{_cmd::1}%" to player',
        description: "채팅을 띄어쓰기로 나눠 첫 낱말을 씁니다."
      }
    ],
    keywords: ["나누기", "자르기", "split", "구분자", "목록", "문자열"]
  },
  {
    id: "expression-location-of",
    category: "expression",
    title: "location of (위치)",
    feeling: "엔티티나 블록이 있는 위치를 꺼내요. 텔레포트·소환·거리 계산의 기준점으로 씁니다.",
    syntax: "(location|position) of <엔티티/블록>",
    examples: [
      {
        code: "teleport player to location of {_npc}",
        description: "NPC 위치로 이동시킵니다."
      },
      {
        code: "spawn a zombie at location of player",
        description: "플레이어 위치에 좀비를 소환합니다."
      },
      {
        code: 'send "&7좌표: %location of player%" to player',
        description: "지금 좌표를 보여 줍니다."
      }
    ],
    keywords: ["위치", "좌표", "location of", "position", "텔레포트"]
  },
  {
    id: "expression-distance-between",
    category: "expression",
    title: "distance between (거리)",
    feeling: "두 위치가 몇 블록 떨어져 있는지 숫자로 꺼내요. 사거리·근접 판정·안내 거리에 씁니다.",
    syntax: "[the] distance between <위치> and <위치>",
    examples: [
      {
        code: 'send "&7거리: %distance between location of player and location(0, 65, 0)%" to player',
        description: "중앙까지의 거리를 보여 줍니다."
      },
      {
        code: 'on rightclick with stick:\n  if distance between location of player and location of target block of player is greater than 5:\n    send "&c너무 멉니다" to player',
        description: "5블록보다 멀면 사용하지 못하게 합니다."
      },
      {
        code: 'on damage:\n  if distance between location of victim and location of attacker is less than 3:\n    send "&c근접 공격!" to victim',
        description: "가까이서 맞았는지 확인합니다."
      }
    ],
    keywords: ["거리", "distance", "사거리", "근접", "위치"]
  },
  {
    id: "expression-hex-color",
    category: "expression",
    title: "hex color (헥스 색상)",
    feeling: "`<#RRGGBB>`처럼 16진수로 색을 정해요. &c 같은 16색보다 훨씬 세밀한 색을 쓸 수 있습니다.",
    syntax: "<#RRGGBB>글",
    compatibility: { minecraft: { min: "1.16" }, skript: { min: "2.6.0" } },
    syntaxRule: "hex-color",
    examples: [
      {
        code: 'send "<#ff66cc>분홍 글씨" to player',
        description: "핑크 계열 색으로 보냅니다."
      },
      {
        code: 'send title "<#00ffff>하늘색 제목" to player for 3 seconds',
        description: "타이틀에도 쓸 수 있습니다."
      },
      {
        code: 'set {_color} to "<#8a2be2>"\nsend "%{_color}%보라 글씨" to player',
        description: "색 코드를 변수에 담아 재사용합니다."
      }
    ],
    keywords: ["헥스", "hex", "색상", "rgb", "색 코드", "1.16"],
    versionNote: "`<#RRGGBB>`는 Minecraft 1.16 이상 · Skript 2.6 이상에서만 색으로 바뀝니다. 그 아래 버전은 글자 그대로 보이니 `&c` 같은 기본 코드를 쓰세요."
  },
  {
    id: "expression-minimessage",
    category: "expression",
    title: "MiniMessage (<#fff>, <gradient>)",
    feeling: "`<red>`, `<gradient:...>` 같은 태그로 글자를 꾸며요. 그라데이션과 클릭·호버 효과를 Skript에서 쓸 수 있습니다.",
    syntax: "<red> · <gradient:#ff0000:#0000ff> · <bold>",
    compatibility: { skript: { min: "2.11.0" } },
    syntaxRule: "mini-message",
    examples: [
      {
        code: 'send "<red>빨간 글씨</red>" to player',
        description: "태그로 색을 칠합니다."
      },
      {
        code: 'send "<gradient:#ff66cc:#66ccff>무지개 그라데이션</gradient>" to player',
        description: "두 색 사이를 자연스럽게 이어 줍니다."
      },
      {
        code: 'send "<bold><yellow>중요 안내</bold>" to player',
        description: "굵게·노랑을 한 번에 정합니다."
      }
    ],
    keywords: ["minimessage", "태그", "그라데이션", "색", "2.11"],
    versionNote: "Skript 2.11 이상에서만 해석됩니다. 그 아래 버전은 태그가 글자 그대로 보이니 `&c`·`&l` 기본 코드를 쓰세요."
  },
];
