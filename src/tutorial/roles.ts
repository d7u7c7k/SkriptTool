/**
 * 튜토리얼 스텝별 "이 줄이 서버에서 하는 일".
 *
 * 학생이 코드를 베끼기만 하면 나중에 응용을 못 합니다. 그래서 각 스텝에서 쓰는
 * 줄마다 마크 서버 안에서 무슨 일이 일어나는지 한 줄로 붙여 줍니다.
 * (코드 → 역할)
 */
export type StepLineRole = {
  /** 실제 코드 줄 (들여쓰기 포함, 보기용) */
  code: string;
  /** 서버에서 하는 일 한 줄 */
  role: string;
};

export const STEP_LINE_ROLES: Record<string, StepLineRole[]> = {
  "1-1": [
    { code: "on join:", role: "플레이어가 서버에 들어오는 순간을 잡습니다." },
    { code: "  (들여쓴 줄)", role: "접속할 때 실제로 실행할 코드 자리입니다." }
  ],
  "1-2": [
    { code: "on join:", role: "접속 순간을 잡습니다." },
    { code: '  send "..." to player', role: "그 플레이어의 채팅창에 한 줄을 보냅니다." }
  ],
  "2-1": [
    { code: "command /상점:", role: "`/상점` 이라는 명령어를 만듭니다." },
    { code: "  trigger:", role: "명령어를 쳤을 때 실행할 코드가 시작되는 곳입니다." },
    { code: "    (실행 줄)", role: "명령어를 칠 때마다 실행됩니다." }
  ],
  "2-2": [
    { code: "open chest inventory ...", role: "플레이어 화면에 상자 창(상점)을 띄웁니다." },
    { code: 'with 3 rows named "상점"', role: "27칸 크기, 제목은 상점 — 클릭 이벤트에서 이 제목으로 구분합니다." },
    { code: "to player", role: "명령어를 친 그 플레이어에게 엽니다." }
  ],
  "2-3": [
    { code: "on inventory click:", role: "플레이어가 인벤토리 칸을 누를 때를 잡습니다." },
    { code: 'if name of event-inventory is "상점":', role: "우리 상점 창일 때만 아래를 실행합니다." },
    { code: "cancel event", role: "아이템이 커서로 빠져나가는 기본 동작을 막습니다." },
    { code: "if event-slot is 0:", role: "몇 번째 칸(0부터)을 눌렀는지 확인합니다." },
    { code: "if event-item is diamond:", role: "그 칸에 무슨 아이템이 있는지 확인합니다." }
  ],
  "2-4": [
    { code: 'if name of event-inventory is not "상점":', role: "상점이 아니면 아래를 건너뜁니다." },
    { code: "stop", role: "여기서 이 이벤트 처리를 끝냅니다." },
    { code: "else if event-slot is 1:", role: "앞 조건이 아니면 다음 칸을 검사합니다." }
  ],
  "3-1": [
    { code: "command /보상:", role: "`/보상` 명령어를 만듭니다." },
    { code: "  trigger:", role: "명령어를 쳤을 때 실행할 자리입니다." },
    { code: "give 1 diamond to player", role: "플레이어 인벤토리에 다이아몬드를 넣습니다." }
  ],
  "3-2": [
    { code: "set {_now} to now", role: "지금 시각을 이번 실행용 변수에 담습니다." },
    { code: "if difference between ... is less than 5 seconds:", role: "마지막 사용 후 5초가 안 됐는지 봅니다." },
    { code: "stop", role: "쿨다운 중이면 보상 지급까지 가지 않고 끝냅니다." },
    { code: "set {쿨다운::%player's uuid%} to {_now}", role: "플레이어별로 마지막 사용 시각을 저장합니다." }
  ]
};

export function lineRolesFor(stepId: string): StepLineRole[] {
  return STEP_LINE_ROLES[stepId] ?? [];
}
