import type { WikiEntry } from "../types";

/** 효과 — 실제로 무언가를 하는 한 줄. */
export const effectEntries: WikiEntry[] = [
  {
    id: "effect-send",
    category: "effect",
    title: "send <메시지> to <대상>",
    feeling: "가장 많이 쓰는 한 줄이에요. 채팅창에 글자를 보냅니다. `to` 뒤에 누구에게 보낼지 꼭 적어야 하고, `&a` 같은 색상 코드를 섞을 수 있어요.",
    syntax: "send <메시지> to <대상>",
    examples: [
      {
        code: 'send "&a안녕하세요!" to player',
        description: "이벤트를 일으킨 플레이어에게 초록색 인사를 보냅니다."
      },
      {
        code: 'send "&e%player\'s name%님 환영합니다" to all players',
        description: "모든 플레이어에게 이름을 넣어 보냅니다."
      },
      {
        code: 'send "&7현재 코인: &6%{코인::%player\'s uuid%}%" to player',
        description: "변수 값을 문장 안에 끼워 보여 줍니다."
      },
      {
        code: 'send "<#ff8800>주황색 글자" to player',
        description: "16진수 색상 코드를 씁니다 (Minecraft 1.16+)."
      }
    ],
    keywords: ["메시지", "보내기", "send", "채팅", "말", "색상", "안내"]
  },
  {
    id: "effect-broadcast",
    category: "effect",
    title: "broadcast <메시지>",
    feeling: "서버의 모든 플레이어에게 한 번에 알립니다. `to all players`를 붙인 `send`와 같은 일을 더 짧게 씁니다.",
    syntax: "broadcast <메시지>",
    examples: [
      {
        code: 'broadcast "&6서버 점검 5분 전입니다"',
        description: "전원에게 점검 안내를 보냅니다."
      },
      {
        code: 'broadcast "&d%player\'s name%님이 접속했습니다"',
        description: "누가 접속했는지 모두에게 알립니다."
      },
      {
        code: 'broadcast "&a[이벤트] 10초 뒤 상자가 열립니다"',
        description: "이벤트 시작을 알립니다."
      }
    ],
    keywords: ["전체 공지", "방송", "broadcast", "모두에게", "공지"]
  },
  {
    id: "effect-give",
    category: "effect",
    title: "give <아이템> to <대상>",
    feeling: "아이템을 줍니다. 개수를 먼저 쓰고 아이템 이름을 쓰는 순서예요. `named`로 이름을 바꾼 아이템도 줄 수 있습니다.",
    syntax: "give <개수> <아이템> to <대상>",
    examples: [
      {
        code: "give 1 diamond to player",
        description: "다이아 1개를 줍니다."
      },
      {
        code: "give 3 bread to player",
        description: "빵 3개를 줍니다."
      },
      {
        code: 'give 1 diamond sword named "&b전설의 검" to player',
        description: "이름을 붙인 검을 줍니다."
      },
      {
        code: "loop 3 times:\n  give 1 apple to player",
        description: "반복문과 함께 쓰면 여러 번 줍니다."
      }
    ],
    keywords: ["아이템 주기", "지급", "give", "다이아", "선물", "named", "이름"]
  },
  {
    id: "effect-remove-item",
    category: "effect",
    title: "remove <아이템> from <대상>",
    feeling: "가지고 있는 아이템을 뺏습니다. 값이 모자라면 그냥 있는 만큼만 빠지므로, 먼저 조건으로 개수를 확인하는 편이 안전합니다.",
    syntax: "remove <개수> <아이템> from <대상>",
    examples: [
      {
        code: "remove 1 diamond from player",
        description: "다이아 1개를 가져갑니다."
      },
      {
        code: "remove all diamonds from player",
        description: "가진 다이아를 전부 가져갑니다."
      },
      {
        code: 'if player\'s inventory contains 3 emerald:\n  remove 3 emerald from player\n  send "&a에메랄드 3개를 냈습니다" to player',
        description: "3개가 있을 때만 빼앗습니다 (상점 결제의 기본형)."
      }
    ],
    keywords: ["아이템 빼기", "회수", "remove", "결제", "차감", "상점"]
  },
  {
    id: "effect-set-var",
    category: "effect",
    title: "set {변수} to <값>",
    feeling: "변수에 값을 담습니다. `{이름}`은 서버가 꺼져도 남고, `{_이름}`은 이 트리거가 끝나면 사라져요.",
    syntax: "set {변수} to <값>",
    examples: [
      {
        code: "set {코인::%player's uuid%} to 100",
        description: "플레이어별 코인을 100으로 맞춥니다."
      },
      {
        code: "set {_loc} to location of player",
        description: "지금 위치를 지역 변수에 잠깐 담아 둡니다."
      },
      {
        code: 'set {_title} to "&6서버 상점"',
        description: "문자열도 그대로 담을 수 있습니다."
      },
      {
        code: "set health of player to 20",
        description: "체력처럼 다른 대상의 값을 바꿀 때도 set을 씁니다."
      }
    ],
    keywords: ["변수", "저장", "set", "값", "지역 변수", "전역 변수"]
  },
  {
    id: "effect-add-var",
    category: "effect",
    title: "add <값> to {변수}",
    feeling: "변수에 값을 더합니다. 숫자면 덧셈, 목록이면 항목 추가가 됩니다. `set`과 달리 기존 값을 살려 둡니다.",
    syntax: "add <값> to {변수}",
    examples: [
      {
        code: "add 10 to {코인::%player's uuid%}",
        description: "코인을 10 더합니다."
      },
      {
        code: "add player to {참가자::*}",
        description: "참가자 목록에 플레이어를 추가합니다."
      },
      {
        code: "add 1 to {_count}",
        description: "반복문 안에서 횟수를 셀 때 씁니다."
      }
    ],
    keywords: ["더하기", "증가", "add", "목록 추가", "카운트", "변수"]
  },
  {
    id: "effect-remove-var",
    category: "effect",
    title: "remove <값> from {변수}",
    feeling: "변수에서 값을 뺍니다. 숫자면 뺄셈, 목록이면 그 항목만 지우기가 됩니다.",
    syntax: "remove <값> from {변수}",
    examples: [
      {
        code: "remove 5 from {코인::%player's uuid%}",
        description: "코인을 5 뺍니다 (500원 상점 결제 등)."
      },
      {
        code: "remove player from {참가자::*}",
        description: "목록에서 그 플레이어만 뺍니다."
      },
      {
        code: 'if {코인::%player\'s uuid%} is greater than or equal to 100:\n  remove 100 from {코인::%player\'s uuid%}\n  give 1 diamond to player',
        description: "돈이 충분할 때만 빼고 아이템을 줍니다."
      }
    ],
    keywords: ["빼기", "감소", "remove", "목록 삭제", "결제", "변수"]
  },
  {
    id: "effect-delete-var",
    category: "effect",
    title: "delete {변수}",
    feeling: "변수 자체를 없앱니다. `{목록::*}`를 지우면 목록이 통째로 비워집니다. 초기화·정리용입니다.",
    syntax: "delete {변수}",
    examples: [
      {
        code: "delete {코인::%player's uuid%}",
        description: "그 플레이어의 코인 기록을 지웁니다."
      },
      {
        code: "delete {참가자::*}",
        description: "목록을 통째로 비웁니다."
      },
      {
        code: "on script load:\n  delete {임시::*}",
        description: "리로드할 때 임시 값을 정리합니다."
      }
    ],
    keywords: ["삭제", "초기화", "delete", "변수 지우기", "목록 비우기"]
  },
  {
    id: "effect-teleport",
    category: "effect",
    title: "teleport <대상> to <위치>",
    feeling: "대상을 다른 곳으로 순간이동시킵니다. 위치는 `location(x, y, z)` 또는 다른 플레이어의 위치로 적습니다.",
    syntax: "teleport <대상> to <위치>",
    examples: [
      {
        code: "teleport player to location(0.5, 65, 0.5)",
        description: "지정한 좌표로 보냅니다."
      },
      {
        code: "loop all players:\n  teleport loop-player to location of player",
        description: "모두를 한 사람 위치로 모읍니다."
      },
      {
        code: "on join:\n  teleport player to {스폰}",
        description: "저장해 둔 스폰 위치로 보냅니다."
      }
    ],
    keywords: ["순간이동", "텔레포트", "teleport", "위치", "location", "스폰"]
  },
  {
    id: "effect-damage",
    category: "effect",
    title: "damage <대상> by <숫자>",
    feeling: "대상에게 데미지를 줍니다. 하트는 2칸이 1이에요. 함정·환경 피해를 직접 만들 때 씁니다.",
    syntax: "damage <대상> by <숫자>",
    examples: [
      {
        code: "damage player by 5",
        description: "플레이어에게 5의 피해를 줍니다."
      },
      {
        code: "on damage:\n  damage attacker by 2",
        description: "때린 사람에게 반사 피해를 줍니다."
      },
      {
        code: "loop all zombies in radius 10 around player:\n  damage loop-value by 10",
        description: "주변 좀비에게 한 번에 피해를 줍니다."
      }
    ],
    keywords: ["데미지", "피해 주기", "damage", "함정", "반사"]
  },
  {
    id: "effect-heal",
    category: "effect",
    title: "heal <대상>",
    feeling: "체력을 최대치까지 채웁니다. '얼마만큼'이 아니라 '가득'이라는 점이 `set health`와 다릅니다.",
    syntax: "heal <대상>",
    examples: [
      {
        code: "heal player",
        description: "플레이어 체력을 가득 채웁니다."
      },
      {
        code: "heal all players",
        description: "모두의 체력을 회복시킵니다."
      },
      {
        code: "on respawn:\n  heal player",
        description: "부활할 때 체력을 채웁니다."
      }
    ],
    keywords: ["회복", "힐", "heal", "체력", "치유"]
  },
  {
    id: "effect-kill",
    category: "effect",
    title: "kill <대상>",
    feeling: "대상을 즉시 죽입니다. 함정·이벤트 연출에 씁니다. 아이템은 일반 사망처럼 떨어집니다.",
    syntax: "kill <대상>",
    examples: [
      {
        code: "kill player",
        description: "플레이어를 죽입니다 (테스트·함정)."
      },
      {
        code: "loop all zombies:\n  kill loop-value",
        description: "모든 좀비를 한 번에 정리합니다."
      },
      {
        code: "on damage:\n  if victim's health is less than 2:\n    kill victim",
        description: "체력이 거의 없으면 확실히 끝냅니다."
      }
    ],
    keywords: ["죽이기", "kill", "처치", "정리", "함정"]
  },
  {
    id: "effect-potion",
    category: "effect",
    title: "apply <포션효과> to <대상> for <시간>",
    feeling: "포션 효과를 붙입니다. 효과 이름 뒤에 세기를 붙이고, `for`로 얼마나 갈지 정합니다.",
    syntax: "apply <포션효과> <세기> to <대상> for <시간>",
    examples: [
      {
        code: "apply speed 1 to player for 10 seconds",
        description: "10초 동안 이동 속도를 올립니다."
      },
      {
        code: "apply regeneration 2 to player for 5 seconds",
        description: "5초 동안 재생 2를 붙입니다."
      },
      {
        code: "apply night vision to all players for 1 minute",
        description: "세기를 생략하면 1단계로 붙습니다."
      },
      {
        code: "apply fire resistance 1 to player for 30 seconds",
        description: "화염 저항으로 용암 구간을 건너게 합니다."
      }
    ],
    keywords: ["포션", "효과", "potion", "물약", "속도", "재생", "야간투시"]
  },
  {
    id: "effect-sound",
    category: "effect",
    title: 'play sound "<소리>" [at <위치>]',
    feeling: "효과음을 냅니다. 어디서 들릴지 `at`으로 정하고, `with volume`·`with pitch`로 크기와 높낮이를 바꿉니다.",
    syntax: 'play sound "<소리 이름>" [with volume <숫자>] [with pitch <숫자>] [at <위치>]',
    examples: [
      {
        code: 'play sound "entity.player.levelup" at player',
        description: "레벨업 소리를 냅니다."
      },
      {
        code: 'play sound "ui.button.click" with volume 1 with pitch 1.2 at player',
        description: "GUI 버튼 느낌의 짧은 소리를 냅니다."
      },
      {
        code: 'play sound "block.anvil.land" at location of player',
        description: "좌표를 직접 넘겨도 됩니다."
      }
    ],
    keywords: ["소리", "효과음", "sound", "재생", "볼륨", "피치"]
  },
  {
    id: "effect-title",
    category: "effect",
    title: "send title <제목> [with subtitle <부제>] to <대상> for <시간>",
    feeling: "화면 한가운데에 큰 글씨를 띄웁니다. 축하·경고·이벤트 시작처럼 눈에 확 들어와야 할 때 씁니다.",
    syntax: "send title <제목> [with subtitle <부제>] to <대상> for <시간>",
    examples: [
      {
        code: 'send title "&6축하합니다" with subtitle "&e레벨 10 달성" to player for 3 seconds',
        description: "제목과 부제를 함께 띄웁니다."
      },
      {
        code: 'send title "&c경고" to player for 1 second',
        description: "부제 없이 짧게 띄웁니다."
      },
      {
        code: 'send title "&e&l보스 등장" with subtitle "&7준비하세요!" to all players for 5 seconds',
        description: "모두에게 동시에 띄웁니다."
      }
    ],
    keywords: ["타이틀", "큰 글씨", "title", "부제", "subtitle", "화면"]
  },
  {
    id: "effect-action-bar",
    category: "effect",
    title: "send action bar <메시지> to <대상>",
    feeling: "인벤토리 위 얇은 줄에 글자를 띄웁니다. 채팅을 지저분하게 하지 않고 상태를 알려 줄 때 좋아요.",
    syntax: "send action bar <메시지> to <대상>",
    examples: [
      {
        code: 'send action bar "&a체력 회복 중..." to player',
        description: "짧은 상태 안내를 띄웁니다."
      },
      {
        code: 'send action bar "&e코인 &6%{코인::%player\'s uuid%}%" to player',
        description: "지금 코인을 계속 보여 줍니다."
      },
      {
        code: 'every 5 seconds:\n  send action bar "&7서버가 살아 있습니다" to all players',
        description: "주기적으로 상태를 띄웁니다."
      }
    ],
    keywords: ["액션바", "action bar", "상태 표시", "인벤토리 위", "안내"]
  },
  {
    id: "effect-execute-command",
    category: "effect",
    title: 'make <대상> execute command "<명령어>"',
    feeling: "다른 사람(또는 콘솔)이 명령어를 친 것처럼 실행합니다. GUI 버튼에서 실제 명령으로 이어 줄 때 씁니다.",
    syntax: 'make <대상> execute command "<명령어>"',
    examples: [
      {
        code: 'make player execute command "/spawn"',
        description: "플레이어가 /spawn을 친 것처럼 실행합니다."
      },
      {
        code: 'make console execute command "/time set day"',
        description: "콘솔 권한으로 실행합니다 (권한 검사 없음)."
      },
      {
        code: 'on inventory click:\n  if index of event-slot is 8:\n    cancel event\n    make player execute command "/spawn"',
        description: "GUI의 8번 칸을 누르면 스폰 명령을 실행합니다."
      }
    ],
    keywords: ["명령어 실행", "execute", "console", "make", "gui 버튼"]
  },
  {
    id: "effect-cancel-event",
    category: "effect",
    title: "cancel event",
    feeling: "지금 일어난 일을 취소합니다. 이벤트 블록 안에서만 의미가 있고, 막을 수 있는 이벤트(캐기·설치·클릭·채팅)에서만 동작해요.",
    syntax: "cancel event",
    examples: [
      {
        code: 'on break:\n  cancel event\n  send "&c여기서는 캘 수 없습니다" to player',
        description: "블록 캐기를 막습니다."
      },
      {
        code: 'on inventory click:\n  if name of event-inventory is "&6상점":\n    cancel event',
        description: "GUI에서 아이템이 빠져나가는 것을 막습니다."
      },
      {
        code: 'on chat:\n  if message contains "금지어":\n    cancel event',
        description: "채팅을 보내지 못하게 합니다."
      }
    ],
    keywords: ["취소", "막기", "cancel event", "금지", "보호"]
  },
  {
    id: "effect-wait",
    category: "effect",
    title: "wait <시간>",
    feeling: "잠깐 멈췄다가 다음 줄로 갑니다. 그 사이에도 그 플레이어의 트리거는 멈춰 있지만 서버는 계속 돌아요. 반복문 안에서 크게 쓰면 부하가 됩니다.",
    syntax: "wait <시간>",
    examples: [
      {
        code: 'wait 1 second\nsend "&e1초 뒤 메시지" to player',
        description: "1초 뒤에 메시지를 보냅니다."
      },
      {
        code: 'send title "&e준비..." to player for 1 second\nwait 2 seconds\nsend title "&a시작!" to player for 1 second',
        description: "카운트다운처럼 순서대로 보여 줍니다."
      },
      {
        code: "wait 5 ticks",
        description: "틱 단위로 아주 짧게 기다립니다 (20틱 = 1초)."
      }
    ],
    keywords: ["기다리기", "대기", "wait", "딜레이", "초", "틱"]
  },
  {
    id: "effect-set-block",
    category: "effect",
    title: "set block at <위치> to <블록>",
    feeling: "세상의 블록을 코드로 바꿉니다. 함정·구조물·미니게임 맵을 만들 때 씁니다.",
    syntax: "set block at <위치> to <블록>",
    examples: [
      {
        code: "set block at location(10, 64, 10) to stone",
        description: "그 좌표의 블록을 돌로 바꿉니다."
      },
      {
        code: "set block at location of player to air",
        description: "플레이어가 서 있는 블록을 없앱니다 (구덩이 함정)."
      },
      {
        code: "set {_b} to block at location(0, 70, 0)\nset block at location(0, 71, 0) to {_b}",
        description: "블록을 읽어 다른 자리에 복사합니다."
      }
    ],
    keywords: ["블록 설치", "블록 바꾸기", "set block", "함정", "맵"]
  },
  {
    id: "effect-open-inventory",
    category: "effect",
    title: "open <인벤토리> to <대상>",
    feeling: "상자 같은 GUI 창을 열어 줍니다. 만든 GUI는 `on inventory click`에서 제목으로 알아보고 처리합니다.",
    syntax: "open <인벤토리> to <대상>",
    examples: [
      {
        code: 'open chest inventory with 3 rows named "&6서버 상점" to player',
        description: "3줄짜리 상점 GUI를 엽니다."
      },
      {
        code: 'open chest inventory with 1 row named "&a보상" to player',
        description: "1줄짜리 작은 창을 엽니다."
      },
      {
        code: 'command /상점:\n  trigger:\n    open chest inventory with 3 rows named "&6서버 상점" to player',
        description: "명령어로 GUI를 엽니다."
      }
    ],
    keywords: ["gui", "인벤토리 열기", "open", "상점", "상자", "창"]
  },
  {
    id: "effect-spawn",
    category: "effect",
    title: "spawn (몹 소환)",
    feeling: "몹이나 엔티티를 원하는 자리에 나타나게 해요. 보스전·이벤트 장치를 만들 때 가장 먼저 쓰는 효과입니다.",
    syntax: "(spawn|summon) <엔티티> [at <위치>]",
    examples: [
      {
        code: "spawn a zombie at location of player",
        description: "플레이어가 있는 자리에 좀비를 소환합니다."
      },
      {
        code: "spawn 3 cows at location(0, 70, 0)",
        description: "좌표를 직접 적어 여러 마리를 소환합니다."
      },
      {
        code: 'set {_boss} to spawn a wither at location(0, 80, 0)\nset name of {_boss} to "&c마왕"',
        description: "소환한 몹을 변수에 담아 이름을 바꿉니다."
      }
    ],
    keywords: ["소환", "spawn", "summon", "몹", "엔티티", "보스"]
  },
  {
    id: "effect-drop",
    category: "effect",
    title: "drop (아이템 떨어뜨리기)",
    feeling: "아이템을 바닥에 떨어뜨려요. 죽은 자리에 보상을 두거나, 상자 대신 아이템을 흩뿌릴 때 씁니다.",
    syntax: "drop <아이템> [at <위치>] [without velocity]",
    examples: [
      {
        code: "drop 1 diamond at location of player",
        description: "플레이어 발밑에 다이아를 떨어뜨립니다."
      },
      {
        code: "drop 3 bread, 2 apple at location(0, 65, 0)",
        description: "여러 아이템을 한 번에 떨어뜨립니다."
      },
      {
        code: "drop 1 diamond at location of player without velocity",
        description: "튀지 않고 조용히 떨어뜨립니다(전시용)."
      }
    ],
    keywords: ["드롭", "떨어뜨리기", "아이템", "drop", "보상"]
  },
  {
    id: "effect-lightning",
    category: "effect",
    title: "strike lightning (번개)",
    feeling: "지정한 자리에 번개를 내리쳐요. 연출이나 함정에 쓰고, `with fire`가 없으니 불은 붙지 않습니다.",
    syntax: "(create|strike) lightning [effect] [at <위치>]",
    examples: [
      {
        code: "strike lightning at location of player",
        description: "플레이어 자리에 번개를 내리칩니다."
      },
      {
        code: 'on death of player:\n  strike lightning at location of victim',
        description: "죽은 자리에 번개 연출을 넣습니다."
      },
      {
        code: "strike lightning at location of target block of player",
        description: "플레이어가 보고 있는 블록에 떨어뜨립니다."
      }
    ],
    keywords: ["번개", "lightning", "연출", "벼락", "효과"]
  },
  {
    id: "effect-push",
    category: "effect",
    title: "push (밀치기)",
    feeling: "엔티티를 원하는 방향으로 밀어내요. 폭발·넉백·점프대 같은 움직임을 코드로 만들 때 씁니다.",
    syntax: "(push|thrust|pull) <엔티티> [along] <방향> [[at] speed <숫자>]",
    examples: [
      {
        code: "push player upwards at speed 1.5",
        description: "플레이어를 위로 띄웁니다."
      },
      {
        code: "push player in direction of player's facing at speed 2",
        description: "보는 방향으로 밀어냅니다."
      },
      {
        code: "pull player towards location(0, 65, 0) at speed 1",
        description: "특정 좌표 쪽으로 끌어당깁니다."
      }
    ],
    keywords: ["밀치기", "push", "pull", "넉백", "점프대", "움직임"]
  },
  {
    id: "effect-kick",
    category: "effect",
    title: "kick (추방)",
    feeling: "플레이어를 서버 접속만 끊어요. 밴과 달리 다시 들어올 수 있지만, 지금은 내보냅니다.",
    syntax: "kick <플레이어> [by reason of <이유>]",
    examples: [
      {
        code: 'kick player by reason of "잠시 점검이 있습니다"',
        description: "이유를 남기고 내보냅니다."
      },
      {
        code: 'command /경고:\n  trigger:\n    kick player by reason of "&c규칙 위반으로 내보냈습니다"',
        description: "명령어로 추방합니다."
      },
      {
        code: 'on chat:\n  if message contains "도배":\n    cancel event\n    kick player by reason of "도배 금지"',
        description: "도배하면 채팅을 막고 내보냅니다."
      }
    ],
    keywords: ["추방", "강퇴", "kick", "내보내기", "규칙"]
  },
  {
    id: "effect-ban",
    category: "effect",
    title: "ban (차단)",
    feeling: "플레이어를 서버에서 차단해요. 이유와 기간을 함께 적을 수 있고, 오프라인 플레이어 이름에도 쓸 수 있습니다.",
    syntax: "ban [and kick] <플레이어/이름> [by reason of <이유>] [for <기간>]",
    examples: [
      {
        code: 'ban player by reason of "핵 사용"',
        description: "이유를 적어 차단합니다."
      },
      {
        code: 'ban "Steve" by reason of "도배" for 1 day',
        description: "이름으로 오프라인 플레이어를 하루 차단합니다."
      },
      {
        code: 'command /차단 <player>:\n  permission: server.ban\n  trigger:\n    ban arg-1 by reason of "관리자 결정"',
        description: "관리자 명령어로 차단합니다."
      }
    ],
    keywords: ["차단", "밴", "ban", "제재", "기간", "관리자"],
    versionNote: "기간을 붙이는 표기는 최근 Skript에서 정리되었습니다. 아주 오래된 버전이라면 빌드 오류가 나는지 확인하세요."
  },
  {
    id: "effect-clear-inventory",
    category: "effect",
    title: "clear (인벤토리 비우기)",
    feeling: "인벤토리에서 아이템을 지워요. 특정 아이템만 골라 지우거나, 통째로 비울 때 씁니다.",
    syntax: "remove all <아이템> from <인벤토리>",
    examples: [
      {
        code: "remove all diamonds from player's inventory",
        description: "인벤토리의 다이아만 지웁니다."
      },
      {
        code: "remove all items from player's inventory",
        description: "인벤토리를 통째로 비웁니다."
      },
      {
        code: "on death of player:\n  remove all items from victim's inventory",
        description: "죽을 때 아이템이 떨어지지 않게 미리 지웁니다."
      }
    ],
    keywords: ["비우기", "지우기", "clear", "remove all", "인벤토리", "아이템 삭제"]
  },
  {
    id: "effect-stop-sound",
    category: "effect",
    title: "stop sound (소리 멈추기)",
    feeling: "재생 중인 소리를 멈춰요. 배경 음악을 끄거나, 잘못 재생한 소리를 되돌릴 때 씁니다.",
    syntax: "stop (all sounds|sound <이름>) [in <카테고리>] [for <플레이어>]",
    examples: [
      {
        code: "stop all sounds for player",
        description: "플레이어에게 들리는 소리를 모두 멈춥니다."
      },
      {
        code: "stop sound \"music.game\" for player",
        description: "배경 음악만 멈춥니다."
      },
      {
        code: "stop all sounds in music for all players",
        description: "모두의 음악 카테고리 소리를 끕니다."
      }
    ],
    keywords: ["소리", "멈추기", "stop sound", "음악", "sound"]
  },
  {
    id: "effect-hide-server-list",
    category: "effect",
    title: "hide player from server list",
    feeling: "탭 목록(서버 접속자 목록)에서 플레이어를 숨겨요. 관전자·비밀 작전처럼 이름을 감출 때 씁니다.",
    syntax: "hide <플레이어> (in|from) [the] server list",
    examples: [
      {
        code: "hide player from server list",
        description: "자신을 서버 목록에서 숨깁니다."
      },
      {
        code: "on join:\n  if player is op:\n    hide player from server list",
        description: "관리자가 접속하면 목록에서 숨깁니다."
      },
      {
        code: "on quit:\n  loop all players:\n    hide loop-player from server list",
        description: "모두를 목록에서 숨깁니다(이벤트용)."
      }
    ],
    keywords: ["숨기기", "탭 목록", "server list", "hide", "관전자"],
    versionNote: "1.19.4 이상에서 확실히 동작합니다. 그 아래 버전에서는 목록 표시가 서버 구현에 따라 달라질 수 있습니다."
  },
  {
    id: "effect-apply-potion",
    category: "effect",
    title: "apply potion effect (물약 효과 주기)",
    feeling: "플레이어나 몹에게 물약 효과를 걸어요. `apply 속도 2 to player for 30 seconds`처럼 읽히듯이 씁니다.",
    syntax: "apply <물약 효과> to <엔티티> [for <기간>]",
    examples: [
      {
        code: "apply speed 2 to player for 30 seconds",
        description: "30초 동안 속도 II를 줍니다."
      },
      {
        code: "apply regeneration 1 to player for 10 seconds",
        description: "재생 효과를 10초 겁니다."
      },
      {
        code: "on consume of golden apple:\n  apply absorption 2 to player for 1 minute",
        description: "황금 사과를 먹으면 추가 흡수 체력을 줍니다."
      }
    ],
    keywords: ["물약", "효과", "apply", "potion effect", "버프", "속도"]
  },
  {
    id: "effect-explosion",
    category: "effect",
    title: "create explosion (폭발 만들기)",
    feeling: "원하는 자리에 폭발을 일으켜요. 세기(force)로 크기를 정하고, `with fire`를 붙이면 불이 붙습니다.",
    syntax: "create explosion (of|with) force <숫자> [at <위치>] [with fire]",
    examples: [
      {
        code: "create explosion of force 2 at location of player",
        description: "플레이어 자리에 세기 2의 폭발을 만듭니다."
      },
      {
        code: "create explosion with force 1 at location of target block of player",
        description: "보고 있는 블록에 작은 폭발을 일으킵니다."
      },
      {
        code: "on death of creeper:\n  create explosion of force 4 at location of victim with fire",
        description: "크리퍼가 죽으면 불 붙는 폭발을 남깁니다."
      }
    ],
    keywords: ["폭발", "explosion", "force", "tnt", "연출", "불"]
  },
  {
    id: "effect-set-slot",
    category: "effect",
    title: "set slot (칸에 아이템 넣기)",
    feeling: "인벤토리의 특정 칸에 아이템을 넣어요. 상점·보상 창·메뉴 GUI를 만들 때 한 칸씩 채웁니다.",
    syntax: "set slot <칸 번호> of <인벤토리> to <아이템>",
    examples: [
      {
        code: 'set slot 0 of player\'s inventory to diamond named "&b보상"',
        description: "인벤토리 첫 칸(0번)에 이름 붙은 다이아를 넣습니다."
      },
      {
        code: "set slot 4 of {_shop} to 1 bread",
        description: "직접 만든 인벤토리 가운데 칸에 빵을 넣습니다."
      },
      {
        code: "set slot 8 of event-inventory to barrier named \"&c닫기\"",
        description: "GUI 마지막 칸에 닫기 버튼을 넣습니다."
      }
    ],
    keywords: ["칸", "슬롯", "set slot", "gui", "인벤토리", "아이템"]
  },
  {
    id: "effect-dispatch-command",
    category: "effect",
    title: "execute command (명령어 실행)",
    feeling: "콘솔이나 다른 플레이어의 이름으로 명령어를 실행해요. 다른 플러그인의 명령어를 코드에서 부를 때 씁니다.",
    syntax: "execute [the] command[s] <명령어> [by <실행자>]",
    examples: [
      {
        code: 'execute command "/give Steve diamond 1"',
        description: "콘솔 권한으로 명령어를 실행합니다."
      },
      {
        code: 'execute command "/spawn" by player',
        description: "플레이어가 실행한 것처럼 명령어를 부릅니다."
      },
      {
        code: 'on consume of golden apple:\n  execute command "/effect give %player\'s name% speed 30 1" by console',
        description: "다른 플러그인 명령어를 코드에서 실행합니다."
      }
    ],
    keywords: ["명령어 실행", "execute command", "console", "dispatch", "플러그인"],
    versionNote: "예전 표기 `make player execute command \"/spawn\"`도 계속 동작하지만, 최신 Skript는 `execute command ... by player` 쪽을 권합니다."
  },
  {
    id: "effect-play-sound",
    category: "effect",
    title: "play sound (소리 재생)",
    feeling: "소리를 들려줘요. 누구에게·어디서·얼마나 크게 들릴지까지 한 줄로 정할 수 있습니다.",
    syntax: "play sound <이름> [with volume <숫자>] [and pitch <숫자>] [at/to <대상>]",
    examples: [
      {
        code: 'play sound "entity.experience_orb.pickup" to player',
        description: "플레이어에게 경험치 획득 소리를 들려줍니다."
      },
      {
        code: 'play sound "block.note_block.pling" with volume 0.5 and pitch 1.5 to player',
        description: "크기와 음높이를 조절합니다."
      },
      {
        code: 'on join:\n  play sound "ui.toast.challenge_complete" to player',
        description: "접속할 때 축하 소리를 냅니다."
      }
    ],
    keywords: ["소리", "재생", "play sound", "음악", "효과음", "volume"]
  },
  {
    id: "effect-close-inventory",
    category: "effect",
    title: "close inventory (인벤토리 닫기)",
    feeling: "열려 있는 인벤토리·GUI를 닫아요. 클릭 처리 뒤 창을 닫거나, 강제로 화면을 정리할 때 씁니다.",
    syntax: "close <플레이어>'[s] inventory [view]",
    examples: [
      {
        code: "close player's inventory",
        description: "플레이어가 열고 있는 창을 닫습니다."
      },
      {
        code: "on inventory click:\n  if name of event-inventory is \"&8상점\":\n    close player's inventory",
        description: "상점 GUI를 클릭하면 닫습니다."
      },
      {
        code: "on join:\n  close player's inventory",
        description: "접속 직후 남아 있는 창을 정리합니다."
      }
    ],
    keywords: ["닫기", "close", "inventory", "gui", "창"]
  },
  {
    id: "effect-feed",
    category: "effect",
    title: "feed (배부르게 하기)",
    feeling: "플레이어의 배고픔을 채워요. 회복 구역·보상·이벤트에서 체력 대신 배고픔을 다룰 때 씁니다.",
    syntax: "feed [the] <플레이어> [by <숫자>]",
    examples: [
      {
        code: "feed player",
        description: "배고픔을 가득 채웁니다."
      },
      {
        code: "feed player by 4",
        description: "배고픔을 4만큼 채웁니다."
      },
      {
        code: "on consume of cooked beef:\n  feed player by 2",
        description: "구운 소고기를 먹으면 배고픔을 더 채워 줍니다."
      }
    ],
    keywords: ["배고픔", "포만감", "feed", "음식", "회복"]
  },
  {
    id: "effect-ignite",
    category: "effect",
    title: "ignite (불 붙이기)",
    feeling: "엔티티나 몹에게 불을 붙여요. 함정·저주·연출에 쓰고, 기간을 정하면 그만큼 타다 꺼집니다.",
    syntax: "(ignite|set fire to) <엔티티> [for <기간>]",
    examples: [
      {
        code: "ignite player for 5 seconds",
        description: "플레이어에게 5초 동안 불을 붙입니다."
      },
      {
        code: "on damage of player:\n  if attacker is a blaze:\n    ignite victim for 3 seconds",
        description: "블레이즈에게 맞으면 불이 붙습니다."
      },
      {
        code: "ignite event-entity for 10 seconds",
        description: "이벤트 대상에게 불을 붙입니다."
      }
    ],
    keywords: ["불", "점화", "ignite", "화염", "함정"]
  },
  {
    id: "effect-make-say",
    category: "effect",
    title: "make player say (대신 말하기)",
    feeling: "플레이어가 채팅을 친 것처럼 말하게 해요. 연출·퀴즈·NPC 대사처럼 보이게 할 때 씁니다.",
    syntax: "make <플레이어> (say|send [the] message[s]) <글>",
    examples: [
      {
        code: 'make player say "안녕하세요!"',
        description: "플레이어 이름으로 채팅을 보냅니다."
      },
      {
        code: 'make player say "&e퀴즈: 1+1은?"',
        description: "색을 넣어 대사처럼 보이게 합니다."
      },
      {
        code: 'on join:\n  make player say "다녀왔습니다"',
        description: "접속하면 인사하는 것처럼 보이게 합니다."
      }
    ],
    keywords: ["말하기", "대신", "say", "채팅", "연출", "npc"]
  },
];
