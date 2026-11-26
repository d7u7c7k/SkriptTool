/**
 * 캠페인 튜토리얼 미션 데이터.
 *
 * 콜 오브 듀티의 싱글 캠페인처럼, 미션 → 스텝 순서로 목표를 주고
 * 학생이 직접 쓴 코드를 검사해 통과하면 다음 스텝을 엽니다.
 * 코드를 대신 만들어 주는 기능은 없습니다.
 */
import {
  blockHas,
  buildValidation,
  check,
  countInCode,
  findBlock,
  findBlocks,
  findCommand,
  findStringLiteral,
  hasLine,
  readLines,
  type TutorialValidation
} from "./validate";

export type TutorialStep = {
  /** "1-1" 형태의 스텝 id (진행도 저장 키) */
  id: string;
  title: string;
  /** 이 스텝에서 달성할 한 줄 목표 */
  goal: string;
  /** 핵심 개념 설명 (문단 단위) */
  concepts: string[];
  hints: string[];
  /** 처음 열었을 때 들어 있는 코드 */
  starter: string;
  /** 통과 후에만 보여 주는 참고 정답 */
  solution: string;
  validate: (code: string) => TutorialValidation;
};

export type TutorialMission = {
  id: string;
  number: number;
  title: string;
  tagline: string;
  steps: TutorialStep[];
};

const SEND_TO_PLAYER = /^send\s+"(?:\\.|[^"\\])*"\s+to\s+player\b/i;

export const tutorialMissions: TutorialMission[] = [
  {
    id: "mission-1",
    number: 1,
    title: "입장 메시지 변경하기",
    tagline: "서버에 들어온 플레이어에게 말을 거는 첫 스크립트",
    steps: [
      {
        id: "1-1",
        title: "on join 이벤트",
        goal: "플레이어가 서버에 들어오는 순간을 잡는 이벤트를 직접 쓴다.",
        concepts: [
          "Skript는 \"무엇이 일어났을 때\" 시작합니다. 그 '무엇'이 이벤트이고, `on join:`은 플레이어가 서버에 접속했을 때를 뜻합니다.",
          "이벤트 이름 뒤에는 반드시 콜론(`:`)을 붙이고, 그 아래 실행할 코드는 두 칸 들여쓰기로 적습니다. 들여쓰기가 없으면 Skript는 그 줄을 이벤트 밖의 코드로 읽습니다.",
          "이벤트 블록 안에서는 `player`가 방금 접속한 그 플레이어를 가리킵니다. 지금은 비어 있는 블록을 만들고, 다음 스텝에서 메시지를 넣습니다."
        ],
        hints: [
          "맨 앞에 `on join:` 한 줄을 쓰세요. 앞에 공백이 있으면 이벤트로 인식되지 않습니다.",
          "블록 안에는 아직 아무것도 없어도 통과합니다. 일단 `# 여기에 메시지` 같은 주석 한 줄을 넣어 두면 들여쓰기를 확인하기 좋습니다.",
          "들여쓰기는 스페이스 두 칸을 씁니다. 탭을 섞으면 나중에 오류를 찾기 어려워집니다."
        ],
        starter: "# 1-1. 플레이어가 들어왔을 때 실행될 이벤트를 직접 써 보세요.\n",
        solution: 'on join:\n  # 다음 스텝에서 이 자리에 메시지를 넣습니다.\n  send "환영합니다!" to player',
        validate: (code) => {
          const block = findBlock(code, /^on join\s*:\s*$/i);
          return buildValidation([
            check(
              "event",
              "on join 이벤트를 맨 앞에서 열었다",
              Boolean(block),
              "`on join:`을 들여쓰기 없이 한 줄로 쓰세요. 이벤트 이름 뒤의 콜론도 필요합니다."
            ),
            check(
              "body",
              "이벤트 블록 안에 실행할 줄이 있다",
              Boolean(block && block.body.length > 0),
              "`on join:` 다음 줄을 두 칸 들여쓰고 실행할 내용을 적으세요."
            )
          ]);
        }
      },
      {
        id: "1-2",
        title: "join message 변경",
        goal: "접속한 플레이어에게 원하는 문구를 보낸다.",
        concepts: [
          "메시지를 보내는 문법은 `send \"보낼 문구\" to player`입니다. 문구는 반드시 큰따옴표로 감쌉니다.",
          "문구 안에서 `%player%`는 플레이어 이름으로 바뀝니다. 이렇게 %로 감싼 값을 넣으면 같은 코드로도 사람마다 다른 메시지를 보낼 수 있습니다.",
          "색은 `&a`처럼 &와 글자로 넣습니다. `&a`는 연두색, `&c`는 빨간색, `&6`은 금색입니다. 문구 끝에 `&` 코드를 넣으면 그 뒤 글자부터 색이 바뀝니다."
        ],
        hints: [
          "`send \"&a환영합니다, %player%님!\" to player` 처럼 한 줄로 쓸 수 있습니다.",
          "`to player`를 빼면 보낼 대상이 없어 실행되지 않습니다.",
          "이벤트 블록 안(두 칸 들여쓰기)에 있어야 접속한 그 플레이어에게 갑니다."
        ],
        starter:
          'on join:\n  # 1-2. 아래 send 줄의 문구를 내 서버에 맞게 바꿔 보세요.\n  send "" to player\n',
        solution: 'on join:\n  send "&a환영합니다, %player%님! &7즐거운 시간 보내세요." to player',
        validate: (code) => {
          const block = findBlock(code, /^on join\s*:\s*$/i);
          const sendLine = block?.body.find((line) => SEND_TO_PLAYER.test(line.text));
          const message = sendLine ? findStringLiteral(sendLine.text) : null;
          const decorated = Boolean(message && (/%\s*player(?:'s name)?\s*%/i.test(message) || /&[0-9a-fk-or]/i.test(message)));
          return buildValidation([
            check(
              "event",
              "on join 이벤트 블록이 있다",
              Boolean(block),
              "1-1에서 만든 `on join:` 이벤트가 있어야 합니다."
            ),
            check(
              "send",
              "블록 안에서 send \"...\" to player 로 보낸다",
              Boolean(sendLine),
              "`send \"문구\" to player` 형태로 한 줄을 쓰세요. 문구는 큰따옴표로 감싸야 합니다."
            ),
            check(
              "decorate",
              "문구에 플레이어 이름(%player%)이나 색 코드(&a)를 넣었다",
              decorated,
              "예: `\"&a환영합니다, %player%님!\"` 처럼 이름이나 색 코드를 하나 이상 넣어 보세요."
            )
          ]);
        }
      }
    ]
  },
  {
    id: "mission-2",
    number: 2,
    title: "상점 만들기",
    tagline: "명령어로 열리고, 클릭으로 동작하는 인벤토리 상점",
    steps: [
      {
        id: "2-1",
        title: "상점을 언제 열까 — event와 command",
        goal: "플레이어가 /상점을 입력했을 때 열리는 명령어 블록을 만든다.",
        concepts: [
          "1미션의 `on join`은 이벤트입니다. 서버에서 무언가 일어나면 Skript가 알아서 실행합니다. 반대로 명령어는 플레이어가 직접 부를 때만 실행됩니다.",
          "명령어는 `command /상점:`으로 시작하고, 그 안에 `trigger:` 블록을 둡니다. 실제로 실행될 코드는 trigger 안에 씁니다.",
          "trigger 안에서도 `player`는 명령어를 입력한 플레이어입니다. 상점은 보통 이 플레이어에게 인벤토리를 열어 주는 식으로 만듭니다."
        ],
        hints: [
          "`command /상점:` 다음 줄을 두 칸 들여쓰고 `trigger:`를 씁니다.",
          "trigger 안의 코드는 네 칸 들여쓰기입니다(명령어 블록 2칸 + trigger 2칸).",
          "지금은 아무 실행 줄이나 한 줄 넣으면 통과합니다. 다음 스텝에서 인벤토리를 엽니다."
        ],
        starter: "# 2-1. /상점 명령어와 trigger 블록을 직접 만들어 보세요.\n",
        solution: 'command /상점:\n  trigger:\n    send "&6상점을 엽니다..." to player',
        validate: (code) => {
          const command = findCommand(code, "상점");
          return buildValidation([
            check(
              "command",
              "command /상점: 으로 명령어를 만들었다",
              Boolean(command),
              "맨 앞에 `command /상점:`을 쓰세요. 이름과 콜론 사이에 공백이 없어야 합니다."
            ),
            check(
              "trigger",
              "trigger: 블록을 열었다",
              Boolean(command?.trigger),
              "명령어 블록 안(두 칸 들여쓰기)에 `trigger:`를 쓰세요."
            ),
            check(
              "body",
              "trigger 안에 실행할 줄이 있다",
              Boolean(command?.trigger && command.trigger.body.length > 0),
              "`trigger:` 아래를 네 칸 들여쓰고 실행할 내용을 적으세요."
            )
          ]);
        }
      },
      {
        id: "2-2",
        title: "원하는 이름·줄 수의 인벤토리 열기",
        goal: "/상점을 입력하면 3줄짜리 \"상점\" 인벤토리가 열리게 한다.",
        concepts: [
          "Skript 기본 문법으로 상자 인벤토리를 엽니다: `open chest inventory with 3 rows named \"상점\" to player`.",
          "`rows`는 1~6까지 쓸 수 있고, 한 줄에 9칸이 있습니다. 3줄이면 27칸입니다.",
          "`named`는 인벤토리 위에 뜨는 제목입니다. 이 이름은 나중에 클릭 이벤트에서 '이 상점인지'를 구분하는 데 그대로 쓰입니다. 확장 `skript-gui`를 설치했다면 `create a gui with 3 rows named \"상점\":` + `open {_gui} to player` 로도 같은 일을 할 수 있습니다."
        ],
        hints: [
          "`open chest inventory with 3 rows named \"상점\" to player` 한 줄이면 됩니다.",
          "`row`가 아니라 `rows`입니다. 숫자가 1이면 `row`도 되지만, 3줄이므로 `rows`를 씁니다.",
          "이 줄은 `trigger:` 아래(네 칸 들여쓰기)에 있어야 /상점을 쳤을 때 실행됩니다."
        ],
        starter:
          'command /상점:\n  trigger:\n    # 2-2. 3줄짜리 "상점" 인벤토리를 플레이어에게 열어 보세요.\n',
        solution: 'command /상점:\n  trigger:\n    open chest inventory with 3 rows named "상점" to player',
        validate: (code) => {
          const command = findCommand(code, "상점");
          const body = command?.trigger?.body ?? [];
          const openLine = body.find((line) => /^open\s+chest\s+inventory\b/i.test(line.text));
          const openGeneric = body.find((line) => /^open\s+\{[^}]+\}\s+to\s+player\b/i.test(line.text));
          const guiLine = body.find((line) => /^create\s+a\s+gui\s+with\s+/i.test(line.text));
          const rowsSource = openLine?.text ?? guiLine?.text ?? "";
          const rowsMatch = /with\s+(\d+)\s+rows?\b/i.exec(rowsSource);
          const rows = rowsMatch ? Number(rowsMatch[1]) : Number.NaN;
          const nameSource = openLine?.text ?? guiLine?.text ?? "";
          const nameMatch = /named\s+"((?:\\.|[^"\\])*)"/i.exec(nameSource);
          const opened = Boolean(openLine || openGeneric || guiLine);
          return buildValidation([
            check(
              "open",
              "상점 명령어의 trigger 안에서 인벤토리를 연다",
              opened,
              "`trigger:` 아래에 `open chest inventory with 3 rows named \"상점\" to player`를 쓰세요."
            ),
            check("rows", "3줄짜리 인벤토리를 골랐다", rows === 3, "`with 3 rows`라고 숫자 3을 넣으세요."),
            check(
              "name",
              "인벤토리에 비어 있지 않은 이름을 붙였다",
              Boolean(nameMatch && nameMatch[1].trim()),
              "`named \"상점\"`처럼 이름을 큰따옴표로 감싸 넣으세요."
            ),
            check(
              "target",
              "플레이어에게 열었다",
              hasLine(body, /to\s+player\b/i),
              "`to player`를 붙여야 명령어를 친 그 플레이어에게 열립니다."
            )
          ]);
        }
      },
      {
        id: "2-3",
        title: "클릭·슬롯·아이템 감지",
        goal: "상점 칸을 눌렀을 때만 반응하고, 아이템이 빠져나가지 않게 막는다.",
        concepts: [
          "인벤토리 클릭은 `on inventory click:` 이벤트로 잡습니다. 이 이벤트는 모든 인벤토리 클릭에서 실행되므로, 먼저 이름으로 우리 상점인지 확인합니다: `if name of event-inventory is \"상점\":`.",
          "어느 칸을 눌렀는지는 `event-slot`으로 알 수 있습니다. 슬롯 번호는 0부터 시작해 왼쪽 위에서 오른쪽으로 셉니다. 그 칸의 아이템은 `event-item`입니다.",
          "아무것도 하지 않으면 클릭한 아이템이 커서로 옮겨집니다. `cancel event`를 쓰면 그 기본 동작을 취소해서, 상점 아이템을 꺼내 갈 수 없게 됩니다."
        ],
        hints: [
          "`on inventory click:` 아래에서 `if name of event-inventory is \"상점\":`로 한 번 감싸세요.",
          "슬롯 검사는 `if event-slot is 0:` 처럼, 아이템 검사는 `if event-item is diamond:` 처럼 씁니다.",
          "`cancel event`는 이름 검사 블록 안에 두어야 다른 인벤토리 클릭을 막지 않습니다."
        ],
        starter:
          "# 2-3. 상점 클릭을 처리하는 이벤트를 직접 써 보세요.\n# 힌트: on inventory click: → 이름 확인 → 슬롯/아이템 확인 → cancel event\n",
        solution:
          'on inventory click:\n  if name of event-inventory is "상점":\n    cancel event\n    if event-slot is 0:\n      if event-item is diamond:\n        send "&a다이아몬드 1개를 샀습니다." to player',
        validate: (code) => {
          const block = findBlock(code, /^on inventory click\s*:\s*$/i);
          const body = block?.body ?? [];
          return buildValidation([
            check(
              "event",
              "on inventory click 이벤트를 썼다",
              Boolean(block),
              "맨 앞에 `on inventory click:`을 쓰세요."
            ),
            check(
              "name",
              "어느 인벤토리인지 이름으로 확인했다",
              blockHas(block, /name of event-inventory is/i) || blockHas(block, /event-inventory's name is/i),
              '`if name of event-inventory is "상점":`로 우리 상점만 처리하게 하세요.'
            ),
            check(
              "slot",
              "슬롯 번호로 어느 칸인지 확인했다",
              blockHas(block, /(event-slot|clicked slot|index of event-slot)\b.*\bis\b/i),
              "`if event-slot is 0:`처럼 칸 번호를 비교하세요."
            ),
            check(
              "item",
              "그 칸의 아이템을 확인했다",
              blockHas(block, /event-item\b.*\bis\b/i),
              "`if event-item is diamond:`처럼 아이템을 비교하세요."
            ),
            check(
              "cancel",
              "cancel event 로 아이템이 빠져나가지 않게 막았다",
              hasLine(body, /^cancel event$/i),
              "클릭 처리 블록 안에 `cancel event`를 넣으세요."
            )
          ]);
        }
      },
      {
        id: "2-4",
        title: "최적화 — 중복 조건 줄이기",
        goal: "같은 이름 검사를 한 번만 하고, 슬롯 분기를 else if로 잇는다.",
        concepts: [
          "아래 시작 코드는 동작은 하지만 낭비가 많습니다. `name of event-inventory`를 두 번 검사하고, 슬롯마다 아이템까지 다시 확인합니다.",
          "이름 검사는 이벤트 맨 위에서 한 번만 하고, 우리 상점이 아니면 `stop`으로 빠져나옵니다. 이렇게 하면 아래 코드는 항상 상점일 때만 실행됩니다.",
          "슬롯이 0이면 다이아몬드, 1이면 에메랄드처럼 슬롯마다 정해진 아이템이라면 아이템 검사는 필요 없습니다. 두 번째 조건부터는 `else if`로 이어서, 앞 조건이 맞으면 뒤 조건은 아예 검사하지 않게 만드세요."
        ],
        hints: [
          "맨 위에서 `if name of event-inventory is not \"상점\":` + `stop`으로 걸러 보세요.",
          "`if event-slot is 0:` 다음은 `else if event-slot is 1:`로 잇습니다.",
          "`event-item` 검사 줄은 모두 지워도 됩니다. 슬롯 번호가 이미 아이템을 정하고 있으니까요."
        ],
        starter:
          'on inventory click:\n  if name of event-inventory is "상점":\n    cancel event\n  if name of event-inventory is "상점":\n    if event-slot is 0:\n      if event-item is diamond:\n        give 1 diamond to player\n    if event-slot is 1:\n      if event-item is emerald:\n        give 1 emerald to player\n',
        solution:
          'on inventory click:\n  if name of event-inventory is not "상점":\n    stop\n  cancel event\n  if event-slot is 0:\n    give 1 diamond to player\n  else if event-slot is 1:\n    give 1 emerald to player',
        validate: (code) => {
          const triggers = findBlocks(code, /^on inventory click\s*:\s*$/i);
          const nameChecks = countInCode(code, /name of event-inventory is/i);
          const itemChecks = countInCode(code, /event-item\b/i);
          const elseIf = hasLine(readLines(code), /^else if\s+.*(event-slot|clicked slot)/i);
          return buildValidation([
            check(
              "single-trigger",
              "클릭 처리 트리거는 하나만 있다",
              triggers.length === 1,
              "같은 이벤트를 두 번 쓰지 말고 하나로 합치세요."
            ),
            check(
              "single-name",
              "인벤토리 이름 검사는 한 번만 한다",
              nameChecks === 1,
              "이름 검사가 두 번 있습니다. 위에서 한 번만 확인하고 `stop`으로 빠져나오세요."
            ),
            check(
              "else-if",
              "슬롯 분기를 else if 로 이었다",
              elseIf,
              "두 번째 슬롯부터는 `else if event-slot is 1:`처럼 이어 주세요."
            ),
            check(
              "no-item-check",
              "아이템 검사 없이 슬롯만으로 나눴다",
              itemChecks === 0,
              "`event-item` 검사 줄을 지우세요. 슬롯 번호만으로 충분합니다."
            )
          ]);
        }
      }
    ]
  },
  {
    id: "mission-3",
    number: 3,
    title: "기본 명령어와 쿨다운 변수",
    tagline: "변수로 시간을 기억해 다시 쓰지 못하게 막기",
    steps: [
      {
        id: "3-1",
        title: "커스텀 명령어 만들기",
        goal: "직접 만든 명령어로 플레이어에게 보상을 준다.",
        concepts: [
          "`command /보상:`처럼 이름을 정하면 그 이름의 명령어가 생깁니다. 뒤에 `:`을 붙이는 것을 잊지 마세요.",
          "명령어가 인자를 받게 하려면 `command /보상 [<player>]:`처럼 대괄호를 씁니다. 지금은 인자 없이, 명령어를 친 플레이어에게 보상만 줍니다.",
          "`give 1 diamond to player`는 아이템을 지급하는 효과입니다. trigger 안에 넣으면 명령어를 칠 때마다 실행됩니다."
        ],
        hints: [
          "`command /보상:` → `trigger:` → `give 1 diamond to player` 순서로 쓰세요.",
          "trigger 안의 줄은 네 칸 들여쓰기입니다.",
          "메시지도 함께 보내면 동작을 확인하기 쉽습니다."
        ],
        starter: "# 3-1. /보상 명령어를 만들고 trigger 안에서 다이아몬드를 주세요.\n",
        solution: 'command /보상:\n  trigger:\n    give 1 diamond to player\n    send "&a보상으로 다이아몬드 1개를 받았습니다." to player',
        validate: (code) => {
          const command = findCommand(code);
          const body = command?.trigger?.body ?? [];
          return buildValidation([
            check(
              "command",
              "command /이름: 으로 명령어를 만들었다",
              Boolean(command),
              "`command /보상:` 처럼 명령어 이름과 콜론을 붙여 쓰세요."
            ),
            check(
              "trigger",
              "trigger: 블록을 열었다",
              Boolean(command?.trigger),
              "명령어 블록 안에 `trigger:`를 쓰세요."
            ),
            check(
              "effect",
              "trigger 안에서 보상을 준다",
              hasLine(body, /^give\s+.+\s+to\s+player\b/i) || hasLine(body, SEND_TO_PLAYER),
              "`give 1 diamond to player`처럼 지급 효과를 trigger 안에 넣으세요."
            )
          ]);
        }
      },
      {
        id: "3-2",
        title: "지역·전역 변수로 쿨다운",
        goal: "같은 명령어를 5초 안에 다시 쓰면 막는 쿨다운을 만든다.",
        concepts: [
          "변수는 `{이름}`으로 씁니다. 이름 앞에 `_`를 붙인 `{_이름}`은 이번 실행에서만 쓰는 지역 변수이고, `{이름}`은 서버가 재시작돼도 남는 전역 변수입니다.",
          "쿨다운은 '마지막으로 쓴 시각'을 기억해야 하므로 전역 변수가 필요합니다. `{쿨다운::%player's uuid%}`처럼 `::` 뒤에 플레이어 uuid를 붙이면 플레이어마다 따로 저장됩니다.",
          "`difference between now and {쿨다운::%player's uuid%} is less than 5 seconds`로 마지막 사용 이후 얼마나 지났는지 재고, 아직 5초가 안 됐으면 `stop`으로 trigger를 끝냅니다. 통과했다면 마지막 사용 시각을 지금으로 갱신합니다."
        ],
        hints: [
          "먼저 `set {_now} to now`로 지금 시각을 지역 변수에 담으세요.",
          "`if difference between {_now} and {쿨다운::%player's uuid%} is less than 5 seconds:` 로 비교합니다.",
          "쿨다운이면 `send`로 안내하고 `stop`을 쓴 뒤, 아래에서 `set {쿨다운::%player's uuid%} to {_now}`로 기록을 남기세요."
        ],
        starter:
          'command /보상:\n  trigger:\n    # 3-2. 5초 쿨다운을 변수로 만들어 보세요.\n    give 1 diamond to player\n',
        solution:
          'command /보상:\n  trigger:\n    set {_now} to now\n    if difference between {_now} and {쿨다운::%player\'s uuid%} is less than 5 seconds:\n      send "&c아직 쿨다운 중입니다. 잠시 후 다시 시도하세요." to player\n      stop\n    set {쿨다운::%player\'s uuid%} to {_now}\n    give 1 diamond to player',
        validate: (code) => {
          const command = findCommand(code);
          const body = command?.trigger?.body ?? [];
          return buildValidation([
            check(
              "command",
              "trigger 가 있는 명령어 블록이 있다",
              Boolean(command?.trigger),
              "3-1에서 만든 `command /보상:` + `trigger:` 블록이 있어야 합니다."
            ),
            check(
              "now",
              "현재 시각을 지역 변수에 담았다",
              hasLine(body, /^set\s+\{_[^}]+\}\s+to\s+now\b/i),
              "`set {_now} to now`처럼 `_`로 시작하는 지역 변수를 쓰세요."
            ),
            check(
              "global",
              "플레이어별 전역 변수에 마지막 사용 시각을 저장했다",
              hasLine(body, /^set\s+\{[^{}]*::\s*%\s*player's uuid\s*%\s*\}\s+to\b/i),
              "`set {쿨다운::%player's uuid%} to {_now}`처럼 `::`로 플레이어별 전역 변수에 저장하세요."
            ),
            check(
              "difference",
              "difference between 으로 두 시각의 차이를 쟀다",
              hasLine(body, /difference between\s+.+\s+and\s+.+/i),
              "`if difference between {_now} and {쿨다운::%player's uuid%} is less than 5 seconds:`로 비교하세요."
            ),
            check(
              "stop",
              "쿨다운 중이면 stop 으로 끝낸다",
              hasLine(body, /^stop$/i),
              "쿨다운 안내 뒤에 `stop`을 넣어 아래 보상 지급까지 가지 않게 하세요."
            )
          ]);
        }
      }
    ]
  }
];

export const tutorialSteps: TutorialStep[] = tutorialMissions.flatMap((mission) => mission.steps);

export function findTutorialStep(stepId: string): TutorialStep | null {
  return tutorialSteps.find((step) => step.id === stepId) ?? null;
}

export function findMissionOfStep(stepId: string): TutorialMission | null {
  return tutorialMissions.find((mission) => mission.steps.some((step) => step.id === stepId)) ?? null;
}

export function stepIndex(stepId: string): number {
  return tutorialSteps.findIndex((step) => step.id === stepId);
}

export function nextTutorialStepId(stepId: string): string | null {
  const index = stepIndex(stepId);
  if (index === -1 || index + 1 >= tutorialSteps.length) {
    return null;
  }
  return tutorialSteps[index + 1].id;
}

/** 앞 스텝을 모두 통과했는지 */
export function isStepUnlocked(stepId: string, completed: string[]): boolean {
  const index = stepIndex(stepId);
  if (index <= 0) {
    return index === 0;
  }
  return tutorialSteps.slice(0, index).every((step) => completed.includes(step.id));
}

export function missionCompletedCount(mission: TutorialMission, completed: string[]): number {
  return mission.steps.filter((step) => completed.includes(step.id)).length;
}

/** 아직 끝나지 않은 첫 스텝 (이어서 하기) */
export function firstUnfinishedStepId(completed: string[]): string {
  return tutorialSteps.find((step) => !completed.includes(step.id))?.id ?? tutorialSteps[0].id;
}
