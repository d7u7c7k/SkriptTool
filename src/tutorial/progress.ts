import { tutorialSteps } from "./missions";

export const TUTORIAL_STORAGE_KEY = "skripttool.tutorial.v1";

export type TutorialProgress = {
  /** 통과한 스텝 id */
  completed: string[];
  /** 스텝별로 마지막까지 쓰던 코드 (앱을 껐다 켜도 이어서) */
  drafts: Record<string, string>;
  /** 마지막으로 보던 스텝 */
  currentStepId: string;
};

export function defaultTutorialProgress(): TutorialProgress {
  return {
    completed: [],
    drafts: {},
    currentStepId: tutorialSteps[0].id
  };
}

const STEP_IDS = new Set(tutorialSteps.map((step) => step.id));

export function sanitizeTutorialProgress(value: unknown): TutorialProgress | null {
  if (!value || typeof value !== "object") {
    return null;
  }
  const candidate = value as Partial<TutorialProgress>;
  const completed = Array.isArray(candidate.completed)
    ? candidate.completed.filter((id): id is string => typeof id === "string" && STEP_IDS.has(id))
    : [];
  const drafts: Record<string, string> = {};
  if (candidate.drafts && typeof candidate.drafts === "object") {
    for (const [id, code] of Object.entries(candidate.drafts)) {
      if (STEP_IDS.has(id) && typeof code === "string") {
        drafts[id] = code.slice(0, 20000);
      }
    }
  }
  const currentStepId =
    typeof candidate.currentStepId === "string" && STEP_IDS.has(candidate.currentStepId)
      ? candidate.currentStepId
      : tutorialSteps[0].id;
  return { completed: [...new Set(completed)], drafts, currentStepId };
}

export function tutorialPercent(completed: string[]): number {
  if (tutorialSteps.length === 0) {
    return 0;
  }
  return Math.round((completed.length / tutorialSteps.length) * 100);
}
