import {
  Blocks,
  BookOpen,
  Boxes,
  Check,
  FilePlus2,
  Folder,
  GraduationCap,
  HelpCircle,
  House,
  ListTree,
  LogIn,
  PanelLeft,
  Pencil,
  RadioTower,
  Save,
  Settings as SettingsIcon,
  Wrench,
  X
} from "lucide-react";
import type { editor } from "monaco-editor";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AddonManager } from "./addons/AddonManager";
import { createDefaultEnvironment, findAddonPackage, toggleAddon, type EnvironmentConfig } from "./catalog";
import { analyzeDiagnostics } from "./diagnostics/analyze";
import { DiagnosticBar } from "./diagnostics/DiagnosticBar";
import { countDiagnostics } from "./diagnostics/types";
import { SkriptEditor } from "./editor/SkriptEditor";
import { EnvironmentMenu } from "./environment/EnvironmentMenu";
import { FlowInspector } from "./inspector/FlowInspector";
import { LauncherScreen } from "./launcher/LauncherScreen";
import { NewProjectDialog } from "./launcher/NewProjectDialog";
import { buildProjectConfig, defaultRconConfig, environmentOf, parseProjectConfig, serializeProjectConfig } from "./project/config";
import { forgetProject, loadRecents, rememberProject } from "./project/recents";
import { newProjectMainScript } from "./project/template";
import { PROJECT_CONFIG_FILE, type NewProjectSpec, type RecentProject, type RconConfig } from "./project/types";
import { ReloadBanner } from "./rcon/ReloadBanner";
import { RconSettingsDialog } from "./rcon/RconSettingsDialog";
import { reloadStatusLine, rconEndpointLabel, type ReloadOutcome, type ReloadScope } from "./rcon/reload";
import { SettingsPanel } from "./settings/SettingsPanel";
import { describeError, type ErrorNotice } from "./lib/errors";
import { ErrorBanner } from "./ui/ErrorBanner";
import { HelpDialog } from "./ui/HelpDialog";
import { usePersistentState } from "./lib/usePersistentState";
import {
  comboFromEvent,
  comboMatchesEvent,
  defaultShortcutBindings,
  insertSnippet,
  sanitizeShortcutBindings,
  type ShortcutBinding,
  type ShortcutToolId
} from "./settings/shortcuts";
import { defaultEditorSettings, sanitizeEditorSettings, type EditorSettings } from "./settings/types";
import { setAddonFixHandler, setCompletionDocuments, setCompletionProject } from "./skriptLanguage";
import { useTheme } from "./theme/ThemeProvider";
import { ToolPalette } from "./tools/ToolPalette";
import { TutorialView } from "./tutorial/TutorialView";
import { WikiDialog } from "./wiki/WikiDialog";
import { WikiPanel } from "./wiki/WikiPanel";
import type { WikiTarget } from "./wiki/compatibility";
import { wikiEntries } from "./wiki/wikiData";
import { UpdateBanner } from "./updates/UpdateBanner";
import { UpdatePrompt } from "./updates/UpdatePrompt";
import { useUpdater } from "./updates/useUpdater";
import { matchMenuAccelerator, type MenuCommandId, type NativeMenuCommandId } from "./menu/menuModel";
import { AppTitleBar } from "./ui/TitleBar";
import {
  createExampleWorkspace,
  createMemoryProject,
  createProjectOnDisk,
  openProjectAtPath,
  openProjectFolder,
  reconnectWorkspaceServer,
  roomWorkspaceFromSnapshot,
  writeProjectConfigText,
  type OpenedProject
} from "./workspace/fileSystem";
import { FileTree } from "./workspace/FileTree";
import { TabBar } from "./workspace/TabBar";
import { isTabDirty, isWorkspaceReadOnly, type OpenTab, type WorkspaceState } from "./workspace/types";
import { useWorkspace } from "./workspace/useWorkspace";
import { draftAgeLabel } from "./workspace/drafts";
import { layoutBadge, layoutSummary } from "./workspace/layout";
import { applyServerConnect, serverConnectTitle, type ServerConnectResult } from "./workspace/serverConnect";
import { ServerConnectBanner } from "./ui/ServerConnectBanner";
import { RoomExternalBanner, RoomStatusBar } from "./room/RoomStatusBar";
import { RoomHostDialog } from "./room/RoomHostDialog";
import { RoomJoinDialog } from "./room/RoomJoinDialog";
import { permissionLabel } from "./room/roomUi";
import { useRoom } from "./room/useRoom";

type Screen = "launcher" | "editor";

function normalizeSettings(value: unknown): EditorSettings | null {
  if (!value || typeof value !== "object") {
    return null;
  }
  return sanitizeEditorSettings(value as Partial<EditorSettings>);
}

const EXAMPLE_PROJECT_NAME = "예제 프로젝트";

/** Electron인데 preload를 읽지 못했을 때 보여 주는 경고 */
const PRELOAD_NOTICE: ErrorNotice = {
  title: "데스크톱 기능(preload)을 불러오지 못했습니다",
  message:
    "폴더 선택·저장·프로젝트 열기가 동작하지 않습니다. 앱을 다시 빌드(npm run build)한 뒤 실행해 주세요.",
  hint: "지금도 새 프로젝트는 메모리 프로젝트로 만들 수 있습니다."
};

export function App() {
  const { theme } = useTheme();
  /** Electron 설치형 앱인지 · 어느 OS 인지 (브라우저 미리보기에서는 "web") */
  const isElectron = typeof window !== "undefined" && Boolean(window.skriptApi);
  const platform = window.skriptApi?.platform ?? "web";

  const [screen, setScreen] = useState<Screen>("launcher");
  const [status, setStatus] = useState("새 프로젝트를 만들거나 최근 프로젝트를 여세요.");
  const [environment, setEnvironment] = useState<EnvironmentConfig | null>(null);
  const [projectName, setProjectName] = useState("");
  const [projectCreatedAt, setProjectCreatedAt] = useState<string | null>(null);
  const [recents, setRecents] = useState<RecentProject[]>(() => loadRecents());
  const [busy, setBusy] = useState(false);
  const [newProjectOpen, setNewProjectOpen] = useState(false);
  const [addonsOpen, setAddonsOpen] = useState(false);
  const [focusAddonId, setFocusAddonId] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsSection, setSettingsSection] = useState<"library" | null>(null);
  const [tutorialOpen, setTutorialOpen] = useState(false);
  /** RCON 설정 모달 (리로드) */
  const [rconSettingsOpen, setRconSettingsOpen] = useState(false);
  /** 이 프로젝트의 RCON 주소 (비밀번호는 앱 데이터에만 저장) */
  const [rconConfig, setRconConfig] = useState<RconConfig>(() => defaultRconConfig());
  /** 마지막 리로드 결과 (서버 콘솔 응답 배너) */
  const [reloadOutcome, setReloadOutcome] = useState<ReloadOutcome | null>(null);
  const [reloading, setReloading] = useState(false);
  /** 시각 도구 팔레트(Ctrl+I) */
  const [toolsOpen, setToolsOpen] = useState(false);
  /** 도움말 · 처음 쓰는 분을 위한 안내 */
  const [helpOpen, setHelpOpen] = useState(false);
  /** 오른쪽 패널이 무엇을 보여 줄지 — 코드 흐름 / 문법 위키 */
  const [inspectorTab, setInspectorTab] = useState<"flow" | "wiki">("flow");
  /** 시작 화면·에디터 어디서든 열 수 있는 문법 위키 모달 */
  const [wikiOpen, setWikiOpen] = useState(false);
  /** 시작 화면에서 위키를 열 때 넘겨받은 기준(런처 기본 버전) — 프로젝트가 없을 때 씁니다. */
  const [launcherWikiTarget, setLauncherWikiTarget] = useState<WikiTarget | null>(null);
  /** 하단 상태줄에만 두면 놓치는 실패(프로젝트 열기·최근 프로젝트 등)를 화면에 띄웁니다. */
  const [errorNotice, setErrorNotice] = useState<ErrorNotice | null>(null);
  /** 서버 폴더를 열었을 때 자동으로 연결한 결과 (RCON·애드온·버전) */
  const [serverConnect, setServerConnect] = useState<{ title: string | null; result: ServerConnectResult } | null>(null);
  /** 환경 메뉴를 단축키로 열기 위한 신호 (값이 바뀔 때마다 메뉴가 열립니다) */
  const [environmentMenuToken, setEnvironmentMenuToken] = useState(0);
  /** 원격 방 — 방 열기(호스팅) 모달 / 방 입장 모달 (v2.15) */
  const [roomHostOpen, setRoomHostOpen] = useState(false);
  const [roomJoinOpen, setRoomJoinOpen] = useState(false);

  /**
   * 문법 위키의 호환성 판정 기준 — 지금 프로젝트의 MC/Skript 버전과 추가한 애드온.
   * 이 값이 위키의 "✓ 현재 버전 호환 / ⚠ MC x+ 필요 / 🔌 SkBee 필요" 판정에 쓰입니다.
   */
  const projectWikiTarget = useMemo<WikiTarget | null>(() => {
    if (!environment) {
      return null;
    }
    return {
      label: "현재 프로젝트",
      minecraftVersion: environment.minecraftVersion,
      skriptVersion: environment.skriptVersion,
      addonIds: environment.addons,
      addonNames: (environment.customAddons ?? []).filter((entry) => entry.enabled !== false).map((entry) => entry.name)
    };
  }, [environment]);
  /** 시작 화면에는 프로젝트가 없으니 기본값(최신 버전) 기준으로 보여 줍니다. */
  const defaultWikiTarget = useMemo<WikiTarget>(() => {
    const defaults = createDefaultEnvironment();
    return {
      label: "런처 기본값",
      minecraftVersion: defaults.minecraftVersion,
      skriptVersion: defaults.skriptVersion,
      addonIds: []
    };
  }, []);

  const openSettings = useCallback((section: "library" | null = null) => {
    setSettingsSection(section);
    setSettingsOpen(true);
  }, []);

  const [editorSettings, setEditorSettings] = usePersistentState<EditorSettings>(
    "skripttool.editor.v2",
    defaultEditorSettings,
    normalizeSettings
  );

  const [shortcuts, setShortcuts] = usePersistentState<ShortcutBinding[]>(
    "skripttool.shortcuts.v1",
    defaultShortcutBindings,
    sanitizeShortcutBindings
  );

  const {
    version: appVersion,
    status: updateStatus,
    prompt: updatePrompt,
    check: checkUpdates,
    startUpdate: startUpdateDownload,
    laterUpdate,
    dismissUpdatePrompt,
    reopenUpdatePrompt,
    install: installUpdate
  } = useUpdater();

  const {
    workspace,
    tabs,
    activeTab,
    activePath,
    hasDirtyTabs,
    loadWorkspace,
    closeWorkspace,
    openFile,
    refresh,
    createFile,
    createFolder,
    saveTab,
    saveTabAs,
    renameFile,
    deleteFile,
    updateContent,
    closeTab,
    activateTab,
    pendingRestore,
    restorePendingDraft,
    discardPendingDraft,
    externalChange,
    reloadExternal,
    dismissExternal
  } = useWorkspace(setStatus);

  /** 원격 방에 읽기 전용으로 들어왔는지 (저장·만들기·삭제 잠금) */
  const readOnly = isWorkspaceReadOnly(workspace);

  /** 방 연결이 끊겼을 때(강퇴·방 닫힘·네트워크) — 편집 화면을 정리하고 이유를 알립니다. */
  const handleRoomDropped = useCallback(
    (message: string) => {
      setErrorNotice({
        title: "방 연결이 끊겼습니다",
        message,
        hint: "방장에게 새 방 코드를 받아 다시 입장해 주세요. 편집하던 내용은 임시 저장되어 있습니다."
      });
      closeWorkspace();
      setScreen("launcher");
      setEnvironment(null);
      setProjectName("");
      setStatus(message);
    },
    [closeWorkspace]
  );

  /** 원격 방 상태 (호스트·게스트) — 상단 배지와 모달이 씁니다. */
  const room = useRoom({ onStatus: setStatus, onDropped: handleRoomDropped });

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [inspectorOpen, setInspectorOpen] = useState(true);
  /** 에디터가 없어도 위키 탭은 열 수 있습니다. */
  const inspectorVisible = inspectorOpen && (Boolean(activeTab) || inspectorTab === "wiki");
  /** 파일이 없으면 코드 흐름을 보여 줄 수 없어 위키로 대신 보여 줍니다. */
  const inspectorTabShown: "flow" | "wiki" = inspectorTab === "flow" && !activeTab ? "wiki" : inspectorTab;
  const [creatingFile, setCreatingFile] = useState(false);
  const [pendingClose, setPendingClose] = useState<OpenTab | null>(null);
  const [pendingHome, setPendingHome] = useState(false);
  const [cursor, setCursor] = useState({ line: 1, column: 1 });
  /** 파일 줄 수 (복구 안내에 사용) */
  const countLinesOf = (text: string) => text.split(/\r\n|\r|\n/).length;

  const editorRef = useRef<editor.IStandaloneCodeEditor | null>(null);
  /** preload가 오래된 빌드면 폴더 선택 메서드가 없을 수 있어 메서드까지 확인합니다. */
  const canPickLocation = typeof window.skriptApi?.pickProjectLocation === "function";
  /**
   * Electron으로 실행 중인데 preload가 없으면 폴더 선택·저장·프로젝트 열기가
   * 모두 조용히 막힙니다. 메모리 프로젝트로만 돌아가고 있다는 것을 바로 알려 줍니다.
   */
  const preloadMissing =
    typeof navigator !== "undefined" && /Electron/i.test(navigator.userAgent) && !window.skriptApi;
  const [preloadDismissed, setPreloadDismissed] = useState(false);
  /** 화면에 띄울 오류: 방금 실패한 일이 있으면 그것을, 아니면 preload 경고를 보여 줍니다. */
  const visibleError = errorNotice ?? (preloadMissing && !preloadDismissed ? PRELOAD_NOTICE : null);
  const dismissError = () => {
    setErrorNotice(null);
    setPreloadDismissed(true);
  };

  const diagnostics = useMemo(
    () => (activeTab && environment ? analyzeDiagnostics(activeTab.content, { environment }) : []),
    [activeTab, environment]
  );
  const counts = useMemo(() => countDiagnostics(diagnostics), [diagnostics]);
  const lineCount = useMemo(() => (activeTab ? activeTab.content.split(/\r\n|\r|\n/).length : 0), [activeTab]);

  useEffect(() => {
    setCursor({ line: 1, column: 1 });
  }, [activePath]);

  // 프로젝트 버전·애드온과 열린 파일들을 자동완성 공급자에게 넘깁니다.
  // 공급자는 후보를 만들 때 이 값을 읽으므로, 설정을 바꿔도 에디터를 다시 열 필요가 없습니다.
  useEffect(() => {
    setCompletionProject(environment);
  }, [environment]);

  useEffect(() => {
    setCompletionDocuments(
      tabs.map((tab) => ({ path: tab.path, name: tab.name, content: tab.content })),
      activePath
    );
  }, [tabs, activePath]);

  const remember = useCallback((state: WorkspaceState, name: string, env: EnvironmentConfig) => {
    if (state.kind === "memory") {
      return;
    }
    const entry: RecentProject = {
      id: state.root.path,
      name,
      path: state.root.path,
      kind: state.kind,
      minecraftVersion: env.minecraftVersion,
      skriptVersion: env.skriptVersion,
      addonCount: env.addons.length + (env.customAddons ?? []).filter((entry) => entry.enabled !== false).length,
      openedAt: new Date().toISOString()
    };
    setRecents((previous) => rememberProject(previous, entry));
  }, []);

  const jumpToLine = useCallback((line: number) => {
    const mounted = editorRef.current;
    if (!mounted) {
      setCursor({ line, column: 1 });
      return;
    }
    mounted.revealLineInCenter(line);
    mounted.setPosition({ lineNumber: line, column: 1 });
    mounted.focus();
  }, []);

  const startNewFile = useCallback(() => {
    setSidebarOpen(true);
    setCreatingFile(true);
  }, []);

  /** 문법 위키의 '삽입' — 지금 보고 있는 에디터 커서 자리에 코드를 넣습니다. */
  const insertFromWiki = useCallback((code: string, label: string) => {
    const inserted = insertSnippet(code);
    setStatus(
      inserted
        ? `문법 위키 · ${label} 코드를 커서 위치에 넣었습니다.`
        : "문법 위키 · 코드를 넣을 파일을 먼저 열어 주세요."
    );
  }, []);

  /** 우측 패널을 문법 위키로 엽니다 (이미 열려 있으면 코드 흐름으로 되돌립니다). */
  const toggleWikiPanel = useCallback(() => {
    if (inspectorOpen && inspectorTab === "wiki") {
      setInspectorTab("flow");
      return;
    }
    setInspectorTab("wiki");
    setInspectorOpen(true);
  }, [inspectorOpen, inspectorTab]);

  /** `applyOpened` : 열린 폴더/생성된 프로젝트를 편집 화면으로 올립니다. */
  const applyOpened = useCallback(
    async (opened: OpenedProject) => {
      setErrorNotice(null);
      // 방에 접속한 채 다른 폴더·프로젝트를 열면 방에서 먼저 나갑니다.
      if (opened.state.kind !== "room" && room.guestState) {
        await room.leave();
      }
      const parsed = parseProjectConfig(opened.configText, opened.state.root.name);
      const baseEnv = environmentOf(parsed.config);
      // 서버 폴더(또는 plugins 폴더)를 열었으면 plugins 의 애드온·버전과
      // server.properties 의 RCON 을 프로젝트 설정에 자동으로 맞춥니다.
      const detected = opened.server ? applyServerConnect(baseEnv, opened.server) : null;
      const env = detected?.environment ?? baseEnv;
      const nextRcon = parsed.config.rcon ?? detected?.rcon ?? defaultRconConfig();
      await loadWorkspace(opened.state);
      setProjectName(parsed.config.name);
      setProjectCreatedAt(parsed.config.createdAt ?? null);
      setEnvironment(env);
      setRconConfig(nextRcon);
      setReloadOutcome(null);
      setServerConnect(
        detected && detected.notes.length > 0 ? { title: serverConnectTitle(opened.server ?? null, detected), result: detected } : null
      );
      setScreen("editor");
      const isRoom = opened.state.kind === "room";
      if (!isRoom) {
        setRecents((previous) => {
          if (opened.state.kind === "memory") {
            return previous;
          }
          return rememberProject(previous, {
            id: opened.state.root.path,
            name: parsed.config.name,
            path: opened.state.root.path,
            kind: opened.state.kind,
            minecraftVersion: env.minecraftVersion,
            skriptVersion: env.skriptVersion,
            addonCount: env.addons.length + (env.customAddons ?? []).filter((entry) => entry.enabled !== false).length,
            openedAt: new Date().toISOString()
          });
        });
      }

      if (isRoom) {
        // 방의 `.skripttool.json` 은 방장 컴퓨터의 것입니다. 참가자는 고치지 않습니다.
        const info = opened.state.room;
        setStatus(
          `원격 방 입장 완료 · ${info?.roomName ?? ""} · ${info?.nickname ?? ""} (${permissionLabel(
            info?.permission
          )}) · 저장하면 방장 폴더에 바로 반영됩니다`
        );
        return;
      }

      const rconNeedsSave = Boolean(detected?.rcon && !parsed.config.rcon);
      if (!opened.configText || parsed.recovered || detected?.changed || rconNeedsSave) {
        const config = buildProjectConfig(parsed.config.name, env, {
          createdAt: parsed.config.createdAt,
          rcon: nextRcon
        });
        await writeProjectConfigText(opened.state, serializeProjectConfig(config));
        setStatus(
          opened.configText && !parsed.recovered
            ? `${parsed.config.name}: 서버에서 읽은 애드온·버전·RCON 설정을 저장했습니다.`
            : opened.configText
              ? `${parsed.config.name}: 설정 파일을 읽지 못해 기본값으로 열고 새로 저장했습니다.`
              : `${parsed.config.name} 폴더에 설정 파일이 없어 기본값으로 열고 .skripttool.json을 저장했습니다.`
        );
      } else {
        const layoutNote =
          opened.state.layout && opened.state.layout.kind !== "scripts"
            ? ` · ${layoutSummary(opened.state.layout)}`
            : "";
        setStatus(
          `${parsed.config.name} 열기 완료 · MC ${env.minecraftVersion} · Skript ${env.skriptVersion} · 애드온 ${env.addons.length}${layoutNote}`
        );
      }
    },
    [loadWorkspace, room]
  );

  const handleCreateProject = useCallback(
    async (spec: NewProjectSpec) => {
      const config = buildProjectConfig(spec.name, spec.environment);
      const configText = serializeProjectConfig(config);
      const mainContent = newProjectMainScript(spec.name, spec.environment);

      let opened: OpenedProject;
      if (canPickLocation && spec.parentPath) {
        opened = await createProjectOnDisk(spec.parentPath, spec.name, configText, mainContent);
      } else {
        const memory = createMemoryProject(spec.name, mainContent, configText);
        opened = { state: memory.state, configText };
      }

      await applyOpened(opened);
      setNewProjectOpen(false);
      setStatus(
        `"${spec.name}" 프로젝트를 만들었습니다 · MC ${spec.environment.minecraftVersion} · Skript ${
          spec.environment.skriptVersion
        } · 애드온 ${spec.environment.addons.length}`
      );
    },
    [applyOpened, canPickLocation]
  );

  const handleOpenProject = useCallback(async () => {
    setBusy(true);
    try {
      const opened = await openProjectFolder();
      if (!opened) {
        return;
      }
      await applyOpened(opened);
    } catch (error) {
      const message = describeError(error);
      setStatus(`프로젝트 열기 실패: ${message}`);
      setErrorNotice({
        title: "프로젝트를 열지 못했습니다",
        message,
        hint: "폴더에 접근 권한이 있는지 확인한 뒤 아래 버튼으로 다시 시도하거나, 새 프로젝트를 만들어 보세요."
      });
    } finally {
      setBusy(false);
    }
  }, [applyOpened]);

  const handleOpenRecent = useCallback(
    async (recent: RecentProject) => {
      if (recent.kind !== "electron") {
        setStatus("브라우저 폴더는 보안상 경로로 다시 열 수 없습니다. '프로젝트 열기'로 직접 선택해 주세요.");
        return;
      }
      setBusy(true);
      try {
        const opened = await openProjectAtPath(recent.path);
        await applyOpened(opened);
      } catch (error) {
        const message = describeError(error);
        setStatus(`프로젝트를 열지 못했습니다: ${message}`);
        setErrorNotice({
          title: `'${recent.name}' 프로젝트를 열지 못했습니다`,
          message,
          hint: `${recent.path} · 실패한 항목은 최근 목록에서 지웠습니다. 다른 폴더를 고르려면 '프로젝트 열기'를 쓰세요.`
        });
        setRecents((previous) => forgetProject(previous, recent.id));
      } finally {
        setBusy(false);
      }
    },
    [applyOpened]
  );

  const handleBrowseExample = useCallback(async () => {
    const env = createDefaultEnvironment();
    const configText = serializeProjectConfig(buildProjectConfig(EXAMPLE_PROJECT_NAME, env));
    const example = createExampleWorkspace(configText);
    await loadWorkspace(example.state);
    setProjectName(EXAMPLE_PROJECT_NAME);
    setProjectCreatedAt(null);
    setEnvironment(env);
    setScreen("editor");
    setStatus("예제 워크스페이스 · examples/diagnostics.sk 에서 줄 색(빨간줄·노란줄)을 확인해 보세요.");
  }, [loadWorkspace]);

  /** 환경(버전·애드온) 변경 → .skripttool.json 즉시 저장 + 최근 목록 갱신 */
  const persistEnvironment = useCallback(
    async (next: EnvironmentConfig, note: string) => {
      setEnvironment(next);
      if (!workspace) {
        setStatus(note);
        return;
      }
      if (workspace.kind === "room") {
        // 방의 버전·애드온 설정은 방장 폴더의 `.skripttool.json` 이 기준입니다.
        setStatus(`${note} · 원격 방에서는 내 화면에만 적용되고 방장 폴더 설정은 바뀌지 않습니다.`);
        return;
      }
      try {
        const config = buildProjectConfig(projectName || workspace.root.name, next, {
          createdAt: projectCreatedAt ?? undefined,
          rcon: rconConfig
        });
        await writeProjectConfigText(workspace, serializeProjectConfig(config));
        remember(workspace, config.name, next);
        setStatus(`${note} · ${PROJECT_CONFIG_FILE} 저장됨`);
      } catch (error) {
        setStatus(`${note} · 설정 저장 실패: ${describeError(error)}`);
      }
    },
    [projectCreatedAt, projectName, rconConfig, remember, workspace]
  );

  /** RCON 주소는 .skripttool.json 에 저장하고, 비밀번호는 main 이 앱 데이터에 따로 저장합니다. */
  /**
   * "서버 다시 연결" — server.properties 를 직접 고쳤거나 처음 열 때 RCON 이 꺼져 있던 경우,
   * 서버 폴더를 다시 읽어 RCON·애드온·버전을 지금 환경에 반영합니다.
   */
  const handleReconnectServer = useCallback(async () => {
    if (!workspace || !environment) {
      return;
    }
    try {
      const info = await reconnectWorkspaceServer(workspace);
      if (!info) {
        setStatus("서버 자동 연결은 데스크톱 앱에서 서버 폴더를 열었을 때만 됩니다.");
        return;
      }
      const applied = applyServerConnect(environment, info);
      setEnvironment(applied.environment);
      if (applied.rcon) {
        setRconConfig(applied.rcon);
      }
      setServerConnect({ title: serverConnectTitle(info, applied), result: applied });
      if (applied.changed) {
        const config = buildProjectConfig(projectName || workspace.root.name, applied.environment, {
          createdAt: projectCreatedAt ?? undefined,
          rcon: applied.rcon ?? rconConfig
        });
        await writeProjectConfigText(workspace, serializeProjectConfig(config));
      }
      setStatus(applied.notes[0] ?? "서버 폴더를 다시 읽었습니다.");
    } catch (error) {
      setStatus(`서버 다시 연결 실패: ${describeError(error)}`);
    }
  }, [environment, projectCreatedAt, projectName, rconConfig, workspace]);

  const persistRconConfig = useCallback(
    async (next: RconConfig) => {
      setRconConfig(next);
      if (!workspace || !environment) {
        return;
      }
      if (workspace.kind === "room") {
        setStatus("RCON 리로드는 방장(A컴)만 할 수 있습니다. 참가자가 저장하면 방장 폴더에 바로 저장됩니다.");
        return;
      }
      try {
        const config = buildProjectConfig(projectName || workspace.root.name, environment, {
          createdAt: projectCreatedAt ?? undefined,
          rcon: next
        });
        await writeProjectConfigText(workspace, serializeProjectConfig(config));
        setStatus(`RCON 주소 ${rconEndpointLabel(next)} 저장됨 · 비밀번호는 앱 데이터에만 둡니다.`);
      } catch (error) {
        setStatus(`RCON 주소 저장 실패: ${describeError(error)}`);
      }
    },
    [environment, projectCreatedAt, projectName, workspace]
  );

  /**
   * 🔄 리로드 — 미저장 변경을 먼저 저장하고, 서버 RCON 으로 `sk reload` 를 보냅니다.
   * 응답은 배너·상태줄에 그대로 보여 줍니다.
   */
  const handleReload = useCallback(
    async (scope: ReloadScope) => {
      const api = window.skriptApi;
      const scriptPath = scope === "file" ? activeTab?.relativePath ?? null : null;
      if (workspace && workspace.kind === "room") {
        const outcome: ReloadOutcome = {
          ok: false,
          command: "",
          response: "",
          message:
            "RCON 리로드는 방장(A컴)만 할 수 있습니다. 참가자가 저장한 스크립트도 방장 폴더에 바로 저장되니, 방장이 A컴에서 리로드하면 됩니다.",
          scope,
          scriptName: scriptPath,
          at: new Date().toISOString()
        };
        setReloadOutcome(outcome);
        setStatus(reloadStatusLine(outcome));
        return;
      }
      if (!workspace || workspace.kind !== "electron" || !api?.rcon) {
        const outcome: ReloadOutcome = {
          ok: false,
          command: "",
          response: "",
          message: "리로드는 데스크톱 앱에서 서버 plugins 폴더(또는 스크립트 폴더)를 연 때만 됩니다.",
          scope,
          scriptName: scriptPath,
          at: new Date().toISOString()
        };
        setReloadOutcome(outcome);
        setStatus(reloadStatusLine(outcome));
        return;
      }
      if (scope === "file" && !activeTab) {
        setStatus("리로드할 파일을 먼저 열어 주세요.");
        return;
      }
      setReloading(true);
      try {
        // 저장하지 않은 변경이 있으면 먼저 저장합니다. (서버가 최신 파일을 읽도록)
        // 전체 리로드는 모든 파일을 다시 읽으므로 열린 탭 전부를 저장합니다.
        const dirtyTabs = tabs.filter((tab) => isTabDirty(tab));
        const toSave = scope === "all" ? dirtyTabs : dirtyTabs.filter((tab) => tab.path === activeTab?.path);
        for (const tab of toSave) {
          const saved = await saveTab(tab.path);
          if (!saved) {
            const outcome: ReloadOutcome = {
              ok: false,
              command: "",
              response: "",
              message: `${tab.name} 을(를) 저장하지 못해 리로드를 멈췄습니다.`,
              scope,
              scriptName: scriptPath,
              at: new Date().toISOString()
            };
            setReloadOutcome(outcome);
            setStatus(reloadStatusLine(outcome));
            return;
          }
        }
        const result = await api.rcon.reload(rconConfig.host, rconConfig.port, scriptPath);
        const outcome: ReloadOutcome = {
          ok: result.ok,
          command: result.command,
          response: result.response,
          message: result.message,
          elapsedMs: result.elapsedMs,
          scope,
          scriptName: scriptPath,
          at: new Date().toISOString()
        };
        setReloadOutcome(outcome);
        setStatus(reloadStatusLine(outcome));
      } catch (error) {
        const outcome: ReloadOutcome = {
          ok: false,
          command: "",
          response: "",
          message: describeError(error),
          scope,
          scriptName: scriptPath,
          at: new Date().toISOString()
        };
        setReloadOutcome(outcome);
        setStatus(reloadStatusLine(outcome));
      } finally {
        setReloading(false);
      }
    },
    [activeTab, rconConfig.host, rconConfig.port, saveTab, tabs, workspace]
  );

  /** 방 입장 성공 → 참가자용 워크스페이스로 편집 화면을 엽니다. */
  const handleJoinedRoom = useCallback(
    async (snapshot: RoomGuestSnapshotDto) => {
      await applyOpened({ state: roomWorkspaceFromSnapshot(snapshot), configText: snapshot.config });
    },
    [applyOpened]
  );

  /** 방에서 나가기 — 저장하지 않은 파일은 먼저 저장을 시도합니다. */
  const handleLeaveRoom = useCallback(async () => {
    for (const tab of tabs) {
      if (isTabDirty(tab) && !readOnly) {
        const saved = await saveTab(tab.path);
        if (!saved) {
          setStatus(`${tab.name} 저장에 실패해 방에서 나가지 않았습니다.`);
          return;
        }
      }
    }
    await room.leave();
    closeWorkspace();
    setScreen("launcher");
    setEnvironment(null);
    setProjectName("");
    setStatus("방에서 나왔습니다.");
  }, [closeWorkspace, readOnly, room, saveTab, tabs]);

  const handleQuickAddAddon = useCallback(
    (addonId: string) => {
      if (!environment) {
        return;
      }
      const result = toggleAddon(environment, addonId);
      const addonName = findAddonPackage(addonId)?.name ?? addonId;
      if (result.blockedReason) {
        setFocusAddonId(addonId);
        setAddonsOpen(true);
        setStatus(`${addonName}을(를) 추가할 수 없습니다: ${result.blockedReason}`);
        return;
      }
      void persistEnvironment(
        result.environment,
        result.added
          ? `${addonName} 애드온을 추가했습니다. 진단과 자동완성이 갱신됩니다.`
          : `${addonName} 애드온을 제거했습니다.`
      );
    },
    [environment, persistEnvironment]
  );

  useEffect(() => {
    setAddonFixHandler(handleQuickAddAddon);
    return () => setAddonFixHandler(null);
  }, [handleQuickAddAddon]);

  const goHome = useCallback(() => {
    setScreen("launcher");
    closeWorkspace();
    setEnvironment(null);
    setProjectName("");
    setProjectCreatedAt(null);
    setErrorNotice(null);
    setReloadOutcome(null);
    setRconConfig(defaultRconConfig());
    setStatus("새 프로젝트를 만들거나 최근 프로젝트를 여세요.");
  }, [closeWorkspace]);

  const requestGoHome = useCallback(() => {
    if (hasDirtyTabs) {
      setPendingHome(true);
      return;
    }
    goHome();
  }, [goHome, hasDirtyTabs]);

  /** 단축키 액션 중 '도구 열기'를 실행합니다. */
  const runToolShortcut = useCallback(
    (tool: ShortcutToolId) => {
      switch (tool) {
        case "open-tools":
          if (!workspace) {
            setStatus("프로젝트를 연 뒤에 도구 팔레트를 쓸 수 있습니다.");
            return;
          }
          setToolsOpen((value) => !value);
          return;
        case "toggle-inspector":
          if (!workspace) {
            setStatus("프로젝트를 연 뒤에 코드 흐름 패널을 쓸 수 있습니다.");
            return;
          }
          setInspectorOpen((value) => !value);
          return;
        case "toggle-sidebar":
          if (!workspace) {
            setStatus("프로젝트를 연 뒤에 파일 목록을 쓸 수 있습니다.");
            return;
          }
          setSidebarOpen((value) => !value);
          return;
        case "open-settings":
          openSettings(null);
          return;
        case "open-tutorial":
          setTutorialOpen(true);
          return;
        case "open-environment":
          if (!environment) {
            setStatus("프로젝트를 열면 환경(MC/Skript/애드온) 메뉴를 쓸 수 있습니다.");
            return;
          }
          setEnvironmentMenuToken((value) => value + 1);
          return;
        case "open-addons":
          if (!environment) {
            setStatus("프로젝트를 연 뒤에 확장을 관리할 수 있습니다.");
            return;
          }
          setFocusAddonId(null);
          setAddonsOpen(true);
          return;
        case "save-file":
          if (!activeTab) {
            setStatus("저장할 파일이 없습니다.");
            return;
          }
          void saveTab();
          return;
        case "new-file":
          if (!workspace) {
            setStatus("프로젝트를 연 뒤에 파일을 만들 수 있습니다.");
            return;
          }
          startNewFile();
          return;
        case "open-project":
          void handleOpenProject();
          return;
      }
    },
    [activeTab, environment, handleOpenProject, openSettings, saveTab, startNewFile, workspace]
  );

  /**
   * 예전 네이티브 메뉴의 role 몫(실행 취소·복사·붙여넣기·개발자 도구·종료).
   * Electron 에서는 main 이 webContents 로 실행하고, 브라우저 미리보기에서는 편집 명령만 직접 합니다.
   */
  const runNativeMenuCommand = useCallback(
    (command: NativeMenuCommandId) => {
      const exec = window.skriptApi?.menu?.exec;
      if (typeof exec === "function") {
        void exec(command).catch(() => undefined);
        return;
      }
      const fallback: Partial<Record<NativeMenuCommandId, string>> = {
        "edit-undo": "undo",
        "edit-redo": "redo",
        "edit-cut": "cut",
        "edit-copy": "copy",
        "edit-paste": "paste",
        "edit-select-all": "selectAll"
      };
      const browserCommand = fallback[command];
      if (!browserCommand) {
        setStatus("이 기능은 설치형 앱에서만 동작합니다.");
        return;
      }
      try {
        document.execCommand(browserCommand);
      } catch {
        setStatus("편집 명령을 실행하지 못했습니다. 입력란을 먼저 눌러 주세요.");
      }
    },
    []
  );

  /**
   * 앱 메뉴(파일·편집·보기·도움말)의 명령 한 곳.
   * 커스텀 타이틀바 메뉴와 Electron 네이티브 메뉴(macOS) 모두 이 함수로 들어옵니다.
   */
  const runMenuCommand = useCallback(
    (command: MenuCommandId) => {
      switch (command) {
        case "new-project":
          setNewProjectOpen(true);
          return;
        case "open-project":
          void handleOpenProject();
          return;
        case "open-room":
          setRoomHostOpen(true);
          return;
        case "join-room":
          setRoomJoinOpen(true);
          return;
        case "new-file":
          runToolShortcut("new-file");
          return;
        case "save":
          runToolShortcut("save-file");
          return;
        case "save-as":
          void saveTabAs();
          return;
        case "toggle-sidebar":
          runToolShortcut("toggle-sidebar");
          return;
        case "toggle-inspector":
          runToolShortcut("toggle-inspector");
          return;
        case "open-tutorial":
          runToolShortcut("open-tutorial");
          return;
        case "open-settings":
          runToolShortcut("open-settings");
          return;
        case "check-updates":
          void checkUpdates();
          return;
        default:
          runNativeMenuCommand(command);
          return;
      }
    },
    [checkUpdates, handleOpenProject, runNativeMenuCommand, runToolShortcut, saveTabAs]
  );

  /**
   * Electron 앱 메뉴(파일·편집·보기·도움말)에서 온 액션을 앱의 실제 동작에 연결합니다.
   * preload가 오래된 빌드면 onMenuAction이 없을 수 있어 메서드까지 확인합니다.
   */
  useEffect(() => {
    const api = window.skriptApi;
    if (!api || typeof api.onMenuAction !== "function") {
      return;
    }
    return api.onMenuAction((action) => runMenuCommand(action));
  }, [runMenuCommand]);

  /**
   * 네이티브 메뉴를 걷어낸 뒤(Windows) 비어 버린 메뉴 단축키를 받습니다.
   * Ctrl+Shift+N(새 프로젝트)·Ctrl+Shift+T(튜토리얼)·Ctrl+,(설정)만 여기서 처리하고,
   * Ctrl+S·Ctrl+O 같은 나머지는 아래 기존 키 처리가 이미 맡고 있습니다(중복 실행 방지).
   * macOS 는 시스템 메뉴가 단축키를 가지므로 건너뜁니다.
   */
  useEffect(() => {
    if (platform === "darwin" || !isElectron) {
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat) {
        return;
      }
      const command = matchMenuAccelerator(event, platform);
      if (!command) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      runMenuCommand(command);
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [isElectron, platform, runMenuCommand]);

  /**
   * 테마가 바뀔 때마다 창 상단(타이틀바 오버레이) 색을 맞춥니다.
   * Windows Electron 은 이 값이 없으면 OS 기본(흰색) 타이틀바로 남습니다.
   */
  useEffect(() => {
    window.skriptApi?.chrome?.setTheme({ color: theme.colors.surface, symbolColor: theme.colors.text });
  }, [theme]);

  /**
   * 사용자 단축키는 캡처 단계에서 먼저 처리합니다.
   * Monaco의 Ctrl+I(제안 목록), Ctrl+Shift+F 같은 내장 키바인딩보다 앞서고,
   * 앱의 기본 단축키(Ctrl+S 등)보다도 먼저 실행됩니다.
   */
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat) {
        return;
      }
      const target = event.target as HTMLElement | null;
      const inFormField = Boolean(
        target &&
          (target.tagName === "INPUT" ||
            target.tagName === "TEXTAREA" ||
            target.tagName === "SELECT" ||
            target.isContentEditable)
      );
      const inMonaco = Boolean(
        target && typeof target.closest === "function" && target.closest(".monaco-editor")
      );
      // 설정 입력창 등에서 타이핑할 때는 단축키를 가로채지 않습니다.
      if (inFormField && !inMonaco) {
        return;
      }
      if (!comboFromEvent(event)) {
        return;
      }
      const binding = shortcuts.find((item) => item.enabled && comboMatchesEvent(item.combo, event));
      if (!binding) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();

      if (binding.action.type === "insert") {
        const inserted = insertSnippet(binding.action.code);
        setStatus(
          inserted
            ? `단축키 · ${binding.label} 코드를 넣었습니다.`
            : `'${binding.label}' 단축키는 에디터에서만 코드를 넣을 수 있습니다.`
        );
        return;
      }
      runToolShortcut(binding.action.tool);
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [runToolShortcut, shortcuts]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const mod = event.metaKey || event.ctrlKey;
      if (!mod) {
        return;
      }
      const key = event.key.toLowerCase();
      if (screen === "launcher") {
        if (key === "o") {
          event.preventDefault();
          void handleOpenProject();
        } else if (key === "n") {
          event.preventDefault();
          setNewProjectOpen(true);
        }
        return;
      }
      if (key === "s") {
        event.preventDefault();
        // 다른 이름으로 저장은 Ctrl+Alt+S. Ctrl+Shift+S는 코드 삽입 단축키(기본 프리셋)와 겹치지 않게 비워 둡니다.
        if (event.altKey) {
          void saveTabAs();
        } else if (!event.shiftKey) {
          void saveTab();
        }
      } else if (key === "o") {
        event.preventDefault();
        void handleOpenProject();
      } else if (key === "n") {
        event.preventDefault();
        startNewFile();
      } else if (key === "e") {
        event.preventDefault();
        setFocusAddonId(null);
        setAddonsOpen(true);
      } else if (key === "b") {
        event.preventDefault();
        setSidebarOpen((value) => !value);
      } else if (key === "i" && event.shiftKey) {
        event.preventDefault();
        setInspectorOpen((value) => !value);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleOpenProject, saveTab, saveTabAs, screen, startNewFile]);

  const requestClose = (tab: OpenTab) => {
    if (isTabDirty(tab)) {
      setPendingClose(tab);
      return;
    }
    closeTab(tab.path);
  };

  const saveAndClose = async () => {
    if (!pendingClose) {
      return;
    }
    const saved = await saveTab(pendingClose.path);
    if (saved) {
      closeTab(pendingClose.path);
    }
    setPendingClose(null);
  };

  const saveAllAndGoHome = async () => {
    // 저장에 실패한 파일이 있으면 홈으로 나가지 않습니다.
    // (나가 버리면 디스크에는 예전 내용이 남고, 화면에서도 사라져 고치기 어렵습니다)
    for (const tab of tabs) {
      if (!isTabDirty(tab)) {
        continue;
      }
      const saved = await saveTab(tab.path);
      if (!saved) {
        setStatus(`${tab.name} 저장에 실패해 시작 화면으로 이동하지 않았습니다.`);
        setErrorNotice({
          title: `${tab.name}을(를) 저장하지 못했습니다`,
          message: "폴더 쓰기 권한이나 디스크 공간을 확인한 뒤 다시 시도해 주세요.",
          hint: "편집 내용은 임시 저장되어 있으니, 이 프로젝트를 다시 열면 복구할 수 있습니다."
        });
        return;
      }
    }
    setPendingHome(false);
    goHome();
  };

  const kindLabel =
    workspace?.kind === "electron"
      ? "로컬 폴더"
      : workspace?.kind === "browser"
        ? "브라우저 폴더"
        : workspace?.kind === "room"
          ? "원격 방"
          : "메모리 프로젝트";
  const layoutTag = layoutBadge(workspace?.layout);
  const configPathLabel = workspace
    ? workspace.kind === "electron"
      ? `${workspace.root.path}/${PROJECT_CONFIG_FILE}`
      : workspace.kind === "browser"
        ? `${PROJECT_CONFIG_FILE} (브라우저 폴더)`
        : workspace.kind === "room"
          ? `${PROJECT_CONFIG_FILE} (원격 방 · 방장 폴더)`
          : `${PROJECT_CONFIG_FILE} (메모리 · 저장 안 됨)`
    : PROJECT_CONFIG_FILE;

  const showEditor = screen === "editor" && workspace && environment;

  return (
    <div className="app-frame">
      <AppTitleBar
        appVersion={appVersion}
        platform={platform}
        isElectron={isElectron}
        pendingUpdateVersion={
          updatePrompt.phase !== "idle" && !updatePrompt.open
            ? (updatePrompt.nextVersion ?? updateStatus.version ?? null)
            : null
        }
        onOpenUpdate={reopenUpdatePrompt}
        onCommand={runMenuCommand}
      />
      <RoomStatusBar
        hostState={room.hostState}
        guestState={room.guestState}
        onOpenHost={() => setRoomHostOpen(true)}
        onLeave={() => void handleLeaveRoom()}
      />
      {!showEditor ? (
        <LauncherScreen
          recents={recents}
          busy={busy}
          status={status}
          error={visibleError}
          onDismissError={dismissError}
          onNewProject={() => setNewProjectOpen(true)}
          onOpenProject={() => void handleOpenProject()}
          onOpenRecent={(recent) => void handleOpenRecent(recent)}
          onRemoveRecent={(id) => setRecents((previous) => forgetProject(previous, id))}
          onBrowseExample={() => void handleBrowseExample()}
          onOpenSettings={() => openSettings(null)}
          onOpenRoom={() => setRoomHostOpen(true)}
          onJoinRoom={() => setRoomJoinOpen(true)}
          roomAvailable={room.supported}
          hosting={Boolean(room.hostState?.running)}
          guestInRoom={Boolean(room.guestState)}
          onOpenTutorial={() => setTutorialOpen(true)}
          onOpenWiki={(target) => {
            setLauncherWikiTarget(target ?? defaultWikiTarget);
            setWikiOpen(true);
          }}
          wikiTarget={defaultWikiTarget}
          onOpenHelp={() => setHelpOpen(true)}
          onCheckUpdates={() => void checkUpdates()}
          appVersion={appVersion}
        />
      ) : (
        <div className="app-shell">
          {visibleError && (
            <div className="error-banner-float">
              <ErrorBanner
                notice={visibleError}
                onDismiss={dismissError}
                retry={{ label: "프로젝트 열기 다시 시도", run: () => void handleOpenProject() }}
              />
            </div>
          )}
          <header className="topbar">
            <button className="icon-btn" title="시작 화면으로 (프로젝트 목록)" onClick={requestGoHome} aria-label="시작 화면으로">
              <House size={15} />
            </button>

            <div className="topbar-project" title={workspace?.root.path}>
              <Folder size={13} />
              <span className="project-name">{projectName || workspace?.root.name}</span>
              <span className="project-sep">·</span>
              <span className="project-mode">{kindLabel}</span>
              {layoutTag && <span className="project-layout" title={layoutSummary(workspace?.layout)}>{layoutTag}</span>}
            </div>

            <div className="topbar-spacer" />

            <div className="topbar-actions">
              <button className="mini-btn" onClick={() => setNewProjectOpen(true)} title="새 프로젝트 만들기">
                <FilePlus2 size={13} /> 새 프로젝트
              </button>
              {room.supported && (
                <button
                  className={`icon-btn ${room.hostState?.running ? "active" : ""}`}
                  title={
                    room.hostState?.running
                      ? `방 운영 중 — 코드·비번·참가자 관리 (친구 ${Math.max(0, room.hostState.participants.length - 1)}명 접속)`
                      : "원격 방 — 지금 폴더를 공유해 친구와 함께 편집 (A컴)"
                  }
                  onClick={() => setRoomHostOpen(true)}
                >
                  <RadioTower size={16} />
                </button>
              )}
              {!sidebarOpen && (
                <button className="icon-btn" title="사이드바 열기 (Ctrl/Cmd+B)" onClick={() => setSidebarOpen(true)}>
                  <PanelLeft size={16} />
                </button>
              )}
              {environment && (
                <EnvironmentMenu
                  environment={environment}
                  openToken={environmentMenuToken}
                  onChange={(next, note) => void persistEnvironment(next, note)}
                  onOpenAddons={() => {
                    setFocusAddonId(null);
                    setAddonsOpen(true);
                  }}
                  onOpenLibrary={() => openSettings("library")}
                />
              )}
              <button
                className="icon-btn addon-button"
                title="확장(애드온) 관리 (Ctrl/Cmd+E)"
                onClick={() => {
                  setFocusAddonId(null);
                  setAddonsOpen(true);
                }}
              >
                <Boxes size={16} />
                {environment && environment.addons.length > 0 && (
                  <span className="addon-badge">{environment.addons.length}</span>
                )}
              </button>
              <button
                className={`icon-btn ${toolsOpen ? "active" : ""}`}
                title="도구 팔레트 · 시각 빌더 (Ctrl/Cmd+I)"
                onClick={() => setToolsOpen(true)}
              >
                <Wrench size={15} />
              </button>
              <button
                className={`icon-btn ${inspectorOpen ? "active" : ""}`}
                title="코드 흐름 패널 (Ctrl/Cmd+Shift+I)"
                onClick={() => {
                  if (inspectorOpen && inspectorTab === "flow") {
                    setInspectorOpen(false);
                    return;
                  }
                  setInspectorTab("flow");
                  setInspectorOpen(true);
                }}
              >
                <ListTree size={16} />
              </button>
              <button
                className={`icon-btn ${inspectorOpen && inspectorTab === "wiki" ? "active" : ""}`}
                title={`문법 위키 — event · effect · condition · expression · structure ${wikiEntries.length}개 (우측 패널)`}
                onClick={toggleWikiPanel}
              >
                <BookOpen size={16} />
              </button>
              <button
                className={`icon-btn ${tutorialOpen ? "active" : ""}`}
                title="캠페인 튜토리얼 (Ctrl/Cmd+Shift+T)"
                onClick={() => setTutorialOpen(true)}
              >
                <GraduationCap size={16} />
              </button>
              <button
                className="icon-btn"
                title="도움말 — 시작 가이드 · 진단 색 · 단축키 · 막혔을 때"
                onClick={() => setHelpOpen(true)}
                aria-label="도움말 열기"
              >
                <HelpCircle size={16} />
              </button>
              <button className="icon-btn" title="공용 마크 리소스 라이브러리" onClick={() => openSettings("library")}>
                <Blocks size={16} />
              </button>
              <button className="icon-btn" title="설정 (Ctrl/Cmd+,)" onClick={() => openSettings(null)}>
                <SettingsIcon size={16} />
              </button>
              <button
                className={`version-chip ${updateStatus.state === "available" ? "has-update" : ""}`}
                title={`SkriptTool v${appVersion} · 클릭해서 업데이트 확인`}
                onClick={() => void checkUpdates()}
              >
                v{appVersion}
                {updateStatus.state === "available" && <span className="version-dot" />}
              </button>
            </div>
          </header>

          <div className="app-body">
            {sidebarOpen && (
              <aside className="sidebar">
                <FileTree
                  workspace={workspace!}
                  activePath={activePath}
                  onOpenFile={(node) => void openFile(node)}
                  onOpenFolder={() => void handleOpenProject()}
                  onRefresh={() => void refresh()}
                  onCreateFile={createFile}
                  onCreateFolder={createFolder}
                  onRenameFile={(node, nextName) => renameFile(node.relativePath, nextName)}
                  onDeleteFile={(node) => deleteFile(node.relativePath)}
                  readOnly={readOnly}
                  onCollapse={() => setSidebarOpen(false)}
                  creating={creatingFile}
                  onRequestCreate={() => setCreatingFile(true)}
                  onCancelCreate={() => setCreatingFile(false)}
                />
              </aside>
            )}

            <main className="workbench">
              <TabBar
                tabs={tabs}
                activePath={activePath}
                onActivate={activateTab}
                onClose={requestClose}
                onNewFile={() => {
                  if (readOnly) {
                    setStatus("읽기 전용 권한입니다. 방장에게 편집 권한을 받아야 파일을 만들 수 있습니다.");
                    return;
                  }
                  startNewFile();
                }}
                onSave={() => void saveTab()}
                onSaveAs={() => {
                  if (workspace.kind === "room") {
                    setStatus("원격 방에서는 파일 트리의 이름 바꾸기를 써 주세요.");
                    return;
                  }
                  void saveTabAs();
                }}
                canSave={Boolean(activeTab) && !readOnly}
                onReload={workspace.kind === "room" ? undefined : () => void handleReload("file")}
                onReloadAll={workspace.kind === "room" ? undefined : () => void handleReload("all")}
                onOpenRconSettings={() => setRconSettingsOpen(true)}
                reloading={reloading}
                rconLabel={rconEndpointLabel(rconConfig)}
              />

              <ReloadBanner
                outcome={reloadOutcome}
                onClose={() => setReloadOutcome(null)}
                onOpenSettings={() => setRconSettingsOpen(true)}
              />

              {externalChange && (
                <RoomExternalBanner
                  change={externalChange[1]}
                  onReload={() => void reloadExternal()}
                  onDismiss={dismissExternal}
                />
              )}

              {serverConnect && (
                <ServerConnectBanner
                  title={serverConnect.title}
                  result={serverConnect.result}
                  onClose={() => setServerConnect(null)}
                  onOpenRconSettings={() => setRconSettingsOpen(true)}
                  onReconnect={() => void handleReconnectServer()}
                />
              )}

              <div className={`editor-region ${inspectorVisible ? "with-inspector" : ""}`}>
                <div className="editor-area">
                  {activeTab ? (
                    <SkriptEditor
                      tab={activeTab}
                      theme={theme}
                      settings={editorSettings}
                      diagnostics={diagnostics}
                      readOnly={readOnly}
                      onContentChange={(value) => updateContent(activeTab.path, value)}
                      onCursorChange={(line, column) => setCursor({ line, column })}
                      onEditorReady={(mounted) => {
                        editorRef.current = mounted;
                      }}
                    />
                  ) : (
                    <div className="editor-empty">
                      <FilePlus2 size={20} />
                      <p>왼쪽에서 .sk 파일을 선택하거나 새 파일을 만드세요.</p>
                      {!readOnly && (
                        <button className="ghost-btn" onClick={() => setCreatingFile(true)}>
                          새 파일
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {inspectorVisible && (
                  <div className="inspector-stack">
                    <nav className="inspector-tabs" role="tablist" aria-label="오른쪽 패널">
                      <button
                        role="tab"
                        aria-selected={inspectorTabShown === "flow"}
                        className={`inspector-tab ${inspectorTabShown === "flow" ? "active" : ""}`}
                        onClick={() => setInspectorTab("flow")}
                        disabled={!activeTab}
                        title="지금 파일이 어떤 순서로 실행되는지"
                      >
                        <ListTree size={12} /> 코드 흐름
                      </button>
                      <button
                        role="tab"
                        aria-selected={inspectorTabShown === "wiki"}
                        className={`inspector-tab ${inspectorTabShown === "wiki" ? "active" : ""}`}
                        onClick={() => setInspectorTab("wiki")}
                        title="문법마다 느낌 설명과 예문 5개까지"
                      >
                        <BookOpen size={12} /> 문법 위키
                      </button>
                      <span className="inspector-tab-spacer" />
                      <button
                        className="inspector-tab-close"
                        title="패널 닫기"
                        aria-label="오른쪽 패널 닫기"
                        onClick={() => setInspectorOpen(false)}
                      >
                        <X size={13} />
                      </button>
                    </nav>

                    {inspectorTabShown === "flow" && activeTab ? (
                      <FlowInspector
                        fileName={activeTab.name}
                        content={activeTab.content}
                        cursorLine={cursor.line}
                        onJump={jumpToLine}
                      />
                    ) : (
                      <WikiPanel onInsert={activeTab ? insertFromWiki : undefined} onStatus={setStatus} target={projectWikiTarget} />
                    )}
                  </div>
                )}
              </div>

              <DiagnosticBar
                diagnostics={diagnostics}
                versions={
                  environment
                    ? { minecraftVersion: environment.minecraftVersion, skriptVersion: environment.skriptVersion }
                    : null
                }
                onJump={jumpToLine}
                onAddAddon={handleQuickAddAddon}
                onOpenAddons={() => {
                  setFocusAddonId(null);
                  setAddonsOpen(true);
                }}
              />

              <footer className="statusbar">
                <button
                  className={`status-item status-save ${hasDirtyTabs ? "dirty" : "saved"}`}
                  onClick={() => void saveTab()}
                  disabled={!activeTab}
                  title={hasDirtyTabs ? "저장하지 않은 변경이 있습니다 — 눌러서 저장 (Ctrl/Cmd+S)" : "모든 파일이 저장되었습니다"}
                >
                  {hasDirtyTabs ? <Pencil size={11} /> : <Check size={11} />}
                  {hasDirtyTabs ? "수정됨 · 저장" : "저장됨"}
                </button>
                <span className="status-message">{status}</span>
                <span className="status-spacer" />
                <span className="status-item">
                  Ln {cursor.line}, Col {cursor.column}
                </span>
                <span className="status-item">{lineCount}줄</span>
                <span className={`status-item ${counts.errors > 0 ? "has-error" : ""}`}>
                  오류 {counts.errors} · 경고 {counts.warnings} · 팁 {counts.tips}
                </span>
                <button
                  className="status-item status-link"
                  onClick={() => {
                    setFocusAddonId(null);
                    setAddonsOpen(true);
                  }}
                  title="확장(애드온) 관리"
                >
                  MC {environment?.minecraftVersion} · Skript {environment?.skriptVersion} · 애드온{" "}
                  {(environment?.addons.length ?? 0) +
                    (environment?.customAddons ?? []).filter((entry) => entry.enabled !== false).length}
                </button>
                <button
                  className="status-item status-link"
                  onClick={() => setRconSettingsOpen(true)}
                  title="RCON 리로드 설정 · 서버 콘솔에 sk reload 를 보냅니다"
                >
                  🔄 RCON {rconEndpointLabel(rconConfig)}
                </button>
                <button className="status-item status-link" onClick={() => openSettings("library")} title="공용 마크 리소스 라이브러리">
                  공용 리소스 라이브러리
                </button>
                <span className="status-item status-theme" title="현재 테마">
                  {theme.name}
                </span>
                <button
                  className="status-item status-link"
                  onClick={toggleWikiPanel}
                  title="문법 위키 — event · effect · condition · expression · structure"
                >
                  📖 문법 위키
                </button>
                <button
                  className="status-item status-link"
                  onClick={() => setHelpOpen(true)}
                  title="도움말 — 시작 가이드 · 진단 색 · 단축키"
                >
                  도움말
                </button>
              </footer>
            </main>
          </div>
        </div>
      )}

      <SettingsPanel
        open={settingsOpen}
        onClose={() => {
          setSettingsOpen(false);
          setSettingsSection(null);
        }}
        settings={editorSettings}
        onSettingsChange={setEditorSettings}
        shortcuts={shortcuts}
        onShortcutsChange={setShortcuts}
        onStatus={setStatus}
        minecraftVersion={environment?.minecraftVersion ?? null}
        focusSection={settingsSection}
        appVersion={appVersion}
        updateState={updateStatus.state}
        onCheckUpdates={() => void checkUpdates()}
      />

      <HelpDialog
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
        appVersion={appVersion}
        bindings={shortcuts}
        versions={environment ? { minecraftVersion: environment.minecraftVersion, skriptVersion: environment.skriptVersion } : null}
        onOpenTutorial={() => {
          setHelpOpen(false);
          setTutorialOpen(true);
        }}
        onOpenSettings={() => {
          setHelpOpen(false);
          openSettings(null);
        }}
      />

      <TutorialView
        open={tutorialOpen}
        onClose={() => setTutorialOpen(false)}
        theme={theme}
        settings={editorSettings}
        onStatus={setStatus}
      />

      <WikiDialog
        open={wikiOpen}
        onClose={() => setWikiOpen(false)}
        onInsert={activeTab ? insertFromWiki : undefined}
        onStatus={setStatus}
        target={projectWikiTarget ?? launcherWikiTarget ?? defaultWikiTarget}
      />

      <ToolPalette
        open={toolsOpen}
        onClose={() => setToolsOpen(false)}
        onStatus={setStatus}
        onInsert={(code, label) => {
          const inserted = insertSnippet(code);
          setStatus(
            inserted
              ? `${label} 코드를 커서 위치에 넣었습니다.`
              : "에디터에 코드를 넣지 못했습니다. 파일을 연 뒤 다시 시도해 주세요."
          );
        }}
      />

      <UpdateBanner
        status={updateStatus}
        version={appVersion}
        onCheck={() => void checkUpdates()}
        suppress={updatePrompt.open}
      />

      <UpdatePrompt
        state={updatePrompt}
        currentVersion={appVersion}
        notes={updateStatus.notes ?? null}
        onStart={() => void startUpdateDownload()}
        onInstall={() => void installUpdate()}
        onLater={laterUpdate}
        onDismiss={dismissUpdatePrompt}
      />

      <RoomHostDialog
        open={roomHostOpen}
        hostState={room.hostState}
        currentProject={
          workspace && workspace.kind === "electron"
            ? { name: projectName || workspace.root.name, path: workspace.root.path }
            : null
        }
        onClose={() => setRoomHostOpen(false)}
        onStart={room.startHost}
        onStop={room.stopHost}
        onSetPublicAddress={room.setPublicAddress}
        onSetTunnel={room.setTunnel}
        onSetPermission={room.setParticipantPermission}
        onKick={room.kickParticipant}
        onStatus={setStatus}
      />

      <RoomJoinDialog
        open={roomJoinOpen}
        canJoin={isElectron && room.supported}
        onClose={() => setRoomJoinOpen(false)}
        onJoin={room.join}
        onJoined={handleJoinedRoom}
      />

      <NewProjectDialog
        open={newProjectOpen}
        canPickLocation={canPickLocation}
        defaultName="새 프로젝트"
        onClose={() => setNewProjectOpen(false)}
        onPickLocation={async () => {
          const api = window.skriptApi;
          if (!api || typeof api.pickProjectLocation !== "function") {
            throw new Error(
              "이 빌드에는 폴더 선택 기능이 없습니다. 앱을 다시 빌드(npm run build)한 뒤 실행해 주세요."
            );
          }
          return api.pickProjectLocation();
        }}
        onCreate={handleCreateProject}
      />

      {environment && (
        <AddonManager
          open={addonsOpen}
          environment={environment}
          configPathLabel={configPathLabel}
          focusAddonId={focusAddonId}
          workspace={workspace}
          onClose={() => {
            setAddonsOpen(false);
            setFocusAddonId(null);
          }}
          onChange={(next) => void persistEnvironment(next, "확장 구성을 바꿨습니다.")}
        />
      )}

      <RconSettingsDialog
        open={rconSettingsOpen}
        config={rconConfig}
        workspace={workspace}
        onClose={() => setRconSettingsOpen(false)}
        onConfigChange={(next) => void persistRconConfig(next)}
        onStatus={setStatus}
      />

      {pendingRestore && (
        <div className="modal-backdrop">
          <div className="confirm-dialog draft-restore-dialog" role="dialog" aria-label="저장하지 않은 작업 복구">
            <h3>저장하지 않은 작업이 있습니다</h3>
            <p>
              <strong>{pendingRestore.name}</strong> 파일에 저장하지 않고 닫았던 편집 내용이 남아 있습니다. 어느 상태로 열까요?
            </p>
            <div className="draft-restore-info">
              <span className="draft-chip">임시 저장 · {draftAgeLabel(pendingRestore.draft.updatedAt)}</span>
              <span className="draft-diff">
                저장된 파일 {countLinesOf(pendingRestore.diskContent)}줄 → 마지막 작성 {countLinesOf(pendingRestore.draft.content)}줄
              </span>
            </div>
            <div className="dialog-actions">
              <button className="ghost-btn" onClick={discardPendingDraft}>
                저장된 위치로 돌아오기
              </button>
              <button className="primary-btn" onClick={restorePendingDraft}>
                가장 마지막 작성으로 돌아오기
              </button>
            </div>
          </div>
        </div>
      )}

      {pendingClose && (
        <div
          className="modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setPendingClose(null);
            }
          }}
        >
          <div className="confirm-dialog" role="dialog" aria-label="저장하지 않은 변경">
            <h3>저장하지 않은 변경</h3>
            <p>
              <strong>{pendingClose.name}</strong> 파일에 저장하지 않은 변경이 있습니다.
            </p>
            <div className="dialog-actions">
              <button className="ghost-btn" onClick={() => setPendingClose(null)}>
                취소
              </button>
              <button
                className="ghost-btn danger"
                onClick={() => {
                  closeTab(pendingClose.path);
                  setPendingClose(null);
                }}
              >
                저장 안 함
              </button>
              <button className="primary-btn" onClick={() => void saveAndClose()}>
                저장 후 닫기
              </button>
            </div>
          </div>
        </div>
      )}

      {pendingHome && (
        <div
          className="modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setPendingHome(false);
            }
          }}
        >
          <div className="confirm-dialog" role="dialog" aria-label="시작 화면으로 이동">
            <h3>시작 화면으로 이동</h3>
            <p>저장하지 않은 파일이 있습니다. 홈으로 돌아가기 전에 저장할까요?</p>
            <div className="dialog-actions">
              <button className="ghost-btn" onClick={() => setPendingHome(false)}>
                취소
              </button>
              <button
                className="ghost-btn danger"
                onClick={() => {
                  setPendingHome(false);
                  goHome();
                }}
              >
                저장 안 함
              </button>
              <button className="primary-btn" onClick={() => void saveAllAndGoHome()}>
                모두 저장 후 이동
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
