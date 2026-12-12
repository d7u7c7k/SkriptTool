/**
 * 튜토리얼 시각 안내(스포트라이트 가이드) 데이터.
 *
 * 왼쪽 사이드바에 글만 있으면 "지금 어디를 눌러야 하는지"가 보이지 않습니다.
 * 스텝마다 지금 눈이 가야 할 곳(에디터 / 검사 목록 / 다음 스텝 버튼)을 정하고,
 * 그 자리에 반투명 오버레이와 플로팅 배지를 띄웁니다.
 *
 * 판단 규칙
 *  - 아직 통과 전  : 에디터를 가리키고, 지금 실패한 첫 검사의 안내 문구를 그대로 보여 줍니다.
 *  - 통과했지만 미완료: "다음 스텝" 버튼을 가리킵니다.
 *  - 이미 완료한 스텝 : 에디터를 가리키되 "이미 통과했다"고 알려 줍니다.
 */

export type GuideAnchor = "editor" | "checks" | "next";

export type TutorialGuide = {
  anchor: GuideAnchor;
  /** 배지가 스포트라이트 기준 어느 쪽에 붙는지 */
  arrow: "right" | "left" | "up";
  title: string;
  message: string;
  /** 메시지 아래에 보여 줄 짧은 코드 조각 (정답은 아니고 형태 안내) */
  hint?: string;
};

export type GuideInput = {
  stepId: string;
  goal: string;
  passed: boolean;
  done: boolean;
  /** 지금 실패한 첫 검사의 안내 문구 */
  failingDetail?: string;
  /** 지금 실패한 첫 검사의 이름 */
  failingLabel?: string;
};

/**
 * 스텝 첫 진입 때 보여 줄 "무엇을 어디에 쓸지" 한 줄.
 * 검사 문구보다 먼저 손이 가는 안내가 필요해서 스텝별로 둡니다.
 */
const STEP_OPENERS: Record<string, { title: string; hint: string }> = {
  "1-1": { title: "오른쪽 에디터에 `on join:` 을 입력하세요", hint: "on join:" },
  "1-2": { title: "`on join:` 블록 안(두 칸 들여쓰기)에 `send` 를 넣으세요", hint: 'send "&a환영합니다" to player' },
  "2-1": { title: "`command /상점:` 을 입력하고 그 아래에 `trigger:` 를 넣으세요", hint: "command /상점:" },
  "2-2": { title: "`trigger:` 아래(네 칸 들여쓰기)에서 인벤토리를 여세요", hint: 'open chest inventory with 3 rows named "상점" to player' },
  "2-3": { title: "`on inventory click:` 이벤트를 추가하세요", hint: "on inventory click:" },
  "2-4": { title: "조건을 `else if` 로 이어 보세요", hint: "else if event-slot is 1:" },
  "3-1": { title: "보상을 주는 명령어를 만드세요", hint: "command /보상:" },
  "3-2": { title: "쿨다운 변수를 만들고 시간을 비교하세요", hint: "set {_now} to now" }
};

export function guideForStep(input: GuideInput): TutorialGuide {
  if (input.passed && !input.done) {
    return {
      anchor: "next",
      arrow: "up",
      title: "모든 검사를 통과했습니다",
      message: "오른쪽 아래 '다음 스텝' 버튼을 눌러 이어서 진행하세요.",
      hint: "다음 스텝"
    };
  }

  if (input.passed && input.done) {
    return {
      anchor: "editor",
      arrow: "left",
      title: "이미 통과한 스텝입니다",
      message: "코드를 고쳐 다시 확인해 보거나, 위 스텝 목록에서 다른 스텝을 고르세요.",
      hint: undefined
    };
  }

  const opener = STEP_OPENERS[input.stepId];
  return {
    anchor: "editor",
    arrow: "left",
    title: opener?.title ?? "에디터에 코드를 입력하세요",
    message:
      input.failingDetail ??
      (input.failingLabel ? `${input.failingLabel} — ${input.goal}` : input.goal),
    hint: opener?.hint
  };
}

/** 안내를 끄고 켜는 상태 저장 키 */
export const TUTORIAL_GUIDE_STORAGE_KEY = "skripttool.tutorial.guide.v1";

export function sanitizeGuideEnabled(value: unknown): boolean | null {
  return typeof value === "boolean" ? value : null;
}
