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
    compatibility: { skript: { min: "2.8.0" } },
    syntaxRule: "damage-cause-of-event",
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
  },
  {
    id: "event-portal",
    category: "event",
    title: "on portal:",
    feeling: "플레이어가 네더·엔더 포털로 넘어갈 때 발동해요. 포털 이동을 막거나, 넘어가기 직전 값을 저장할 때 씁니다.",
    syntax: "on [player] portal:",
    examples: [
      {
        code: 'on portal:\n  send "&d포털을 통과합니다" to player',
        description: "포털에 들어갈 때 안내를 띄웁니다."
      },
      {
        code: 'on portal:\n  if player is in world "world_the_end":\n    cancel event\n    send "&c지금은 엔더로 갈 수 없습니다" to player',
        description: "특정 차원으로 가는 것만 막습니다."
      },
      {
        code: "on portal:\n  set {마지막포털::%player's uuid%} to now",
        description: "포털을 쓴 시각을 플레이어별로 기록합니다."
      }
    ],
    keywords: ["포털", "네더", "엔더", "차원 이동", "portal", "이동 취소"]
  },
  {
    id: "event-bed-enter",
    category: "event",
    title: "on bed enter:",
    feeling: "플레이어가 침대에 누울 때 발동해요. 잠을 막거나(밤이 아닐 때도), 누운 자리를 기억할 때 씁니다.",
    syntax: "on bed enter[ing]:",
    examples: [
      {
        code: 'on bed enter:\n  send "&a잠자리에 들었습니다. 좋은 꿈 꾸세요" to player',
        description: "침대에 누우면 안내합니다."
      },
      {
        code: 'on bed enter:\n  if it is not night:\n    cancel event\n    send "&7밤에만 잘 수 있습니다" to player',
        description: "밤이 아니면 잠을 막습니다."
      },
      {
        code: "on bed enter:\n  set {침대::%player's uuid%} to location of player",
        description: "누운 위치를 저장해 두었다가 나중에 씁니다."
      }
    ],
    keywords: ["침대", "잠", "수면", "bed enter", "밤", "리스폰 지점"]
  },
  {
    id: "event-consume",
    category: "event",
    title: "on consume:",
    feeling: "플레이어가 음식이나 물약을 먹고 마실 때 발동해요. 특정 음식만 효과를 주거나, 먹는 것을 막을 때 씁니다.",
    syntax: "on [player] ((eat|drink)[ing]|consum(e|ing)) [[of] <아이템>]:",
    examples: [
      {
        code: 'on consume of golden apple:\n  send "&6황금 사과를 먹었습니다!" to player',
        description: "황금 사과를 먹을 때만 알려 줍니다."
      },
      {
        code: "on consume:\n  apply speed 1 to player for 10 seconds",
        description: "무엇을 먹든 잠깐 빠르게 해 줍니다."
      },
      {
        code: 'on consume of rotten flesh:\n  cancel event\n  send "&c썩은 고기는 먹을 수 없습니다" to player',
        description: "썩은 고리 먹기를 막습니다."
      }
    ],
    keywords: ["먹기", "마시기", "음식", "물약", "consume", "eat", "drink", "취소"]
  },
  {
    id: "event-craft",
    category: "event",
    title: "on craft:",
    feeling: "플레이어가 조합대에서 무언가를 만들 때 발동해요. 만든 아이템을 보너스로 주거나, 특정 조합을 막을 때 씁니다.",
    syntax: "on [player] craft[ing] [[of] <아이템>]:",
    examples: [
      {
        code: 'on craft of diamond sword:\n  send "&b다이아 검을 만들었습니다!" to player',
        description: "다이아 검을 만들 때 알려 줍니다."
      },
      {
        code: "on craft of bread:\n  give 1 bread to player",
        description: "빵을 구우면 하나 더 줍니다(보너스)."
      },
      {
        code: 'on craft of tnt:\n  cancel event\n  send "&cTNT는 만들 수 없습니다" to player',
        description: "위험한 조합을 막습니다."
      }
    ],
    keywords: ["조합", "제작", "크래프트", "craft", "조합대", "보너스"]
  },
  {
    id: "event-shoot",
    category: "event",
    title: "on shoot:",
    feeling: "활·석궁·삼지창처럼 무언가를 쏠 때 발동해요. 쏜 화살을 추적하거나, 쏘는 순간 값을 남길 때 씁니다.",
    syntax: "on [projectile] (shoot|launch):",
    examples: [
      {
        code: 'on shoot:\n  send "&7과녁을 노려 보세요" to player',
        description: "쏠 때마다 짧게 안내합니다."
      },
      {
        code: "on shoot:\n  set {마지막발사::%player's uuid%} to now",
        description: "마지막으로 쏜 시각을 기록합니다."
      },
      {
        code: 'on shoot:\n  if event-projectile is arrow:\n    set velocity of event-projectile to velocity of event-projectile * 1.5',
        description: "화살만 조금 더 빠르게 날아가게 합니다."
      }
    ],
    keywords: ["발사", "활", "석궁", "화살", "shoot", "launch", "투사체"]
  },
  {
    id: "event-projectile-hit",
    category: "event",
    title: "on projectile hit:",
    feeling: "화살·눈덩이 같은 투사체가 무언가에 맞을 때 발동해요. 맞은 대상에게 추가 효과를 줄 때 씁니다.",
    syntax: "on projectile hit:",
    examples: [
      {
        code: 'on projectile hit:\n  if event-entity is a zombie:\n    send "&a좀비에게 명중!" to shooter of event-projectile',
        description: "좀비에게 맞혔을 때 쏜 사람에게 알려 줍니다."
      },
      {
        code: "on projectile hit:\n  apply slowness 1 to event-entity for 3 seconds",
        description: "맞은 대상에게 느려짐을 겁니다."
      },
      {
        code: "on projectile hit:\n  if event-projectile is snowball:\n    create explosion of force 1 at location of event-entity",
        description: "눈덩이가 맞으면 작은 폭발을 일으킵니다."
      }
    ],
    keywords: ["투사체", "명중", "화살", "맞음", "projectile hit", "눈덩이"]
  },
  {
    id: "event-weather-change",
    category: "event",
    title: "on weather change:",
    feeling: "세계의 날씨가 바뀔 때(비·천둥) 발동해요. 비가 오면 안내하거나, 날씨를 되돌릴 때 씁니다.",
    syntax: "on weather change [to <날씨>]:",
    examples: [
      {
        code: 'on weather change:\n  broadcast "&7날씨가 바뀌었습니다: %weather%"',
        description: "바뀐 날씨를 모두에게 알립니다."
      },
      {
        code: 'on weather change to rain:\n  broadcast "&9비가 내리기 시작합니다"',
        description: "비가 올 때만 알립니다."
      },
      {
        code: "on weather change to thunder:\n  loop all players:\n    send \"&c천둥이 칩니다. 조심하세요!\" to loop-player",
        description: "천둥이 칠 때 모두에게 경고합니다."
      }
    ],
    keywords: ["날씨", "비", "천둥", "weather", "weather change", "안내"]
  },
  {
    id: "event-command",
    category: "event",
    title: "on command:",
    feeling: "플레이어가 채팅창에 명령어를 칠 때 발동해요. 이미 있는 명령어에 감시·로그를 붙이거나, 특정 명령어를 막을 때 씁니다.",
    syntax: "on command [<명령어>]:",
    examples: [
      {
        code: 'on command:\n  if command is "/spawn":\n    send "&7스폰으로 이동합니다" to player',
        description: "spawn 명령어를 쓸 때 안내를 붙입니다."
      },
      {
        code: 'on command:\n  send "&8[로그] %player\'s name%: %command%" to console',
        description: "누가 어떤 명령어를 썼는지 콘솔에 남깁니다."
      },
      {
        code: 'on command:\n  if command is "/op":\n    cancel event\n    send "&c이 명령어는 쓸 수 없습니다" to player',
        description: "위험한 명령어를 막습니다(권한 설정과 함께 쓰세요)."
      }
    ],
    keywords: ["명령어", "command", "로그", "감시", "막기", "cancel"]
  },
  {
    id: "event-explode",
    category: "event",
    title: "on explode:",
    feeling: "무언가가 폭발할 때 발동해요. 폭발을 막거나, 터진 자리에 보상을 줄 때 씁니다.",
    syntax: "on explo(d(e|ing)|sion):",
    examples: [
      {
        code: 'on explode:\n  send "&c폭발이 일어났습니다: %event-block%" to all players',
        description: "폭발 지점을 모두에게 알립니다."
      },
      {
        code: "on explode:\n  cancel event\n  send \"&7이 구역에서는 폭발이 일어나지 않습니다\" to all players",
        description: "폭발 자체를 취소합니다(보호 구역)."
      },
      {
        code: "on explode:\n  if event-entity is a creeper:\n    drop 1 gunpowder at event-location",
        description: "크리퍼가 터진 자리에 화약을 떨어뜨립니다."
      }
    ],
    keywords: ["폭발", "explode", "explosion", "크리퍼", "tnt", "보호"]
  },
  {
    id: "event-target",
    category: "event",
    title: "on target:",
    feeling: "몹이 플레이어를 목표로 삼을 때 발동해요. 몹이 쫓지 못하게 하거나, 목표를 바꿀 때 씁니다.",
    syntax: "on [entity] target:",
    examples: [
      {
        code: 'on target:\n  if event-entity is a zombie:\n    send "&c좀비가 당신을 발견했습니다!" to event-target',
        description: "좀비가 플레이어를 발견하면 알려 줍니다."
      },
      {
        code: "on target:\n  if event-target is in {안전지대::*}:\n    cancel event",
        description: "안전 구역 안에 있는 사람은 목표로 삼지 못하게 합니다."
      },
      {
        code: "on target:\n  if event-entity is a creeper:\n    set target of event-entity to none",
        description: "크리퍼가 추격을 포기하게 합니다."
      }
    ],
    keywords: ["목표", "추격", "target", "몹", "적대", "어그로"]
  },
  {
    id: "event-tame",
    category: "event",
    title: "on tame:",
    feeling: "늑대·고양이 같은 몹을 길들일 때 발동해요. 길들인 주인에게 보상을 주거나 이름을 붙일 때 씁니다.",
    syntax: "on [entity] tam(e|ing):",
    examples: [
      {
        code: 'on tame:\n  send "&a%event-entity%를 길들였습니다!" to player',
        description: "길들인 몹을 알려 줍니다."
      },
      {
        code: 'on tame of wolf:\n  give 5 bone to player',
        description: "늑대를 길들이면 뼈를 보너스로 줍니다."
      },
      {
        code: 'on tame:\n  set name of event-entity to "%player\'s name%의 친구"',
        description: "길들인 몹에게 이름을 붙여 줍니다."
      }
    ],
    keywords: ["길들이기", "tame", "늑대", "고양이", "펫", "이름"]
  },
  {
    id: "event-sneak-toggle",
    category: "event",
    title: "on sneak toggle:",
    feeling: "플레이어가 웅크리기를 켜고 끌 때 발동해요. 웅크린 상태를 조건으로 쓰는 기능을 만들 때 유용합니다.",
    syntax: "on [player] toggl(e|ing) sneak:",
    examples: [
      {
        code: 'on sneak toggle:\n  if player is sneaking:\n    send action bar "&7웅크림" to player',
        description: "웅크리면 액션바에 상태를 보여 줍니다."
      },
      {
        code: 'on sneak toggle:\n  if player is sneaking:\n    set {웅크림::%player\'s uuid%} to true\n  else:\n    set {웅크림::%player\'s uuid%} to false',
        description: "웅크린 상태를 변수에 저장해 둡니다."
      },
      {
        code: 'on sneak toggle:\n  hide player from server list',
        description: "웅크릴 때 서버 목록에서 자신을 숨깁니다(1.19.4+)."
      }
    ],
    keywords: ["웅크리기", "sneak", "숨기", "상태", "toggle"]
  },
  {
    id: "event-sprint-toggle",
    category: "event",
    title: "on sprint toggle:",
    feeling: "플레이어가 달리기를 켜고 끌 때 발동해요. 달리는 동안만 스태미나를 줄이거나 안내를 띄울 때 씁니다.",
    syntax: "on [player] toggl(e|ing) sprint:",
    examples: [
      {
        code: 'on sprint toggle:\n  if player is sprinting:\n    send action bar "&e달리는 중" to player',
        description: "달리기 시작하면 액션바로 알려 줍니다."
      },
      {
        code: "on sprint toggle:\n  if player is sprinting:\n    apply speed 1 to player for 30 seconds",
        description: "달리기를 켜면 잠깐 더 빠르게 해 줍니다."
      },
      {
        code: 'on sprint toggle:\n  if player is sprinting:\n    set {달리기시작::%player\'s uuid%} to now',
        description: "달리기를 시작한 시각을 기록합니다."
      }
    ],
    keywords: ["달리기", "sprint", "속도", "스태미나", "toggle"]
  },
  {
    id: "event-world-change",
    category: "event",
    title: "on world change:",
    feeling: "플레이어가 다른 월드로 이동할 때 발동해요. 월드마다 규칙(인벤토리 초기화·안내)을 다르게 할 때 씁니다.",
    syntax: "on [player] world chang(e|ing):",
    examples: [
      {
        code: 'on world change:\n  send "&e%player\'s world% 월드에 들어왔습니다" to player',
        description: "이동한 월드 이름을 알려 줍니다."
      },
      {
        code: "on world change:\n  if player's world is \"world_the_end\":\n    send title \"&5엔더\" with subtitle \"&7조심하세요\" to player for 3 seconds",
        description: "엔더에 들어오면 타이틀을 띄웁니다."
      },
      {
        code: "on world change:\n  set {이전월드::%player's uuid%} to previous world of player",
        description: "이동하기 전 월드를 저장해 두었다가 돌아갈 때 씁니다."
      }
    ],
    keywords: ["월드 이동", "차원", "world change", "월드", "이동"]
  },
  {
    id: "event-inventory-open",
    category: "event",
    title: "on inventory open:",
    feeling: "상자·화로·GUI 같은 인벤토리가 열릴 때 발동해요. 특정 상자를 못 열게 하거나, 열 때 기록을 남길 때 씁니다.",
    syntax: "on inventory open[ed]:",
    examples: [
      {
        code: 'on inventory open:\n  send "&7%event-inventory%를 열었습니다" to player',
        description: "연 인벤토리 이름을 알려 줍니다."
      },
      {
        code: 'on inventory open:\n  if name of event-inventory is "&c금지된 상자":\n    cancel event',
        description: "이름으로 특정 상자 열기를 막습니다."
      },
      {
        code: "on inventory open:\n  set {마지막상자::%player's uuid%} to location of event-block",
        description: "연 상자의 위치를 기록합니다."
      }
    ],
    keywords: ["인벤토리 열기", "상자", "inventory open", "gui", "열림"]
  },
  {
    id: "event-inventory-close",
    category: "event",
    title: "on inventory close:",
    feeling: "인벤토리를 닫을 때 발동해요. GUI로 정한 값을 저장하거나, 닫을 때 아이템을 정리할 때 씁니다.",
    syntax: "on inventory clos(e|ing):",
    examples: [
      {
        code: 'on inventory close:\n  if name of event-inventory is "&8설정":\n    send "&7설정을 닫았습니다" to player',
        description: "내 GUI를 닫았을 때만 반응합니다."
      },
      {
        code: "on inventory close:\n  if name of event-inventory is \"&8상점\":\n    set {상점마지막::%player's uuid%} to now",
        description: "상점을 닫은 시각을 저장합니다."
      },
      {
        code: 'on inventory close:\n  if name of event-inventory is "&8쓰레기통":\n    clear event-inventory',
        description: "쓰레기통 GUI를 닫으면 내용을 비웁니다."
      }
    ],
    keywords: ["인벤토리 닫기", "닫힘", "inventory close", "gui", "저장"]
  },
  {
    id: "event-tool-change",
    category: "event",
    title: "on tool change:",
    feeling: "플레이어가 손에 든 아이템을 바꿀 때 발동해요. 든 도구에 따라 정보를 보여 주거나, 잘못된 도구를 막을 때 씁니다.",
    syntax: "on [player['s]] (tool|held item) chang(e|ing):",
    examples: [
      {
        code: 'on tool change:\n  send action bar "&e%player\'s tool%" to player',
        description: "바꾼 아이템 이름을 액션바에 보여 줍니다."
      },
      {
        code: 'on tool change:\n  if player\'s tool is a diamond pickaxe:\n    send "&b다이아 곡괭이를 들었습니다" to player',
        description: "특정 도구를 들 때만 알려 줍니다."
      },
      {
        code: 'on tool change:\n  set {든것::%player\'s uuid%} to player\'s tool',
        description: "지금 든 아이템을 변수에 저장합니다."
      }
    ],
    keywords: ["도구", "손 아이템", "tool change", "held item", "장비"]
  },
];
