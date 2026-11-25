import type { SnippetDefinition } from "./snippetTypes";

/**
 * 코어 Skript 스니펫.
 *
 * - `where: "root"` 는 들여쓰기 0 (트리거·설정 자리), `"body"` 는 블록 안에서만 보입니다.
 * - 표기가 버전에 따라 달라지는 것은 `variants` 에 최신 표기부터 넣습니다.
 *   지금 프로젝트의 Skript 버전에 맞는 표기 하나만 제안되고, 다른 버전 표기는 `detail`·설명에 안내로 붙습니다.
 * - `documentation` 은 제자가 읽고 바로 이해할 수 있게 한국어로 씁니다.
 */
export const coreSnippets: SnippetDefinition[] = [
  // ── 이벤트 ────────────────────────────────────────────────────────────
  {
    id: "event-join",
    group: "event",
    where: "root",
    summary: "플레이어 접속",
    order: 10,
    documentation:
      "플레이어가 서버에 들어올 때마다 실행됩니다. `player` 는 방금 접속한 플레이어입니다.\n\n최초 접속에만 반응하려면 `on first join:` 을 쓰세요.",
    variants: [
      { label: "on join:", insert: 'on join:\n  send "&a환영합니다, %player\'s name%님!" to player' }
    ]
  },
  {
    id: "event-first-join",
    group: "event",
    where: "root",
    summary: "최초 접속",
    order: 40,
    documentation:
      "그 플레이어가 서버에 **처음** 들어온 순간 한 번만 실행됩니다. 첫 접속 보상을 줄 때 씁니다.",
    variants: [
      { label: "on first join:", insert: "on first join:\n  give ${1:1} ${2:diamond} to player" }
    ]
  },
  {
    id: "event-quit",
    group: "event",
    where: "root",
    summary: "플레이어 퇴장",
    order: 30,
    documentation:
      "플레이어가 서버에서 나갈 때 실행됩니다. 접속 기록을 저장하거나 퇴장을 알릴 때 씁니다.\n\n`broadcast` 는 남아 있는 모든 플레이어에게 보냅니다.",
    variants: [
      {
        label: "on quit:",
        insert: 'on quit:\n  broadcast "&7%player\'s name%님이 서버를 떠났습니다"'
      }
    ]
  },
  {
    id: "event-death",
    group: "event",
    where: "root",
    summary: "사망",
    order: 50,
    documentation:
      "엔티티가 죽었을 때 실행됩니다. `victim` 은 죽은 쪽, `attacker` 는 공격한 쪽입니다.\n\n플레이어만 골라 처리하려면 `if victim is a player:` 로 먼저 검사하세요.",
    variants: [
      {
        label: "on death:",
        insert:
          'on death:\n  if victim is a player:\n    broadcast "&c%victim\'s name%님이 죽었습니다"'
      }
    ]
  },
  {
    id: "event-damage",
    group: "event",
    where: "root",
    summary: "데미지",
    order: 55,
    documentation:
      "엔티티가 데미지를 받을 때 실행됩니다. `cancel event` 를 쓰면 그 데미지를 막을 수 있습니다.\n\n`damage cause of event` 로 낙하·화염 같은 원인을 구분합니다.",
    variants: [
      {
        label: "on damage:",
        note: "Skript 2.8+ 표기",
        range: { min: "2.8.0" },
        insert:
          "on damage:\n  if damage cause of event is ${1:fall}:\n    cancel event\n    ${0:# 낙하 데미지 무시}"
      },
      {
        label: "on damage:",
        note: "Skript 2.8 미만 표기",
        range: { max: "2.8.0" },
        insert:
          "on damage:\n  if damage cause is ${1:fall}:\n    cancel event\n    ${0:# 낙하 데미지 무시}"
      }
    ]
  },
  {
    id: "event-inventory-click",
    group: "event",
    where: "root",
    summary: "인벤토리 클릭",
    order: 60,
    documentation:
      "플레이어가 인벤토리(상자·GUI) 슬롯을 클릭할 때 실행됩니다.\n\nGUI 라면 `cancel event` 로 아이템이 옮겨지는 기본 동작을 막고, 슬롯 번호로 할 일을 정합니다.",
    variants: [
      {
        label: "on inventory click:",
        insert:
          'on inventory click:\n  cancel event\n  ${0:# 클릭한 슬롯 처리}'
      }
    ]
  },
  {
    id: "event-chat",
    group: "event",
    where: "root",
    summary: "채팅",
    order: 70,
    documentation:
      "플레이어가 채팅을 칠 때 실행됩니다. `message` 는 입력한 내용입니다.\n\n`cancel event` 로 채팅을 막을 수 있어 금지어 필터에 씁니다.",
    variants: [
      {
        label: "on chat:",
        insert:
          'on chat:\n  if message contains "${1:금지어}":\n    cancel event\n    send "&c사용할 수 없는 단어입니다" to player'
      }
    ]
  },
  {
    id: "event-break",
    group: "event",
    where: "root",
    summary: "블록 파괴",
    order: 80,
    documentation:
      "특정 블록을 캤을 때 실행됩니다. `event-block` 은 캔 블록, `player` 는 캔 플레이어입니다.",
    variants: [
      { label: "on break of block:", insert: "on break of ${1:stone}:\n  ${0:# 블록 파괴}" }
    ]
  },
  {
    id: "event-place",
    group: "event",
    where: "root",
    summary: "블록 설치",
    order: 85,
    documentation:
      "특정 블록을 설치했을 때 실행됩니다. 설치를 막으려면 `cancel event` 를 씁니다.",
    variants: [
      { label: "on place of block:", insert: "on place of ${1:stone}:\n  ${0:# 블록 설치}" }
    ]
  },
  {
    id: "event-right-click",
    group: "event",
    where: "root",
    summary: "우클릭 / 아이템 우클릭",
    order: 90,
    documentation:
      "플레이어가 우클릭할 때 실행됩니다. 손에 든 아이템을 구분하려면 `on right click with item:` 을 쓰세요.\n\nSkript 2.6 미만에서는 `on rightclick:` 으로 붙여 썼습니다.",
    variants: [
      {
        label: "on right click:",
        note: "Skript 2.6+ 표기",
        range: { min: "2.6.0" },
        insert: "on right click:\n  ${0:# 우클릭}"
      },
      {
        label: "on rightclick:",
        note: "Skript 2.6 미만 표기",
        range: { max: "2.6.0" },
        insert: "on rightclick:\n  ${0:# 우클릭 (구버전 표기)}"
      }
    ]
  },
  {
    id: "event-right-click-item",
    group: "event",
    where: "root",
    summary: "아이템을 든 채 우클릭",
    order: 95,
    documentation:
      "손에 특정 아이템을 들고 우클릭했을 때만 실행됩니다. `event-item` 은 그 아이템입니다.",
    variants: [
      {
        label: "on right click with item:",
        insert: "on right click with ${1:grass block}:\n  ${0:# 아이템 우클릭}"
      }
    ]
  },
  {
    id: "event-left-click",
    group: "event",
    where: "root",
    summary: "좌클릭",
    order: 100,
    documentation:
      "플레이어가 좌클릭할 때 실행됩니다. 블록을 캐는 이벤트(`on break of`)와는 다릅니다.",
    variants: [
      { label: "on left click:", insert: "on left click:\n  ${0:# 좌클릭}" }
    ]
  },
  {
    id: "event-load",
    group: "event",
    where: "root",
    summary: "스크립트 로드",
    order: 110,
    documentation:
      "스크립트가 서버에 로드될 때 한 번 실행됩니다. 기본값을 만들거나 안내를 준비할 때 씁니다.",
    variants: [{ label: "on load:", insert: "on load:\n  ${0:# 로드될 때 한 번}" }]
  },
  {
    id: "event-unload",
    group: "event",
    where: "root",
    summary: "스크립트 언로드",
    order: 115,
    documentation:
      "스크립트가 서버에서 내려갈 때(`/sk unload`) 한 번 실행됩니다. 저장하지 않은 값을 정리할 때 씁니다.",
    variants: [{ label: "on unload:", insert: "on unload:\n  ${0:# 내려갈 때 한 번}" }]
  },
  {
    id: "event-every-seconds",
    group: "event",
    where: "root",
    summary: "주기 실행 (초)",
    order: 120,
    documentation:
      "지정한 초마다 실행됩니다. 주기가 짧을수록 서버 부하가 커지니, 꼭 필요한 주기로 정하세요.\n\n안에서 `loop all players:` 를 돌리면 매번 모든 플레이어를 순회한다는 점을 기억하세요.",
    variants: [
      { label: "every X seconds:", insert: "every ${1:5} seconds:\n  ${0:# 주기 실행}" }
    ]
  },
  {
    id: "event-every-minute",
    group: "event",
    where: "root",
    summary: "주기 실행 (분)",
    order: 130,
    documentation: "지정한 분마다 실행됩니다. 저장·정산처럼 자주 할 필요 없는 일에 씁니다.",
    variants: [{ label: "every X minutes:", insert: "every ${1:1} minute:\n  ${0:# 1분마다}" }]
  },
  {
    id: "event-every-tick",
    group: "event",
    where: "root",
    summary: "매 틱 실행",
    order: 140,
    documentation:
      "매 틱(1초에 20번) 실행됩니다. 서버에 가장 큰 부하를 주는 트리거이므로 정말 필요할 때만 쓰고, 안에는 가벼운 검사만 두세요.",
    variants: [{ label: "every tick:", insert: "every tick:\n  ${0:# 매 틱 — 꼭 필요할 때만}" }]
  },

  // ── 구조 ──────────────────────────────────────────────────────────────
  {
    id: "command-basic",
    group: "structure",
    where: "root",
    summary: "명령어 + 권한",
    order: 15,
    documentation:
      "`/이름` 명령어를 만듭니다. 실제 동작은 `trigger:` 아래에 씁니다.\n\n`permission:` 은 이 명령어를 쓸 권한 노드이고, `permission message:` 는 권한이 없을 때 보여 줄 문구입니다.",
    variants: [
      {
        label: "command /name:",
        insert:
          'command /${1:hello}:\n  description: ${2:인사를 건넵니다}\n  permission: ${3:skript.command.hello}\n  permission message: &c권한이 없습니다\n  trigger:\n    send "&a안녕하세요, %player\'s name%님!" to player'
      }
    ]
  },
  {
    id: "command-open",
    group: "structure",
    where: "root",
    summary: "누구나 쓰는 명령어",
    order: 25,
    documentation:
      "권한 없이 누구나 쓸 수 있는 명령어입니다. 좌표는 `location(x, y, z, world \"월드이름\")` 로 만듭니다.",
    variants: [
      {
        label: "command (공용)",
        insert:
          'command /${1:spawn}:\n  description: ${2:스폰으로 이동합니다}\n  trigger:\n    teleport player to location(${3:0}, ${4:100}, ${5:0}, world "${6:world}")'
      }
    ]
  },
  {
    id: "function-basic",
    group: "structure",
    where: "root",
    summary: "함수 정의",
    order: 20,
    documentation:
      "자주 쓰는 동작을 이름 붙여 묶습니다. 다른 곳에서 `이름(값)` 으로 부릅니다.\n\n매개변수는 `이름: 타입` 으로 적고, 함수 안에서는 그 이름을 그대로 씁니다.",
    variants: [
      {
        label: "function name():",
        insert: "function ${1:giveReward}(${2:p: player}):\n  ${0:# 함수 본문}"
      }
    ]
  },
  {
    id: "function-return",
    group: "structure",
    where: "root",
    summary: "값을 돌려주는 함수",
    order: 22,
    documentation:
      "`return` 으로 값을 돌려주는 함수입니다. 부른 쪽에서 그 값을 변수에 담아 씁니다.\n\n조건마다 `return` 을 두면 모든 갈래에서 값이 정해지도록 마지막에 기본 반환을 남겨 두세요.",
    variants: [
      {
        label: "function + return",
        insert: "function ${1:isVip}(${2:p: player}):\n  if p has permission \"${3:vip}\":\n    return true\n  return false"
      }
    ]
  },
  {
    id: "options-block",
    group: "structure",
    where: "root",
    summary: "options 설정 블록",
    order: 35,
    documentation:
      "파일 맨 위에서 공통 값을 이름으로 정해 둡니다. 코드에서는 `{@이름}` 으로 씁니다.\n\n색상 코드나 접두사를 한 곳에서 바꿀 수 있어 제자들이 실수를 줄입니다.",
    variants: [
      {
        label: "options:",
        insert: "options:\n  ${1:prefix}: ${2:&6[서버]}\n  ${3:cooldown}: ${4:5}"
      }
    ]
  },
  {
    id: "if-basic",
    group: "structure",
    where: "body",
    summary: "조건문",
    order: 200,
    documentation:
      "조건이 참일 때만 아래 블록을 실행합니다. 여러 조건은 `and` / `or` 로 잇습니다.",
    variants: [{ label: "if:", insert: "if ${1:player is op}:\n  ${0:# 참일 때}" }]
  },
  {
    id: "if-else",
    group: "structure",
    where: "body",
    summary: "조건 + 그 외",
    order: 202,
    documentation:
      "조건이 참이면 위 블록, 거짓이면 `else:` 블록을 실행합니다. 두 갈래 중 하나는 반드시 실행됩니다.",
    variants: [
      { label: "if / else:", insert: "if ${1:player is op}:\n  ${2:# 참}\nelse:\n  ${0:# 거짓}" }
    ]
  },
  {
    id: "if-else-if",
    group: "structure",
    where: "body",
    summary: "여러 조건 나누기",
    order: 204,
    documentation:
      "위에서부터 조건을 검사해 처음 참인 블록만 실행합니다. 구간을 나눌 때 씁니다.\n\n조건은 위에서부터 좁은 쪽을 먼저 두세요.",
    variants: [
      {
        label: "if / else if / else:",
        insert:
          "if ${1:player's health} is less than ${2:4}:\n  ${3:# 위험}\nelse if ${1:player's health} is less than ${4:10}:\n  ${5:# 주의}\nelse:\n  ${0:# 안전}"
      }
    ]
  },
  {
    id: "unless",
    group: "structure",
    where: "body",
    summary: "반대 조건",
    order: 206,
    documentation:
      "조건이 거짓일 때 아래 블록을 실행합니다. `if not` 과 같은 뜻이고, 읽기 쉽게 만들 때 씁니다.",
    variants: [{ label: "unless:", insert: "unless ${1:player is op}:\n  ${0:# 거짓일 때}" }]
  },
  {
    id: "loop-all-players",
    group: "structure",
    where: "body",
    summary: "모든 플레이어 반복",
    order: 210,
    documentation:
      "접속 중인 모든 플레이어를 한 명씩 꺼내 반복합니다. 반복 중 현재 플레이어는 `loop-player` 입니다.\n\n플레이어가 많을수록 비용이 커지니, 매 틱 도는 트리거 안에서는 피하세요.",
    variants: [
      {
        label: "loop all players:",
        insert: "loop all players:\n  send \"&e안내\" to loop-player\n  ${0:# loop-player}"
      }
    ]
  },
  {
    id: "loop-times",
    group: "structure",
    where: "body",
    summary: "N번 반복",
    order: 220,
    documentation: "정한 횟수만큼 반복합니다. 카운트다운이나 반복 지급에 씁니다.",
    variants: [{ label: "loop N times:", insert: "loop ${1:3} times:\n  ${0:# 반복 횟수만큼}" }]
  },
  {
    id: "loop-list",
    group: "structure",
    where: "body",
    summary: "리스트 반복",
    order: 215,
    documentation:
      "`{_목록::*}` 처럼 `::*` 를 붙이면 리스트 전체를 뜻합니다. 반복 중 현재 항목은 `loop-value` 입니다.\n\n항목이 하나씩 들어오므로 안에서 `loop-value` 를 그대로 쓰면 됩니다.",
    variants: [
      {
        label: "loop list:",
        insert: "loop ${1:{_list::*\\}}:\n  send \"&7- %loop-value%\" to player"
      }
    ]
  },
  {
    id: "loop-while",
    group: "structure",
    where: "body",
    summary: "조건 반복",
    order: 230,
    documentation:
      "조건이 참인 동안 계속 반복합니다. 조건이 언젠가 거짓이 되도록 반드시 값을 바꾸고 `wait` 을 넣어 서버가 멈추지 않게 하세요.",
    variants: [
      {
        label: "while:",
        insert:
          "while ${1:{_left\\} is greater than 0}:\n  send action bar \"&e%{_left}%초 남았습니다\" to player\n  remove 1 from {_left\\}\n  wait 1 second"
      }
    ]
  },
  {
    id: "loop-control",
    group: "structure",
    where: "body",
    summary: "반복 제어",
    order: 250,
    documentation:
      "`exit loop` 는 지금 반복문을 즉시 빠져나가고, `continue` 는 이번 항목만 건너뛰고 다음 항목으로 갑니다.",
    variants: [{ label: "exit loop", insert: "exit loop" }]
  },
  {
    id: "loop-continue",
    group: "structure",
    where: "body",
    summary: "이번 반복 건너뛰기",
    order: 255,
    documentation:
      "`continue` 는 이번 항목만 건너뛰고 다음 항목으로 넘어갑니다. `exit loop` 는 반복문 전체를 빠져나갑니다.",
    variants: [{ label: "continue", insert: "continue" }]
  },

  // ── 효과 ──────────────────────────────────────────────────────────────
  {
    id: "send-message",
    group: "effect",
    where: "body",
    summary: "메시지 보내기",
    order: 300,
    documentation:
      "대상에게 채팅 메시지를 보냅니다. 색상 코드는 `&a`, `&c` 처럼 문자열 안에 씁니다.\n\n`%player's health%` 처럼 `% %` 로 값을 끼워 넣을 수 있습니다.",
    variants: [
      { label: "send ... to ...", insert: "send \"${1:&a메시지}\" to ${2:player}" }
    ]
  },
  {
    id: "broadcast",
    group: "effect",
    where: "body",
    summary: "전체 방송",
    order: 310,
    documentation: "접속 중인 모든 플레이어에게 한 번에 보냅니다. 표 전체 공지나 이벤트 시작 알림에 씁니다.\n\n특정 플레이어에게만 보내려면 `send` 를 쓰세요.",
    variants: [{ label: "broadcast", insert: "broadcast \"${1:메시지}\"" }]
  },
  {
    id: "send-action-bar",
    group: "effect",
    where: "body",
    summary: "액션바 메시지",
    order: 315,
    documentation:
      "핫바 위 짧은 줄에 잠깐 보이는 메시지입니다. 채팅을 어지럽히지 않아 상태 표시에 좋습니다.",
    variants: [
      { label: "send action bar", insert: "send action bar \"${1:&e안내}\" to ${2:player}" }
    ]
  },
  {
    id: "set-variable",
    group: "effect",
    where: "body",
    summary: "변수 저장",
    order: 320,
    documentation:
      "`{_이름}` 은 이 트리거 안에서만 사는 지역 변수, `{이름}` 은 서버가 재시작돼도 남는 전역 변수입니다.\n\n잠깐 쓰는 값은 꼭 `{_이름}` 으로 두세요.",
    variants: [{ label: "set variable", insert: "set {_${1:value}} to ${2:0}" }]
  },
  {
    id: "set-global-variable",
    group: "effect",
    where: "body",
    summary: "전역 변수 저장",
    order: 322,
    documentation:
      "서버가 재시작돼도 남는 전역 변수에 값을 저장합니다. 플레이어별 값을 담을 때는 `%player's uuid%` 를 키로 씁니다.\n\n잠깐 쓰는 값이면 `{_이름}` 지역 변수를 쓰세요.",
    variants: [{ label: "set global", insert: "set {${1:coins::%player's uuid%\\}} to ${2:0}" }]
  },
  {
    id: "add-variable",
    group: "effect",
    where: "body",
    summary: "변수에 더하기",
    order: 325,
    documentation:
      "숫자면 계산, 리스트면 항목 추가·제거가 됩니다. 목록에 같은 값을 여러 번 넣을 수 있으니, 중복을 막아야 할 때는 `if {_목록::*} does not contain 값:` 으로 먼저 검사하세요.",
    variants: [{ label: "add to variable", insert: "add ${1:1} to {_${2:count}}" }]
  },
  {
    id: "remove-variable",
    group: "effect",
    where: "body",
    summary: "변수에서 빼기",
    order: 327,
    documentation:
      "숫자면 빼기, 리스트면 그 항목을 삭제합니다. 0 아래로 내려가지 않게 하려면 먼저 값을 검사하세요.",
    variants: [{ label: "remove from variable", insert: "remove ${1:1} from {_${2:count}}" }]
  },
  {
    id: "delete-variable",
    group: "effect",
    where: "body",
    summary: "변수 삭제",
    order: 330,
    documentation:
      "`delete` 는 변수를 지우고, `reset` 은 기본값으로 되돌립니다. 전역 변수를 지울 때 특히 신중하세요.",
    variants: [{ label: "delete variable", insert: "delete {_${1:value}}" }]
  },
  {
    id: "wait",
    group: "effect",
    where: "body",
    summary: "대기",
    order: 340,
    documentation:
      "정한 시간만큼 이 트리거를 멈춥니다. 반복문 안에서 쓰면 반복 전체가 그 지점에서 멈춘다는 점을 기억하세요.",
    variants: [{ label: "wait", insert: "wait ${1:1} ${2:second}" }]
  },
  {
    id: "cancel-event",
    group: "effect",
    where: "body",
    summary: "이벤트 취소",
    order: 350,
    documentation:
      "발생한 이벤트의 원래 게임 동작을 막습니다. 블록 파괴, 데미지, GUI 클릭처럼 취소가 가능한 이벤트에서 씁니다.",
    variants: [{ label: "cancel event", insert: "cancel event" }]
  },
  {
    id: "give-item",
    group: "effect",
    where: "body",
    summary: "아이템 지급",
    order: 355,
    documentation: "대상의 인벤토리에 아이템을 넣습니다. 아이템 이름은 `diamond`, `stone` 처럼 씁니다.",
    variants: [{ label: "give item", insert: "give ${1:1} ${2:diamond} to ${3:player}" }]
  },
  {
    id: "teleport",
    group: "effect",
    where: "body",
    summary: "이동",
    order: 360,
    documentation: "대상을 다른 위치로 옮깁니다. 좌표는 `location(x, y, z, world \"이름\")` 입니다.",
    variants: [
      {
        label: "teleport",
        insert: "teleport ${1:player} to location(${2:0}, ${3:100}, ${4:0}, world \"${5:world}\")"
      }
    ]
  },
  {
    id: "chest-inventory",
    group: "effect",
    where: "body",
    summary: "기본 상자 GUI 열기",
    order: 370,
    documentation:
      "Skript 기본 문법으로 상자 인벤토리를 엽니다. 슬롯을 자유롭게 꾸미려면 확장 `skript-gui` 의 `create a gui` 가 편합니다.\n\n연 뒤의 클릭 처리는 `on inventory click:` 에서 합니다.",
    variants: [
      {
        label: "open chest inventory",
        insert: "open chest inventory with ${1:1} row named \"${2:&8GUI}\" to player"
      }
    ]
  },

  // ── 실전 패턴 ─────────────────────────────────────────────────────────
  {
    id: "pattern-cooldown",
    group: "pattern",
    where: "body",
    summary: "쿨타임",
    order: 400,
    documentation:
      "마지막 사용 시각과 지금 시각의 차이를 재서 쿨타임을 만듭니다. `%player's uuid%` 를 목록 인덱스로 써서 플레이어마다 따로 기록하는 것이 핵심입니다.\n\n`stop` 은 이 트리거를 여기서 끝냅니다. 전역 변수를 쓰므로 서버를 재시작해도 쿨타임이 유지됩니다.",
    variants: [
      {
        label: "쿨타임 패턴",
        insert:
          "set {_now} to now\nif difference between {_now} and {_lastUse::%player's uuid%} is less than ${1:5} seconds:\n  send \"&c잠시 후 다시 사용하세요\" to player\n  stop\nset {_lastUse::%player's uuid%} to {_now}"
      }
    ]
  },
  {
    id: "pattern-permission",
    group: "pattern",
    where: "body",
    summary: "권한 검사",
    order: 410,
    documentation:
      "권한이 있으면 아래를 실행하고, 없으면 안내만 보여 주고 끝냅니다.\n\n권한 노드는 서버 권한 플러그인의 노드 이름과 맞춰야 실제로 동작합니다.",
    variants: [
      {
        label: "권한 검사 패턴",
        insert:
          "if player has permission \"${1:myserver.admin}\":\n  ${2:# 허용}\nelse:\n  send \"&c권한이 없습니다\" to player"
      }
    ]
  },
  {
    id: "pattern-list-map",
    group: "pattern",
    where: "body",
    summary: "플레이어별 리스트 변수",
    order: 420,
    documentation:
      "`{_coins::%player's uuid%}` 처럼 `::` 뒤에 키를 두면 플레이어마다 값을 따로 저장합니다.\n\n이름 대신 uuid 를 쓰는 이유는 닉네임이 바뀌어도 값이 이어지기 때문입니다.",
    variants: [
      {
        label: "플레이어별 값 저장",
        insert:
          "set {_coins::%player's uuid%} to ${1:0}\nadd ${2:1} to {_coins::%player's uuid%}\nsend \"&e보유 코인: %{_coins::%player's uuid%}%\" to player"
      }
    ]
  },
  {
    id: "pattern-per-player-wait",
    group: "pattern",
    where: "body",
    summary: "플레이어마다 따로 기다리기",
    order: 430,
    documentation:
      "반복문 안에서 `wait` 을 쓰면 모든 플레이어가 그 지점에서 같이 멈춥니다.\n\n한 명씩 시간차를 두고 처리하려면 `loop` 대신 플레이어 목록을 복사해 두고, 함수로 넘겨 따로 실행하세요.",
    variants: [
      {
        label: "목록 복사 후 순차 처리",
        insert:
          "set {_targets::*} to all players\nloop {_targets::*}:\n  send \"&e준비 중...\" to loop-value\n  wait ${1:1} second"
      }
    ]
  }
];
