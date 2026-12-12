import type { WikiEntry } from "../types";

/** 이벤트 — "무언가 일어났을 때" 시작되는 블록. 각 항목 예문은 5개까지. */
export const eventEntries: WikiEntry[] = [
  {
    id: "event-join",
    category: "event",
    title: "on join:",
    feeling: "플레이어가 서버에 들어올 때 딱 한 번 발동해요. 환영 메시지·스폰 이동·기본 아이템 지급을 거의 다 여기서 합니다.",
    syntax: "on join:",
    examples: [
      {
        code: 'on join:\n  send "&a환영합니다, %player\'s name%님!" to player',
        description: "접속한 플레이어에게 환영 메시지를 보냅니다."
      },
      {
        code: "on join:\n  teleport player to location(0.5, 65, 0.5)",
        description: "들어오자마자 스폰 좌표로 옮깁니다."
      },
      {
        code: "on join:\n  give 1 diamond to player",
        description: "들어올 때 다이아 1개를 줍니다."
      },
      {
        code: 'on join:\n  send title "&e서버 접속" with subtitle "&7즐겁게 놀아요" to player for 3 seconds',
        description: "화면 가운데에 큰 타이틀을 띄웁니다."
      }
    ],
    keywords: ["접속", "입장", "들어옴", "환영", "join", "로그인", "스폰"]
  },
  {
    id: "event-first-join",
    category: "event",
    title: "on first join:",
    feeling: "그 플레이어가 서버에 처음 왔을 때만 발동해요. 튜토리얼·시작 키트처럼 한 번만 줘야 하는 것을 여기서 처리합니다.",
    syntax: "on first join:",
    examples: [
      {
        code: 'on first join:\n  give 3 bread to player\n  send "&e처음 오셨네요! 빵을 드립니다" to player',
        description: "첫 접속에만 빵 3개를 줍니다."
      },
      {
        code: 'on first join:\n  broadcast "&d%player\'s name%님이 처음 서버에 왔습니다!"',
        description: "모두에게 첫 방문을 알립니다."
      },
      {
        code: 'on first join:\n  set {튜토리얼::%player\'s uuid%} to false',
        description: "튜토리얼을 아직 안 했다고 표시해 둡니다."
      }
    ],
    keywords: ["첫 접속", "처음", "신규", "first join", "튜토리얼", "시작 아이템"]
  },
  {
    id: "event-quit",
    category: "event",
    title: "on quit:",
    feeling: "플레이어가 접속을 끊을 때 발동해요. 나가기 전에 값 저장, 퇴장 알림, 파티 정리를 합니다.",
    syntax: "on quit:",
    examples: [
      {
        code: 'on quit:\n  broadcast "&7%player\'s name%님이 퇴장했습니다."',
        description: "나간 사람을 모두에게 알립니다."
      },
      {
        code: "on quit:\n  set {마지막접속::%player's uuid%} to now",
        description: "마지막 접속 시각을 저장합니다."
      },
      {
        code: "on quit:\n  remove player from {참가자::*}",
        description: "참가자 목록에서 빼서 다음 접속 때 다시 넣게 합니다."
      }
    ],
    keywords: ["나감", "퇴장", "종료", "quit", "로그아웃", "저장"]
  },
  {
    id: "event-right-click",
    category: "event",
    title: "on rightclick:",
    feeling:
      "우클릭을 눌렀을 때 발동해요. 아이템을 들고 우클릭하거나 특정 블록을 우클릭할 때 씁니다. `with` 뒤에 든 아이템, `on` 뒤에 눌린 블록을 붙입니다.",
    syntax: "on rightclick [with/on] <대상>",
    examples: [
      {
        code: 'on rightclick:\n  send "우클릭을 눌렀어요" to player',
        description: "우클릭을 눌렀을 때 발동"
      },
      {
        code: 'on rightclick with diamond:\n  send "&b다이아를 들고 우클릭했어요" to player',
        description: "다이아를 들고 우클릭을 누를 시"
      },
      {
        code: 'on rightclick on anvil:\n  send "&7모루를 열었어요" to player',
        description: "모루에 우클릭을 할 시"
      },
      {
        code: 'on rightclick on chest with stick:\n  send "&e막대기로 상자를 두드렸어요" to player',
        description: "막대기를 들고 상자를 우클릭할 시 (아이템과 블록을 함께)"
      },
      {
        code: 'on rightclick with golden apple:\n  cancel event\n  send "&6황금 사과는 상점에서만 쓸 수 있어요" to player',
        description: "황금 사과 우클릭을 막고 안내만 합니다"
      }
    ],
    keywords: ["우클릭", "오른쪽 클릭", "right click", "rightclick", "다이아", "모루", "상자", "아이템 사용"],
    versionNote:
      "Skript 2.6 이상은 `on right click:` 띄어 쓴 표기를 씁니다. 예전 표기 `on rightclick:`을 쓰면 노란줄로 안내가 뜨고, 지금 버전 표기로 고치는 법을 알려 줍니다."
  },
  {
    id: "event-left-click",
    category: "event",
    title: "on leftclick:",
    feeling: "좌클릭(공격·캐기 시작)을 눌렀을 때 발동해요. 우클릭과 똑같이 `with`·`on`을 붙일 수 있습니다.",
    syntax: "on leftclick [with/on] <대상>",
    examples: [
      {
        code: 'on leftclick:\n  send "좌클릭!" to player',
        description: "좌클릭을 눌렀을 때"
      },
      {
        code: 'on leftclick on diamond ore:\n  send "&b다이아 원석을 찾았어요!" to player',
        description: "다이아 원석을 좌클릭했을 때 알려 줍니다."
      },
      {
        code: 'on leftclick with blaze rod on sponge:\n  send "&e블레이즈 막대기로 스펀지를 눌렀어요" to player',
        description: "아이템과 블록을 함께 지정합니다."
      }
    ],
    keywords: ["좌클릭", "왼쪽 클릭", "left click", "leftclick", "공격", "캐기"]
  },
  {
    id: "event-break",
    category: "event",
    title: "on break:",
    feeling: "블록을 캘 때 발동해요. `of` 뒤에 블록을 붙이면 그 블록만 골라 받습니다. `cancel event`로 캐기를 막을 수도 있습니다.",
    syntax: "on break [of <블록>]:",
    examples: [
      {
        code: 'on break of diamond ore:\n  send "&b다이아 원석을 캤습니다!" to player',
        description: "다이아 원석을 캘 때만 알려 줍니다."
      },
      {
        code: 'on break:\n  if event-block is stone:\n    give 1 stone to player',
        description: "돌을 캐면 돌을 하나 더 줍니다."
      },
      {
        code: 'on break:\n  cancel event\n  send "&c여기서는 블록을 캘 수 없습니다" to player',
        description: "블록 캐기를 막습니다 (보호 구역 만들기)."
      }
    ],
    keywords: ["블록 캐기", "부수기", "채굴", "break", "보호", "취소", "cancel"]
  },
  {
    id: "event-place",
    category: "event",
    title: "on place:",
    feeling: "블록을 설치할 때 발동해요. TNT 같은 위험한 블록을 막거나, 설치한 블록을 기록할 때 씁니다.",
    syntax: "on place [of <블록>]:",
    examples: [
      {
        code: 'on place of tnt:\n  cancel event\n  send "&cTNT는 설치할 수 없습니다" to player',
        description: "TNT 설치를 막습니다."
      },
      {
        code: 'on place:\n  send "&7%event-block% 설치" to player',
        description: "설치한 블록 이름을 그대로 보여 줍니다."
      },
      {
        code: 'on place of chest:\n  set {상자수::%player\'s uuid%} to {상자수::%player\'s uuid%} + 1',
        description: "플레이어별 상자 설치 횟수를 셉니다."
      }
    ],
    keywords: ["블록 설치", "놓기", "place", "tnt", "상자", "보호"]
  },
  {
    id: "event-damage",
    category: "event",
    title: "on damage:",
    feeling: "누군가 데미지를 입을 때 발동해요. `cancel event`로 데미지를 없앨 수 있고, `victim`(맞은 쪽)과 `attacker`(때린 쪽)를 씁니다.",
    syntax: "on damage [of <대상>]:",
    examples: [
      {
        code: 'on damage:\n  send "&c아야! %victim\'s name%님이 맞았습니다" to player',
        description: "누군가 맞으면 알려 줍니다."
      },
      {
        code: "on damage:\n  if victim's health is less than 4:\n    cancel event",
        description: "체력이 4 미만이면 더 맞지 않게 막습니다."
      },
      {
        code: 'on damage:\n  if attacker is a player:\n    send "&7공격자: %attacker\'s name%" to victim',
        description: "플레이어가 때렸을 때만 공격자를 알려 줍니다."
      }
    ],
    keywords: ["데미지", "피해", "맞음", "damage", "공격", "victim", "attacker", "체력"],
    versionNote:
      "데미지 원인은 Skript 2.8 이상에서 `damage cause of event`, 그 아래에서는 `damage cause`로 씁니다. 지금 버전에 맞는 표기를 자동완성이 골라 줍니다."
  },
  {
    id: "event-death",
    category: "event",
    title: "on death:",
    feeling: "누군가 죽을 때 발동해요. 죽은 자리에 아이템을 떨어뜨리거나 사망 소식을 알릴 때 씁니다.",
    syntax: "on death [of <대상>]:",
    examples: [
      {
        code: 'on death of player:\n  broadcast "&7%victim\'s name%님이 사망했습니다"',
        description: "플레이어가 죽으면 모두에게 알립니다."
      },
      {
        code: "on death:\n  drop 1 diamond at location of victim",
        description: "죽은 자리에 다이아를 떨어뜨립니다."
      },
      {
        code: 'on death of zombie:\n  give 1 rotten flesh to attacker',
        description: "좀비를 잡은 사람에게 썩은 고기를 줍니다."
      }
    ],
    keywords: ["죽음", "사망", "death", "drop", "아이템 떨어뜨리기"]
  },
  {
    id: "event-respawn",
    category: "event",
    title: "on respawn:",
    feeling: "죽은 플레이어가 다시 살아날 때 발동해요. 부활 위치·체력·아이템을 정리할 때 씁니다.",
    syntax: "on respawn:",
    examples: [
      {
        code: "on respawn:\n  teleport player to location(0.5, 65, 0.5)",
        description: "부활하면 지정한 좌표로 보냅니다."
      },
      {
        code: "on respawn:\n  set health of player to 20",
        description: "부활 직후 체력을 가득 채웁니다."
      },
      {
        code: 'on respawn:\n  send "&a부활했습니다. 다시 힘내요!" to player',
        description: "부활 안내 메시지를 보냅니다."
      }
    ],
    keywords: ["부활", "리스폰", "respawn", "죽고 다시", "체력"]
  },
  {
    id: "event-chat",
    category: "event",
    title: "on chat:",
    feeling: "플레이어가 채팅을 칠 때 발동해요. 금지어를 막거나, 모든 채팅 앞에 서버 이름표를 붙일 때 씁니다.",
    syntax: "on chat:",
    examples: [
      {
        code: 'on chat:\n  if message contains "금지어":\n    cancel event\n    send "&c그 말은 쓸 수 없습니다" to player',
        description: "금지어가 들어간 채팅을 막습니다."
      },
      {
        code: 'on chat:\n  set message to "&7[채팅] &f%message%"',
        description: "모든 채팅 앞에 [채팅] 표시를 붙입니다."
      },
      {
        code: 'on chat:\n  if player is op:\n    set message to "&c[관리자] &f%message%"',
        description: "관리자 채팅만 색을 다르게 합니다."
      }
    ],
    keywords: ["채팅", "말", "chat", "message", "금지어", "필터"]
  },
  {
    id: "event-inventory-click",
    category: "event",
    title: "on inventory click:",
    feeling: "상자·GUI 창 안의 칸을 클릭할 때 발동해요. 상점 GUI를 만들 때 가장 많이 쓰는 이벤트입니다.",
    syntax: "on inventory click [in <인벤토리>]:",
    examples: [
      {
        code: 'on inventory click:\n  if name of event-inventory is "&6서버 상점":\n    cancel event\n    send "&e상점 GUI를 눌렀습니다" to player',
        description: "제목으로 내 GUI인지 확인하고, 아이템이 빠져나가지 않게 막습니다."
      },
      {
        code: 'on inventory click:\n  if index of event-slot is 0:\n    send "&a첫 번째 칸을 눌렀습니다" to player',
        description: "칸 번호(0부터 시작)로 동작을 나눕니다."
      },
      {
        code: 'on inventory click:\n  if name of event-inventory is "&6서버 상점":\n    if index of event-slot is 4:\n      cancel event\n      give 1 bread to player',
        description: "상점 GUI의 4번 칸을 누르면 빵을 줍니다 (제목 → 칸 순서로 확인)."
      }
    ],
    keywords: ["인벤토리", "gui", "상점", "클릭", "inventory click", "event-slot", "event-inventory", "칸"]
  },
  {
    id: "event-drop",
    category: "event",
    title: "on drop:",
    feeling: "플레이어가 아이템을 버릴 때 발동해요. 특정 아이템을 버리지 못하게 막을 때 씁니다.",
    syntax: "on drop [of <아이템>]:",
    examples: [
      {
        code: 'on drop:\n  send "&7%player\'s name%님이 %event-item%을(를) 버렸습니다" to player',
        description: "버린 아이템을 알려 줍니다."
      },
      {
        code: 'on drop of diamond:\n  cancel event\n  send "&c다이아는 버릴 수 없습니다" to player',
        description: "다이아 버리기를 막습니다."
      },
      {
        code: 'on drop:\n  if event-item is netherite ingot:\n    cancel event',
        description: "네더라이트 주괴만 골라서 막습니다."
      }
    ],
    keywords: ["버리기", "드롭", "drop", "event-item", "아이템 버리기"]
  },
  {
    id: "event-pickup",
    category: "event",
    title: "on pickup:",
    feeling: "플레이어가 바닥의 아이템을 주울 때 발동해요. 특정 아이템을 주우면 보너스를 줄 때 씁니다.",
    syntax: "on pickup [of <아이템>]:",
    examples: [
      {
        code: 'on pickup of diamond:\n  send "&b다이아를 주웠습니다!" to player',
        description: "다이아를 주우면 알려 줍니다."
      },
      {
        code: 'on pickup:\n  add event-item to {주운것::%player\'s uuid%::*}',
        description: "주운 아이템을 플레이어별 목록에 기록합니다."
      },
      {
        code: 'on pickup of emerald:\n  add 1 to {에메랄드::%player\'s uuid%}',
        description: "에메랄드를 주울 때마다 개수를 셉니다."
      }
    ],
    keywords: ["줍기", "픽업", "pickup", "event-item", "아이템 획득"]
  },
  {
    id: "event-move",
    category: "event",
    title: "on move:",
    feeling:
      "플레이어가 움직일 때마다 발동해요. 아주 자주 불리므로 안에서 무거운 일(모든 블록 검사·파일 읽기)을 하면 서버가 버벅입니다.",
    syntax: "on move:",
    examples: [
      {
        code: 'on move:\n  if player is in water:\n    send action bar "&b물속입니다" to player',
        description: "물속에 들어갔을 때만 짧게 안내합니다."
      },
      {
        code: 'on move:\n  if player is flying:\n    stop',
        description: "날고 있을 때는 아무 일도 하지 않고 빠져나갑니다 (부하 줄이기)."
      },
      {
        code: "on move:\n  cancel event",
        description: "이동을 막습니다 — 튜토리얼·대기실에서 자주 씁니다."
      }
    ],
    keywords: ["이동", "움직임", "move", "부하", "대기실", "튜토리얼"]
  },
  {
    id: "event-script-load",
    category: "event",
    title: "on script load:",
    feeling: "이 스크립트가 서버에서 읽힐 때 한 번 실행돼요. 임시 값을 지우거나 '리로드 완료'를 알릴 때 씁니다.",
    syntax: "on script load:",
    examples: [
      {
        code: 'on script load:\n  broadcast "&a[서버] 스크립트가 새로 적용되었습니다"',
        description: "리로드가 끝났다고 모두에게 알립니다."
      },
      {
        code: "on script load:\n  delete {임시::*}\n  set {서버시작} to now",
        description: "임시 목록을 비우고 시작 시각을 기록합니다."
      },
      {
        code: 'on script load:\n  send "&7[로드] 상점 스크립트 준비 완료" to console',
        description: "콘솔에만 조용히 남깁니다."
      }
    ],
    keywords: ["스크립트 로드", "리로드", "시작", "script load", "sk reload", "초기화"],
    versionNote: "서버를 켤 때와 `sk reload` 할 때 모두 불립니다. 파일마다 한 번씩 실행된다는 점을 기억하세요."
  }
];
