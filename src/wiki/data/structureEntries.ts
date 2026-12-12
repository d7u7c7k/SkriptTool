import type { WikiEntry } from "../types";

/** 구조 — 코드를 담는 틀(command·function·if·loop …). */
export const structureEntries: WikiEntry[] = [
  {
    id: "structure-command",
    category: "structure",
    title: "command /<이름>:",
    feeling: "플레이어가 `/이름`을 쳤을 때 실행되는 블록이에요. `trigger:` 아래에 실제 동작을 씁니다. `permission:`·`description:`·인자(`<player>`)를 붙일 수 있습니다.",
    syntax: "command /<이름> [<인자>]:\n  trigger:\n    <할 일>",
    examples: [
      {
        code: 'command /상점:\n  trigger:\n    send "&6상점을 엽니다" to player',
        description: "가장 단순한 명령어입니다."
      },
      {
        code: 'command /인사:\n  description: 인사를 합니다\n  permission: greet.use\n  trigger:\n    broadcast "&e%player\'s name%님이 인사했습니다"',
        description: "설명과 권한을 붙입니다."
      },
      {
        code: 'command /지급 <player> <number>:\n  trigger:\n    give arg-2 of diamond to arg-1\n    send "&a%arg-1\'s name%님에게 %arg-2%개 지급했습니다" to player',
        description: "인자를 받아 그 사람에게 아이템을 줍니다 (arg-1, arg-2)."
      },
      {
        code: 'command /스폰:\n  trigger:\n    teleport player to location(0.5, 65, 0.5)\n    send "&a스폰으로 이동했습니다" to player',
        description: "명령어로 스폰 이동을 만듭니다."
      }
    ],
    keywords: ["명령어", "command", "커맨드", "trigger", "인자", "permission"]
  },
  {
    id: "structure-function",
    category: "structure",
    title: "function <이름>(<매개변수>):",
    feeling: "자주 쓰는 동작을 이름 붙여 묶어 둡니다. 여러 이벤트에서 같은 코드를 부를 때 한 곳만 고치면 됩니다.",
    syntax: "function <이름>(<매개변수>):\n  <할 일>",
    examples: [
      {
        code: 'function 환영(p: player):\n  send "&a%p\'s name%님 환영합니다" to p',
        description: "플레이어를 받아 인사하는 함수입니다."
      },
      {
        code: "function 코인지급(p: player, amount: number):\n  add amount to {코인::%p's uuid%}\n  send \"&e%amount%코인을 받았습니다\" to p",
        description: "매개변수를 두 개 받습니다."
      },
      {
        code: 'on join:\n  환영(player)\n\nfunction 환영(p: player):\n  send "&a어서 오세요!" to p',
        description: "이벤트에서 함수를 불러 씁니다 (이름(값))."
      }
    ],
    keywords: ["함수", "function", "매개변수", "재사용", "부르기"],
    versionNote:
      "매개변수에 타입을 붙이는 표기(`p: player`)는 최신 Skript 기준입니다. 아주 예전 버전에서는 `function 이름(p):`처럼 타입 없이 씁니다."
  },
  {
    id: "structure-if",
    category: "structure",
    title: "if <조건>:",
    feeling: "조건이 맞을 때만 안쪽 줄을 실행합니다. `else if`로 다음 경우, `else`로 나머지 경우를 받습니다. 들여쓰기가 곧 범위예요.",
    syntax: "if <조건>:\n  <맞을 때>\nelse if <조건>:\n  <다음 경우>\nelse:\n  <나머지>",
    examples: [
      {
        code: 'on join:\n  if player is op:\n    send "&c관리자 모드" to player\n  else:\n    send "&a일반 플레이어" to player',
        description: "두 경우로 나눕니다."
      },
      {
        code: 'on damage:\n  if victim\'s health is less than 5:\n    send "&c위험!" to victim\n  else if victim\'s health is less than 10:\n    send "&e조심하세요" to victim',
        description: "세 단계로 나눠 안내합니다."
      },
      {
        code: 'if {코인::%player\'s uuid%} is greater than or equal to 100:\n  remove 100 from {코인::%player\'s uuid%}\n  give 1 diamond to player\nelse:\n  send "&c코인이 부족합니다" to player',
        description: "살 수 있을 때와 없을 때를 나눕니다."
      }
    ],
    keywords: ["조건문", "if", "else", "분기", "들여쓰기"]
  },
  {
    id: "structure-loop",
    category: "structure",
    title: "loop <대상>:",
    feeling: "같은 일을 여러 번 반복합니다. 모든 플레이어·목록·횟수를 돌 수 있고, 안에서는 `loop-value`·`loop-player`로 지금 차례를 가리킵니다.",
    syntax: "loop <대상>:\n  <반복할 일>",
    examples: [
      {
        code: 'loop all players:\n  send "&e%loop-player\'s name%님 안녕하세요" to player',
        description: "모든 플레이어를 한 명씩 돌며 인사합니다."
      },
      {
        code: 'loop {참가자::*}:\n  send "&7참가자: %loop-value%" to player',
        description: "목록을 하나씩 꺼냅니다."
      },
      {
        code: "loop 5 times:\n  give 1 apple to player",
        description: "정해진 횟수만큼 반복합니다."
      },
      {
        code: "loop all zombies:\n  kill loop-value",
        description: "모든 좀비를 차례로 처리합니다."
      }
    ],
    keywords: ["반복", "loop", "모든 플레이어", "loop-value", "loop-player", "횟수"]
  },
  {
    id: "structure-while",
    category: "structure",
    title: "while <조건>:",
    feeling: "조건이 맞는 동안 계속 반복합니다. 조건이 절대 틀려지지 않으면 서버가 멈추니, 반드시 안에서 조건을 바꿔 주세요.",
    syntax: "while <조건>:\n  <반복할 일>",
    examples: [
      {
        code: 'set {_i} to 1\nwhile {_i} is less than or equal to 5:\n  send "&e%{_i}%" to player\n  add 1 to {_i}',
        description: "1부터 5까지 세며 출력합니다."
      },
      {
        code: 'while {코인::%player\'s uuid%} is greater than or equal to 100:\n  remove 100 from {코인::%player\'s uuid%}\n  give 1 bread to player',
        description: "코인이 100 이상인 동안 계속 교환합니다."
      },
      {
        code: 'set {_tries} to 0\nwhile {_tries} is less than 3:\n  add 1 to {_tries}\n  if chance of 30%:\n    give 1 diamond to player\n    stop',
        description: "최대 3번 시도하고 성공하면 멈춥니다."
      }
    ],
    keywords: ["while", "동안 반복", "무한 루프", "조건 반복", "주의"]
  },
  {
    id: "structure-every",
    category: "structure",
    title: "every <시간>:",
    feeling: "정해진 시간마다 자동으로 실행됩니다. 서버 전체에서 한 번씩 도는 타이머예요. `every tick`은 1초에 20번이라 부하가 큽니다.",
    syntax: "every <시간>:\n  <주기적으로 할 일>",
    examples: [
      {
        code: 'every 1 minute:\n  broadcast "&7[알림] 1분이 지났습니다"',
        description: "1분마다 모두에게 알립니다."
      },
      {
        code: 'every 5 seconds:\n  send action bar "&a서버가 살아 있습니다" to all players',
        description: "5초마다 상태를 띄웁니다."
      },
      {
        code: "every 10 minutes:\n  delete {임시::*}",
        description: "10분마다 임시 값을 정리합니다."
      }
    ],
    keywords: ["주기", "타이머", "every", "매 초", "반복 실행", "부하"]
  },
  {
    id: "structure-options",
    category: "structure",
    title: "options: / {@이름}",
    feeling: "파일 맨 위에 공통 값을 적어 두고 `{@이름}`으로 꺼내 씁니다. 서버 이름·접두사를 한 곳에서 바꿀 수 있어요.",
    syntax: "options:\n  <이름>: <값>\n\n# 쓰는 곳\n{@이름}",
    examples: [
      {
        code: 'options:\n  prefix: &6[서버]\n\non join:\n  send "{@prefix} &a환영합니다" to player',
        description: "접두사를 한 곳에서 정해 씁니다."
      },
      {
        code: 'options:\n  상점이름: &6서버 상점\n\ncommand /상점:\n  trigger:\n    open chest inventory with 3 rows named "{@상점이름}" to player',
        description: "GUI 제목을 옵션으로 뺍니다."
      },
      {
        code: 'options:\n  쿨타임: 5\n\ncommand /힐:\n  trigger:\n    heal player\n    send "&a{@쿨타임}초 뒤 다시 쓰세요" to player',
        description: "숫자도 옵션으로 둘 수 있습니다."
      }
    ],
    keywords: ["옵션", "options", "설정값", "접두사", "공통 값"]
  },
  {
    id: "structure-chance",
    category: "structure",
    title: "chance of <숫자>%:",
    feeling: "적힌 확률로만 안쪽 줄을 실행합니다. 같은 이벤트에 확률 블록을 여러 개 두면 '이 중 하나만' 걸립니다.",
    syntax: "chance of <숫자>%:\n  <당첨일 때 할 일>",
    examples: [
      {
        code: 'on break of diamond ore:\n  chance of 10%:\n    give 1 diamond to player\n    send "&b보너스 다이아!" to player',
        description: "다이아 원석을 캘 때 10% 확률로 하나 더 줍니다."
      },
      {
        code: 'command /뽑기:\n  trigger:\n    chance of 1%:\n      give 1 netherite ingot to player\n    chance of 30%:\n      give 1 diamond to player\n    chance of 69%:\n      give 1 bread to player',
        description: "확률을 나눠 뽑기를 만듭니다."
      },
      {
        code: 'on damage:\n  chance of 20%:\n    damage attacker by 3\n    send "&e반사!" to victim',
        description: "20% 확률로 반사 피해를 줍니다."
      }
    ],
    keywords: ["확률", "chance", "랜덤", "뽑기", "당첨"]
  },
  {
    id: "structure-switch",
    category: "structure",
    title: "switch <값>: / case <값>:",
    feeling: "한 값에 대해 여러 경우를 나란히 적습니다. if/else if를 여러 번 쓰는 대신 깔끔하게 정리됩니다.",
    syntax: "switch <값>:\n  case <값>:\n    <할 일>\n  default:\n    <나머지>",
    examples: [
      {
        code: 'command /메뉴 <text>:\n  trigger:\n    switch arg-1:\n      case "상점":\n        send "&6상점을 엽니다" to player\n      case "설정":\n        send "&7설정을 엽니다" to player\n      default:\n        send "&c알 수 없는 메뉴입니다" to player',
        description: "명령어 인자로 메뉴를 고릅니다."
      },
      {
        code: 'on break:\n  switch event-block:\n    case diamond ore:\n      give 1 diamond to player\n    case emerald ore:\n      give 1 emerald to player\n    default:\n      stop',
        description: "캔 블록에 따라 보상을 나눕니다."
      },
      {
        code: 'switch player\'s gamemode:\n  case creative:\n    send "&b크리에이티브" to player\n  case survival:\n    send "&a서바이벌" to player',
        description: "게임모드로 분기합니다."
      }
    ],
    keywords: ["switch", "case", "분기", "메뉴", "여러 경우"],
    versionNote:
      "Skript 2.10 이상에서 쓸 수 있습니다. 그 아래 버전에서는 같은 뜻을 `if` / `else if`로 적어야 하고, 프로젝트 버전이 낮으면 노란줄로 안내가 뜹니다."
  }
];
