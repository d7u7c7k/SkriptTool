import { BookOpen, ChevronRight, Clock, FilePlus2, FolderOpen, GraduationCap, HelpCircle, LifeBuoy, LogIn, RadioTower, RefreshCw, Settings as SettingsIcon, Sparkles, X } from "lucide-react";
import { relativeTime } from "../project/recents";
import type { RecentProject } from "../project/types";
import type { ErrorNotice } from "../lib/errors";
import { ErrorBanner } from "../ui/ErrorBanner";
import type { WikiTarget } from "../wiki/compatibility";

type Props = {
  recents: RecentProject[];
  busy: boolean;
  status: string;
  /** 프로젝트 열기·최근 프로젝트 실패처럼 하단 상태줄에만 두면 놓치는 오류 */
  error: ErrorNotice | null;
  onDismissError: () => void;
  onNewProject: () => void;
  onOpenProject: () => void;
  /** 원격 방 열기(A컴 호스팅) · 방 입장(B·C컴) (v2.15) */
  onOpenRoom: () => void;
  onJoinRoom: () => void;
  /** 데스크톱 앱에서만 원격 방을 쓸 수 있습니다. */
  roomAvailable: boolean;
  hosting: boolean;
  guestInRoom: boolean;
  onOpenRecent: (recent: RecentProject) => void;
  onRemoveRecent: (id: string) => void;
  onBrowseExample: () => void;
  onOpenSettings: () => void;
  onOpenTutorial: () => void;
  /**
   * 문법 위키 열기. 프로젝트가 아직 없으므로 런처가 기본 버전(최신 MC·Skript)을
   * 기준으로 넘겨 줍니다. 위키는 그 값을 기준으로 호환성을 판정합니다.
   */
  onOpenWiki: (target?: WikiTarget | null) => void;
  /** 위를 열 때 함께 넘길 기본 판정 기준 */
  wikiTarget?: WikiTarget | null;
  onOpenHelp: () => void;
  onCheckUpdates: () => void;
  appVersion: string;
};

export function LauncherScreen({
  recents,
  busy,
  status,
  error,
  onDismissError,
  onNewProject,
  onOpenProject,
  onOpenRoom,
  onJoinRoom,
  roomAvailable,
  hosting,
  guestInRoom,
  onOpenRecent,
  onRemoveRecent,
  onBrowseExample,
  onOpenSettings,
  onOpenTutorial,
  onOpenWiki,
  wikiTarget = null,
  onOpenHelp,
  onCheckUpdates,
  appVersion
}: Props) {
  return (
    <div className="launcher">
      <header className="launcher-top">
        <div className="launcher-top-spacer" />
        <button
          className="launcher-help"
          onClick={() => onOpenWiki(wikiTarget)}
          title="문법 위키 — 코어·애드온 문법, 버전 호환 표시"
        >
          <BookOpen size={14} /> 문법 위키
        </button>
        <button className="launcher-help" onClick={onOpenHelp} title="시작 가이드 · 진단 읽는 법 · 단축키 · 막혔을 때">
          <HelpCircle size={14} /> 처음이신가요?
        </button>
        <button className="icon-btn" title="설정 (테마·에디터)" onClick={onOpenSettings}>
          <SettingsIcon size={16} />
        </button>
      </header>

      {error && (
        <div className="error-banner-slot">
          <ErrorBanner notice={error} onDismiss={onDismissError} retry={{ label: "프로젝트 열기 다시 시도", run: onOpenProject }} />
        </div>
      )}

      <div className="launcher-body">
        <section className="launcher-hero">
          <p className="launcher-eyebrow">SKRIPT EDITOR FOR MINECRAFT</p>
          <h1>
            프로젝트로 시작하는
            <br />
            손으로 쓰는 Skript
          </h1>
          <p className="launcher-sub">
            Minecraft와 Skript 버전을 먼저 정하고, 필요한 애드온만 골라 쓰세요. 버전에 맞지 않는 문법과 빠진
            애드온 문법은 에디터가 줄 색으로 바로 알려 줍니다.
          </p>

          <div className="launcher-actions">
            <button className="launcher-action primary" onClick={onNewProject} disabled={busy}>
              <span className="launcher-action-icon">
                <FilePlus2 size={18} />
              </span>
              <span className="launcher-action-text">
                <strong>새 프로젝트 만들기</strong>
                <small>버전과 애드온을 고르고 main.sk · .skripttool.json을 만듭니다</small>
              </span>
              <ChevronRight size={16} className="launcher-action-arrow" />
            </button>

            <button className="launcher-action" onClick={onOpenProject} disabled={busy}>
              <span className="launcher-action-icon">
                <FolderOpen size={18} />
              </span>
              <span className="launcher-action-text">
                <strong>프로젝트 열기</strong>
                <small>스크립트 폴더 · 마크 서버 폴더(구동기) · plugins 폴더 선택 가능 — 저장된 버전·애드온을 그대로 불러옵니다</small>
              </span>
              <ChevronRight size={16} className="launcher-action-arrow" />
            </button>

            <button className="launcher-action" onClick={onOpenRoom} disabled={busy || !roomAvailable}>
              <span className="launcher-action-icon room">
                <RadioTower size={18} />
              </span>
              <span className="launcher-action-text">
                <strong>방 열기{hosting ? " · 운영 중" : ""}</strong>
                <small>내 컴퓨터 폴더를 방으로 열고 방 코드·비밀번호를 친구에게 보냅니다 (A컴)</small>
              </span>
              <ChevronRight size={16} className="launcher-action-arrow" />
            </button>

            <button className="launcher-action" onClick={onJoinRoom} disabled={busy || !roomAvailable}>
              <span className="launcher-action-icon join">
                <LogIn size={18} />
              </span>
              <span className="launcher-action-text">
                <strong>방 입장{guestInRoom ? " · 접속 중" : ""}</strong>
                <small>방장에게 받은 방 코드와 비밀번호로 같은 폴더에서 작업합니다 (B·C컴)</small>
              </span>
              <ChevronRight size={16} className="launcher-action-arrow" />
            </button>

            <button className="launcher-action" onClick={onOpenTutorial} disabled={busy}>              <span className="launcher-action-icon tutorial">
                <GraduationCap size={18} />
              </span>
              <span className="launcher-action-text">
                <strong>캠페인 튜토리얼</strong>
                <small>미션 3개·스텝 8개를 직접 손코딩하며 통과하는 입문 코스</small>
              </span>
              <ChevronRight size={16} className="launcher-action-arrow" />
            </button>

            <button className="launcher-action" onClick={() => onOpenWiki(wikiTarget)} disabled={busy}>
              <span className="launcher-action-icon wiki">
                <BookOpen size={18} />
              </span>
              <span className="launcher-action-text">
                <strong>문법 위키</strong>
                <small>코어·애드온 문법마다 느낌 설명과 예문 5개까지 · 버전·애드온 호환 표시</small>
              </span>
              <ChevronRight size={16} className="launcher-action-arrow" />
            </button>
          </div>

          <button className="launcher-link" onClick={onBrowseExample} disabled={busy}>
            <Sparkles size={13} /> 예제 워크스페이스로 둘러보기
          </button>
          {!roomAvailable && (
            <p className="launcher-room-note">원격 방(공유·입장)은 설치형 데스크톱 앱에서만 쓸 수 있어요.</p>
          )}
        </section>

        <aside className="launcher-recent">
          <div className="launcher-recent-head">
            <h2>최근 프로젝트</h2>
            <span className="launcher-recent-count">{recents.length}</span>
          </div>

          {recents.length === 0 ? (
            <div className="launcher-recent-empty">
              <Clock size={16} />
              <p>
                아직 연 프로젝트가 없습니다.
                <br />
                새 프로젝트를 만들면 여기에 표시됩니다.
              </p>
            </div>
          ) : (
            <ul className="recent-list">
              {recents.map((recent) => (
                <li key={recent.id} className="recent-row">
                  <button className="recent-main" onClick={() => onOpenRecent(recent)} title={recent.path}>
                    <span className="recent-name">{recent.name}</span>
                    <span className="recent-meta">
                      MC {recent.minecraftVersion} · Skript {recent.skriptVersion} · 애드온 {recent.addonCount}
                    </span>
                    <span className="recent-path">{recent.path}</span>
                    <span className="recent-time">{relativeTime(recent.openedAt)}</span>
                  </button>
                  <button
                    className="recent-remove"
                    title="목록에서 제거"
                    onClick={() => onRemoveRecent(recent.id)}
                    aria-label={`${recent.name} 목록에서 제거`}
                  >
                    <X size={12} />
                  </button>
                </li>
              ))}
            </ul>
          )}

          <div className="launcher-tips">
            <span>
              <kbd>Ctrl</kbd>/<kbd>Cmd</kbd> + <kbd>N</kbd> 새 프로젝트
            </span>
            <span>
              <kbd>Ctrl</kbd>/<kbd>Cmd</kbd> + <kbd>O</kbd> 프로젝트 열기
            </span>
            <span>
              <kbd>Ctrl</kbd>/<kbd>Cmd</kbd> + <kbd>Shift</kbd> + <kbd>T</kbd> 튜토리얼
            </span>
            <span>
              <kbd>Ctrl</kbd>/<kbd>Cmd</kbd> + <kbd>,</kbd> 설정
            </span>
            <button className="launcher-tips-help" onClick={onOpenHelp}>
              <LifeBuoy size={12} /> 도움말에서 더 보기
            </button>
          </div>
        </aside>
      </div>

      <footer className="launcher-foot">
        <span className="launcher-status">{status}</span>
        <span className="launcher-foot-spacer" />
        <button className="launcher-version" onClick={onCheckUpdates} title="업데이트 확인">
          <RefreshCw size={11} /> v{appVersion}
        </button>
        <span>빨간줄 문법 오류 · 노란줄 구버전/미설치 애드온 문법</span>
      </footer>
    </div>
  );
}

