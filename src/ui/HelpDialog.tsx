import { BookOpen, ChevronRight, Keyboard, LifeBuoy, Palette, ShieldCheck, Sparkles, X } from "lucide-react";
import { formatCombo, type ShortcutBinding } from "../settings/shortcuts";
import { RichText } from "./RichText";

type Props = {
  open: boolean;
  onClose: () => void;
  appVersion: string;
  /** 사용자가 지금 쓰는 단축키 (설정에서 바꾼 값 그대로) */
  bindings: ShortcutBinding[];
  /** 프로젝트가 열려 있으면 지금 버전을 안내에 보여 줍니다. */
  versions?: { minecraftVersion: string; skriptVersion: string } | null;
  onOpenTutorial: () => void;
  onOpenSettings: () => void;
};

const DIAGNOSTIC_GUIDE = [
  {
    tone: "error",
    title: "빨간줄 · 문법 오류",
    body: "이대로 올리면 **스크립트가 로드되지 않습니다**. 콜론·따옴표·들여쓰기부터 보세요."
  },
  {
    tone: "warning",
    title: "노란줄 · 버전 안내",
    body: "지금은 실행되지만 **선택한 버전과 맞지 않는 표기**입니다. 진단이 대체 표기를 알려 줍니다."
  },
  {
    tone: "tip",
    title: "파란 힌트 · 배우기",
    body: "틀린 건 아니지만 **더 안전하거나 빠른 방법**이 있습니다."
  }
];

const TROUBLESHOOTING = [
  {
    question: "파일이 사이드바에 안 보여요",
    answer:
      "파일 목록 위 **새로고침**을 누르거나, 시작 화면 **'프로젝트 열기'**로 폴더를 다시 고르세요. 마크 서버 폴더(구동기)나 plugins 폴더를 골라도 `plugins/Skript/scripts` 를 찾아 줍니다."
  },
  {
    question: "리로드(RCON)는 어떻게 준비하나요",
    answer:
      "서버 폴더를 열면 `server.properties` 의 RCON 을 **자동으로 켜고** 비밀번호를 앱에 저장합니다. 서버를 **한 번 재시작**하면 리로드가 바로 됩니다."
  },
  {
    question: "저장이 안 돼요",
    answer: "저장 위치 없이 만든 **메모리 프로젝트**는 창을 닫으면 사라집니다. 새 프로젝트에서 폴더를 고르면 `.sk` 로 저장됩니다."
  },
  {
    question: "리로드가 실패해요",
    answer:
      "상태줄의 **🔄 RCON** 을 누르면 설정 창이 열립니다. `rcon.host` · `rcon.port` · `rcon.password` 를 넣고 **연결 테스트**를 눌러 보세요."
  },
  {
    question: "버전을 바꾸고 싶어요",
    answer:
      "상단 가운데 **MC … · Skript …** 버튼을 누르면 환경 메뉴가 열립니다. 바꾸면 자동완성·진단이 그 버전 기준으로 **즉시** 다시 계산됩니다."
  }
];

export function HelpDialog({ open, onClose, appVersion, bindings, versions, onOpenTutorial, onOpenSettings }: Props) {
  if (!open) {
    return null;
  }

  const shownBindings = bindings.filter((binding) => binding.enabled).slice(0, 10);

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="help-dialog" role="dialog" aria-label="도움말">
        <header className="help-head">
          <div className="help-head-text">
            <span className="help-eyebrow">
              <LifeBuoy size={13} /> SkriptTool v{appVersion} 도움말
            </span>
            <h2>처음이어도 바로 쓸 수 있게 정리했습니다</h2>
            <p>
              순서는 세 가지입니다. 버전을 고르고 → 손으로 쓰고 → 저장한 뒤 리로드하면 서버에 반영됩니다.
            </p>
          </div>
          <button className="icon-btn" onClick={onClose} title="도움말 닫기" aria-label="도움말 닫기">
            <X size={16} />
          </button>
        </header>

        <div className="help-body">
          <section className="help-section">
            <h3>
              <Sparkles size={14} /> 3분 시작 가이드
            </h3>
            <ol className="help-steps">
              <li>
                <b>새 프로젝트 만들기</b>에서 Minecraft·Skript 버전을 고르고 저장 폴더를 지정합니다.
                {versions && (
                  <span className="help-current">
                    지금 프로젝트: MC {versions.minecraftVersion} · Skript {versions.skriptVersion}
                  </span>
                )}
              </li>
              <li>
                <b>main.sk</b>에 <code>on join:</code> 처럼 이벤트를 쓰고, 다음 줄을 두 칸 들여써 실행할 코드를 넣습니다.
              </li>
              <li>
                <kbd>Ctrl</kbd>/<kbd>Cmd</kbd> + <kbd>S</kbd> 로 저장하고, 탭 줄 오른쪽의 <b>리로드</b> 버튼을 누르면 서버에 적용됩니다.
              </li>
            </ol>
            <p className="help-note">
              리로드는 아래쪽 상태줄의 <b>🔄 RCON</b> 버튼에서 서버 주소를 먼저 맞춰야 동작합니다. 서버 없이 연습만 할 때는 그냥 저장만 해도 됩니다.
            </p>
            <button className="ghost-btn help-inline-action" onClick={onOpenTutorial}>
              <BookOpen size={13} /> 캠페인 튜토리얼로 직접 따라 해 보기 <ChevronRight size={13} />
            </button>
          </section>

          <section className="help-section">
            <h3>
              <Sparkles size={14} /> 자동완성 쓰는 법
            </h3>
            <ul className="help-keys">
              <li>
                <kbd>타자 치기</kbd>
                <span>목록이 자동으로 뜹니다. ↑/↓로 고르고 Enter 또는 Tab으로 넣습니다.</span>
              </li>
              <li>
                <kbd>Ctrl</kbd> + <kbd>Space</kbd>
                <span>목록을 직접 띄웁니다. 지금 자리에서 쓸 수 있는 문법만 나옵니다. (macOS도 Ctrl)</span>
              </li>
              <li>
                <kbd>:</kbd>
                <span>
                  블록을 여는 <code>:</code> 뒤에서는 목록이 뜨지 않아 <b>바로 줄바꿈</b>됩니다. 함수 매개변수
                  <code>p: </code> 같은 곳은 예외로 목록이 뜹니다.
                </span>
              </li>
              <li>
                <kbd>{`{`}</kbd>
                <span>변수 목록이 뜹니다. <code>{`{_이름}`}</code>은 지역, <code>{`{이름}`}</code>은 전역 변수입니다.</span>
              </li>
            </ul>
            <p className="help-note">
              후보를 고르면 Tab 자리(노란 표시)를 Tab 키로 넘기며 채울 수 있습니다. 설명이 길면 오른쪽 설명 칸을 스크롤하세요.
            </p>
          </section>

          <section className="help-section">
            <h3>
              <ShieldCheck size={14} /> 진단 색 읽는 법
            </h3>
            <ul className="help-diagnostic-list">
              {DIAGNOSTIC_GUIDE.map((item) => (
                <li key={item.tone} className={`help-diagnostic ${item.tone}`}>
                  <span className="help-dot" />
                  <span>
                    <b>{item.title}</b>
                    <em><RichText text={item.body} codeClassName="sm" /></em>
                  </span>
                </li>
              ))}
            </ul>
            <p className="help-note">
              진단 줄을 누르면 그 줄로 이동합니다. 애드온이 필요한 문법이면 <b>바로 추가</b> 버튼이 함께 나옵니다.
            </p>
          </section>

          <section className="help-section">
            <h3>
              <Keyboard size={14} /> 지금 쓰는 단축키
            </h3>
            {shownBindings.length === 0 ? (
              <p className="help-note">설정에서 단축키를 모두 껐습니다. 설정 → 단축키에서 다시 켤 수 있습니다.</p>
            ) : (
              <ul className="help-keys">
                {shownBindings.map((binding) => (
                  <li key={binding.id}>
                    <kbd>{formatCombo(binding.combo)}</kbd>
                    <span>{binding.label}</span>
                  </li>
                ))}
              </ul>
            )}
            <button className="ghost-btn help-inline-action" onClick={onOpenSettings}>
              <Palette size={13} /> 단축키·테마 바꾸기 <ChevronRight size={13} />
            </button>
          </section>

          <section className="help-section">
            <h3>
              <LifeBuoy size={14} /> 막혔을 때
            </h3>
            <dl className="help-trouble">
              {TROUBLESHOOTING.map((item) => (
                <div key={item.question}>
                  <dt>{item.question}</dt>
                  <dd><RichText text={item.answer} codeClassName="sm" /></dd>
                </div>
              ))}
            </dl>
          </section>
        </div>

        <footer className="help-foot">
          <span>SkriptTool v{appVersion} · 손으로 쓰는 Skript 에디터</span>
          <button className="primary-btn" onClick={onClose}>
            알겠습니다
          </button>
        </footer>
      </div>
    </div>
  );
}
