import {
  Award,
  BookOpen,
  Braces,
  Check,
  ChevronRight,
  Circle,
  Eye,
  EyeOff,
  Info,
  Lightbulb,
  Lock,
  RotateCcw,
  Target,
  X
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { SkriptEditor } from "../editor/SkriptEditor";
import { usePersistentState } from "../lib/usePersistentState";
import type { EditorSettings } from "../settings/types";
import type { ThemeDefinition } from "../theme/types";
import type { OpenTab } from "../workspace/types";
import {
  findMissionOfStep,
  findTutorialStep,
  firstUnfinishedStepId,
  isStepUnlocked,
  missionCompletedCount,
  nextTutorialStepId,
  tutorialMissions,
  tutorialSteps,
  type TutorialMission,
  type TutorialStep
} from "./missions";
import {
  TUTORIAL_STORAGE_KEY,
  defaultTutorialProgress,
  sanitizeTutorialProgress,
  tutorialPercent,
  type TutorialProgress
} from "./progress";

type Props = {
  open: boolean;
  onClose: () => void;
  theme: ThemeDefinition;
  settings: EditorSettings;
  onStatus: (message: string) => void;
};

/** 처음 켰을 때 보여 주는 '이 화면 쓰는 법' 안내 */
const GUIDE_FLOW = [
  { step: "1", title: "왼쪽에서 목표와 예문을 읽습니다", body: "지금 스텝에서 무엇을 만들지, 같은 문법을 어디에 쓰는지 먼저 확인하세요." },
  { step: "2", title: "오른쪽 에디터에 직접 씁니다", body: "정답은 없습니다. 목표에 맞게 한 줄씩 직접 입력하세요. 자동 완성과 오류 표시는 그대로 동작합니다." },
  { step: "3", title: "실시간 검사를 통과하면 다음 스텝이 열립니다", body: "왼쪽 검사 목록이 하나씩 초록색으로 바뀝니다. 모두 통과하면 '다음 스텝' 버튼이 나타납니다." }
];

const GUIDE_SYNTAX = [
  {
    code: "on join:\ncommand /상점:",
    title: "이벤트·명령어는 이름 뒤에 콜론(:)",
    note: "콜론이 없으면 블록이 열리지 않습니다."
  },
  {
    code: "on join:\n  send \"안녕\" to player",
    title: "블록 안은 스페이스 2칸 들여쓰기",
    note: "들여쓰기가 없으면 블록 밖 코드로 읽힙니다. 탭보다 스페이스가 안전합니다."
  },
  {
    code: "send \"&a환영합니다, %player%님!\" to player",
    title: "글자는 큰따옴표, 값은 %로 감싸기",
    note: "문구는 \"\" 안에 쓰고, %player%처럼 %로 감싼 값은 그 순간의 값으로 바뀝니다."
  }
];

export function TutorialView({ open, onClose, theme, settings, onStatus }: Props) {
  const [progress, setProgress] = usePersistentState<TutorialProgress>(
    TUTORIAL_STORAGE_KEY,
    defaultTutorialProgress(),
    sanitizeTutorialProgress
  );
  const [activeStepId, setActiveStepId] = useState<string>(() =>
    isStepUnlocked(progress.currentStepId, progress.completed) ? progress.currentStepId : firstUnfinishedStepId(progress.completed)
  );
  const [showSolution, setShowSolution] = useState(false);
  /** 아직 아무 스텝도 통과하지 않았으면 안내를 펼쳐 둡니다. */
  const [guideOpen, setGuideOpen] = useState(() => progress.completed.length === 0);

  const step = findTutorialStep(activeStepId) ?? tutorialSteps[0];
  const mission = findMissionOfStep(step.id) ?? tutorialMissions[0];
  const code = progress.drafts[step.id] ?? step.starter;
  const validation = useMemo(() => step.validate(code), [step, code]);
  const nextStepId = nextTutorialStepId(step.id);
  const allDone = progress.completed.length === tutorialSteps.length;
  const passed = validation.passed;
  const stepDone = progress.completed.includes(step.id);

  useEffect(() => {
    if (!open || !passed || progress.completed.includes(step.id)) {
      return;
    }
    setProgress((previous) =>
      previous.completed.includes(step.id)
        ? previous
        : { ...previous, completed: [...previous.completed, step.id] }
    );
    onStatus(`튜토리얼 ${step.id} 통과 · ${nextTutorialStepId(step.id) ? "다음 스텝이 열렸습니다." : "모든 미션을 클리어했습니다!"}`);
  }, [onStatus, open, passed, progress.completed, setProgress, step.id]);

  if (!open) {
    return null;
  }

  const updateCode = (value: string) => {
    setProgress((previous) => ({ ...previous, drafts: { ...previous.drafts, [step.id]: value } }));
  };

  const selectStep = (target: TutorialStep) => {
    if (!isStepUnlocked(target.id, progress.completed)) {
      onStatus(`이전 스텝(${tutorialSteps[tutorialSteps.indexOf(target) - 1]?.id ?? ""})을 먼저 통과해야 열립니다.`);
      return;
    }
    setActiveStepId(target.id);
    setShowSolution(false);
    setProgress((previous) => ({ ...previous, currentStepId: target.id }));
  };

  const selectMission = (target: TutorialMission) => {
    const first = target.steps[0];
    if (!first) {
      return;
    }
    if (!isStepUnlocked(first.id, progress.completed)) {
      onStatus(`MISSION ${String(target.number).padStart(2, "0")}는 앞 미션의 스텝을 모두 통과하면 열립니다.`);
      return;
    }
    selectStep(first);
  };

  const resetStep = () => {
    setProgress((previous) => ({ ...previous, drafts: { ...previous.drafts, [step.id]: step.starter } }));
    onStatus(`${step.id} 코드를 처음 상태로 되돌렸습니다.`);
  };

  const goNext = () => {
    if (!nextStepId) {
      return;
    }
    const next = findTutorialStep(nextStepId);
    if (next) {
      selectStep(next);
    }
  };

  const tab: OpenTab = {
    path: `tutorial-${step.id}.sk`,
    name: `${step.id}.sk`,
    relativePath: `${step.id}.sk`,
    content: code,
    savedContent: code
  };

  return (
    <div className="tutorial-overlay" role="dialog" aria-label="캠페인 튜토리얼">
      <header className="tutorial-top">
        <div className="tutorial-heading">
          <span className="tutorial-badge">CAMPAIGN</span>
          <div>
            <h2>Skript 손코딩 캠페인</h2>
            <p>미션을 하나씩 클리어하며 이벤트·명령어·변수를 직접 익힙니다</p>
          </div>
        </div>
        <button
          className={`tutorial-guide-toggle ${guideOpen ? "active" : ""}`}
          onClick={() => setGuideOpen((value) => !value)}
          title="이 화면 쓰는 법과 Skript 기본 문법 3가지"
        >
          <BookOpen size={13} /> {guideOpen ? "안내 접기" : "이 화면 쓰는 법"}
        </button>
        <div className="tutorial-progress">
          <div className="tutorial-progress-bar">
            <span style={{ width: `${tutorialPercent(progress.completed)}%` }} />
          </div>
          <span className="tutorial-progress-text">
            {progress.completed.length} / {tutorialSteps.length} 스텝 · {tutorialPercent(progress.completed)}%
          </span>
        </div>
        <button className="icon-btn" title="튜토리얼 닫기" onClick={onClose}>
          <X size={16} />
        </button>
      </header>

      {guideOpen && (
        <div className="tutorial-guide">
          <div className="tutorial-guide-flow">
            <strong className="tutorial-guide-title">이 화면 쓰는 법</strong>
            {GUIDE_FLOW.map((item) => (
              <div className="tutorial-guide-step" key={item.step}>
                <span className="tutorial-guide-no">{item.step}</span>
                <div>
                  <b>{item.title}</b>
                  <p>{item.body}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="tutorial-guide-syntax">
            <strong className="tutorial-guide-title">Skript 기본 문법 3가지</strong>
            {GUIDE_SYNTAX.map((item) => (
              <div className="tutorial-syntax" key={item.title}>
                <pre>{item.code}</pre>
                <div>
                  <b>{item.title}</b>
                  <p>{item.note}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <nav className="tutorial-nav" aria-label="미션과 스텝 선택">
        <div className="tutorial-mission-tabs">
          {tutorialMissions.map((item) => {
            const done = missionCompletedCount(item, progress.completed);
            const unlocked = isStepUnlocked(item.steps[0]?.id ?? "", progress.completed);
            return (
              <button
                key={item.id}
                className={`tutorial-mission-tab ${item.id === mission.id ? "active" : ""} ${unlocked ? "" : "locked"}`}
                onClick={() => selectMission(item)}
                title={unlocked ? item.tagline : "앞 미션의 스텝을 모두 통과하면 열립니다"}
              >
                <span className="tutorial-mission-tab-no">M{String(item.number).padStart(2, "0")}</span>
                <span className="tutorial-mission-tab-title">{item.title}</span>
                <span className="tutorial-mission-tab-count">
                  {done}/{item.steps.length}
                </span>
              </button>
            );
          })}
        </div>

        <div className="tutorial-step-chips">
          {mission.steps.map((missionStep) => {
            const unlocked = isStepUnlocked(missionStep.id, progress.completed);
            const completed = progress.completed.includes(missionStep.id);
            return (
              <button
                key={missionStep.id}
                className={`tutorial-chip ${missionStep.id === step.id ? "active" : ""} ${completed ? "completed" : ""} ${
                  unlocked ? "" : "locked"
                }`}
                onClick={() => selectStep(missionStep)}
                disabled={!unlocked}
                title={unlocked ? missionStep.goal : "이전 스텝을 먼저 통과하세요"}
              >
                <span className="tutorial-chip-mark">
                  {completed ? <Check size={11} /> : unlocked ? <Circle size={8} /> : <Lock size={9} />}
                </span>
                <span className="tutorial-chip-id">{missionStep.id}</span>
                <span className="tutorial-chip-title">{missionStep.title}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <div className="tutorial-body">
        <aside className="tutorial-side">
          <div className="tutorial-brief-top">
            <div className="tutorial-brief-head">
              <span className="tutorial-brief-id">STEP {step.id}</span>
              <h3>{step.title}</h3>
            </div>

            <div className="tutorial-goal">
              <Target size={13} />
              <div>
                <strong>이번 목표</strong>
                <p>{step.goal}</p>
              </div>
            </div>
          </div>

          <div className="tutorial-brief">
            <section className="tutorial-block">
              <h4>
                <Info size={12} /> 이 기능은?
              </h4>
              <div className="tutorial-concepts">
                {step.concepts.map((paragraph, index) => (
                  <p key={index}>{paragraph}</p>
                ))}
              </div>
            </section>

            <section className="tutorial-block">
              <h4>
                <Braces size={12} /> 참고 예문 {step.examples.length}개
              </h4>
              <div className="tutorial-examples">
                {step.examples.map((example, index) => (
                  <figure className="tutorial-example" key={`${step.id}-${index}`}>
                    <figcaption>{example.title}</figcaption>
                    <pre>{example.code}</pre>
                    <p>{example.note}</p>
                  </figure>
                ))}
              </div>
            </section>

            <div className="tutorial-checks">
              <div className="tutorial-checks-head">
                <span>실시간 검사</span>
                <span className={passed ? "ok" : "pending"}>
                  {validation.checks.filter((item) => item.ok).length}/{validation.checks.length}
                </span>
              </div>
              {validation.checks.map((item) => (
                <div className={`tutorial-check ${item.ok ? "ok" : ""}`} key={item.id}>
                  <span className="tutorial-check-mark">{item.ok ? <Check size={11} /> : <Circle size={8} />}</span>
                  <div>
                    <span>{item.label}</span>
                    {!item.ok && item.detail && <small>{item.detail}</small>}
                  </div>
                </div>
              ))}
            </div>

            <details className="tutorial-hints">
              <summary>
                <Lightbulb size={13} /> 막혔을 때 힌트 보기
              </summary>
              <ol>
                {step.hints.map((hint, index) => (
                  <li key={index}>{hint}</li>
                ))}
              </ol>
            </details>

            <div className="tutorial-brief-actions">
              {passed ? (
                nextStepId ? (
                  <button className="primary-btn" onClick={goNext}>
                    다음 스텝 <ChevronRight size={13} />
                  </button>
                ) : (
                  <span className="tutorial-finish">
                    <Award size={14} /> 캠페인 클리어!
                  </span>
                )
              ) : (
                <span className="tutorial-awaiting">검사를 모두 통과하면 다음 스텝이 열립니다.</span>
              )}
              <button className="mini-btn" onClick={resetStep}>
                <RotateCcw size={12} /> 이 스텝 초기화
              </button>
              {stepDone && (
                <button className="mini-btn" onClick={() => setShowSolution((value) => !value)}>
                  {showSolution ? <EyeOff size={12} /> : <Eye size={12} />} {showSolution ? "정답 숨기기" : "정답 보기"}
                </button>
              )}
            </div>

            {showSolution && stepDone && <pre className="tutorial-solution">{step.solution}</pre>}

            {allDone && (
              <div className="tutorial-complete">
                <Award size={16} />
                <div>
                  <strong>캠페인 완료</strong>
                  <p>입장 메시지, 상점 GUI, 명령어와 쿨다운까지 직접 써 봤습니다. 이제 새 프로젝트에서 같은 구조를 다시 써 보세요.</p>
                </div>
              </div>
            )}
          </div>
        </aside>

        <section className="tutorial-work">
          <div className="tutorial-editor-head">
            <span className="tutorial-editor-file">{step.id}.sk</span>
            <span className={`tutorial-live ${passed ? "ok" : ""}`}>
              {passed
                ? "모든 검사 통과"
                : `검사 ${validation.checks.filter((item) => item.ok).length}/${validation.checks.length}`}
            </span>
            <span className="tutorial-editor-hint">왼쪽 목표·예문을 보고 오른쪽에 직접 입력하세요</span>
          </div>
          <div className="tutorial-editor">
            <SkriptEditor
              tab={tab}
              theme={theme}
              settings={settings}
              diagnostics={[]}
              onContentChange={updateCode}
              onCursorChange={() => undefined}
            />
          </div>
          <div className="tutorial-editor-foot">
            <span className={`tutorial-status ${passed ? "ok" : ""}`}>
              {passed ? (
                <>
                  <Check size={13} /> 이 스텝을 통과했습니다.
                </>
              ) : (
                <>
                  <Circle size={9} /> {validation.checks.filter((item) => !item.ok).length}개 검사가 남았습니다.
                </>
              )}
            </span>
            <span className="tutorial-foot-spacer" />
            {passed && nextStepId && (
              <button className="primary-btn" onClick={goNext}>
                다음 스텝 <ChevronRight size={13} />
              </button>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
