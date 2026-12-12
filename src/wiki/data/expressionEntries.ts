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
  }
];
