/// <reference types="vite/client" />

/** vite.config.ts의 define으로 주입되는 package.json 버전 */
declare const __APP_VERSION__: string;

type WorkspaceRootDto = {
  name: string;
  path: string;
};

type TreeNodeDto =
  | { kind: "file"; name: string; path: string; relativePath: string }
  | { kind: "folder"; name: string; path: string; relativePath: string; children: TreeNodeDto[] };

type WorkspaceLayoutDto = {
  kind: "scripts" | "plugins" | "server";
  openedPath: string;
  scriptsRoot: string;
  pluginsRoot: string | null;
  serverDir: string | null;
  note: string;
};

type WorkspaceSnapshotDto = {
  root: WorkspaceRootDto;
  tree: TreeNodeDto[];
  /** 일반 폴더는 kind "scripts". 서버 plugins 폴더·서버 폴더를 고르면 plugins/Skript/scripts 매핑이 담깁니다. */
  layout?: WorkspaceLayoutDto;
};

type OpenedProjectDto = WorkspaceSnapshotDto & {
  /** `.skripttool.json` 원문 (없으면 null) */
  config: string | null;
  /** 서버 폴더(또는 plugins 폴더)를 열었을 때 자동으로 읽어 온 정보 */
  server?: ServerConnectDto | null;
};

type CreatedFileDto = {
  path: string;
  name: string;
  relativePath: string;
};

type SavedFileDto = {
  path: string;
  name: string;
};

type McLibrarySourceTypeDto = "jar" | "resourcepack" | "manual-jar" | "manual-pack";

type McLibraryEntryDto = {
  versionKey: string;
  mcVersion: string | null;
  label: string;
  sourceType: McLibrarySourceTypeDto;
  sourcePath: string | null;
  itemCount: number;
  blockCount: number;
  textureCount: number;
  bytes: number;
  createdAt: string;
};

type McLibraryDetectionDto = {
  mcHome: string | null;
  mcHomeSource: "env" | "default" | null;
  installedVersions: string[];
  latestVersion: string | null;
  resourcePacks: string[];
};

type McLibraryStatusDto = {
  libraryRoot: string;
  entries: McLibraryEntryDto[];
  totalBytes: number;
  detection: McLibraryDetectionDto;
};

type McLibrarySyncResultDto =
  | {
      ok: true;
      reused: boolean;
      matched: "cached" | "exact" | "same-line" | "latest" | "resourcepack" | "manual";
      requestedVersion: string | null;
      substituted: boolean;
      entry: McLibraryEntryDto;
      message: string;
    }
  | {
      ok: false;
      reason: "no-install" | "no-textures" | "invalid-source" | "canceled" | "failed";
      message: string;
    };

type UpdateStateDto =
  | "idle"
  | "checking"
  | "available"
  | "not-available"
  | "downloading"
  | "downloaded"
  | "error"
  | "disabled";

type UpdateStatusDto = {
  state: UpdateStateDto;
  version?: string;
  percent?: number;
  message?: string;
  releaseDate?: string;
  /** 릴리스 노트 (업데이트 팝업에 보여 줍니다) */
  notes?: string | null;
};

/** 새 버전을 찾았을 때(다운로드 전) 오는 알림 */
type UpdateAvailableDto = {
  version: string;
  currentVersion: string;
  releaseDate: string | null;
  notes: string | null;
};

type AppVersionDto = {
  version: string;
  packaged: boolean;
};

type AppMenuActionDto =
  | "new-project"
  | "open-project"
  | "new-file"
  | "save"
  | "save-as"
  | "toggle-sidebar"
  | "toggle-inspector"
  | "open-tutorial"
  | "open-settings"
  | "check-updates";

/** 커스텀 타이틀바 메뉴에서 main 이 직접 실행하는 명령 (예전 네이티브 메뉴의 role) */
type NativeMenuCommandDto =
  | "edit-undo"
  | "edit-redo"
  | "edit-cut"
  | "edit-copy"
  | "edit-paste"
  | "edit-select-all"
  | "toggle-devtools"
  | "quit";

type PluginJarInfoDto = {
  fileName: string;
  path: string;
  name: string;
  version: string;
  description: string;
  main: string;
  apiVersion: string;
  depends: string[];
  softDepends: string[];
  syntaxes: string[];
  skriptAddon: boolean;
  error?: string;
};

type PluginScanResultDto = {
  ok: boolean;
  pluginsRoot: string | null;
  items: PluginJarInfoDto[];
  message: string;
};

/** 서버 폴더를 열 때 Electron이 자동으로 읽고 설정한 결과 */
type ServerConnectDto = {
  ok: boolean;
  kind: "scripts" | "plugins" | "server";
  serverDir: string | null;
  pluginsRoot: string | null;
  properties: { path: string; enableRcon: boolean; port: number; hasPassword: boolean } | null;
  rcon: { host: string; port: number; hasPassword: boolean; autoConnected: boolean; message: string } | null;
  versions: { minecraft: string | null; skript: string | null; minecraftSource: string | null; skriptSource: string | null };
  plugins: Array<{ fileName: string; name: string; version: string; skriptAddon: boolean; error?: string }>;
  /** 이번에 server.properties 를 고쳐 RCON 을 켰는지 */
  autoConfigured: boolean;
  /** 바꾸기 전 원본을 남긴 백업 파일 */
  backupPath: string | null;
  notes: string[];
};

type ServerRconInfoDto = {
  found: boolean;
  serverDir: string | null;
  path?: string;
  enableRcon?: boolean;
  port?: number;
  hasPassword?: boolean;
  message: string;
};

type RconSettingsDto = {
  ok: boolean;
  host?: string;
  port?: number;
  hasPassword?: boolean;
  encryptionAvailable?: boolean;
  storage?: string;
  message?: string;
};

type RconCommandDto = {
  ok: boolean;
  command: string;
  response: string;
  message?: string;
  elapsedMs?: number;
};

type SkriptApi = {
  platform: string;
  openFolder: () => Promise<WorkspaceSnapshotDto | null>;
  refreshFolder: (rootPath: string, openedPath?: string | null) => Promise<WorkspaceSnapshotDto>;
  readFile: (path: string) => Promise<string>;
  writeFile: (path: string, content: string) => Promise<void>;
  createFile: (rootPath: string, relativePath: string, content: string) => Promise<CreatedFileDto>;
  saveFileAs: (suggestedName: string, content: string) => Promise<SavedFileDto | null>;
  pickProjectLocation: () => Promise<string | null>;
  createProject: (
    parentPath: string,
    folderName: string,
    configText: string,
    mainContent: string
  ) => Promise<OpenedProjectDto>;
  openProject: () => Promise<OpenedProjectDto | null>;
  openProjectAt: (targetPath: string) => Promise<OpenedProjectDto>;
  readProjectConfig: (rootPath: string) => Promise<string | null>;
  writeProjectConfig: (rootPath: string, configText: string) => Promise<void>;
  /** Electron 앱 메뉴에서 온 액션. 브라우저 모드에서는 undefined입니다. */
  onMenuAction?: (callback: (action: AppMenuActionDto) => void) => () => void;
  /** 커스텀 타이틀바 메뉴의 명령(편집·개발자 도구·종료). 브라우저 모드에서는 undefined입니다. */
  menu?: {
    exec: (command: NativeMenuCommandDto) => Promise<boolean>;
  };
  /** 창 상단(타이틀바) 색을 테마에 맞춥니다. Windows 외 플랫폼에서는 무시됩니다. */
  chrome?: {
    setTheme: (colors: { color: string; symbolColor: string }) => void;
  };
  /** Electron에서만 제공됩니다. 브라우저 모드에서는 undefined입니다. */
  mcLibrary?: {
    getStatus: () => Promise<McLibraryStatusDto>;
    sync: (targetMcVersion: string | null) => Promise<McLibrarySyncResultDto>;
    pickPack: () => Promise<McLibrarySyncResultDto>;
    removeVersion: (versionKey: string) => Promise<McLibraryStatusDto>;
  };
  /** 서버 plugins 폴더의 .jar 목록 (plugins 폴더를 열었을 때만 값이 나옵니다) */
  plugins?: {
    scanAddons: (rootPath: string) => Promise<PluginScanResultDto>;
  };
  /** server.properties 의 RCON 상태 확인 · 자동 연결 */
  server?: {
    rconInfo: (rootPath: string) => Promise<ServerRconInfoDto>;
    /** 서버 폴더를 다시 읽어 RCON·애드온·버전을 자동 연결합니다 */
    autoConnect: (rootPath: string) => Promise<ServerConnectDto | null>;
  };
  /** 에디터 리로드 → RCON sk reload. 비밀번호는 main 이 userData 에서 읽습니다. */
  rcon?: {
    status: (host: string, port: number) => Promise<RconSettingsDto>;
    saveSettings: (host: string, port: number, password?: string | null) => Promise<RconSettingsDto>;
    importFromServer: (rootPath: string, host: string, port: number) => Promise<RconSettingsDto>;
    test: (host: string, port: number) => Promise<RconCommandDto>;
    reload: (host: string, port: number, scriptPath: string | null) => Promise<RconCommandDto>;
  };
  /** 설치형 앱의 자동 업데이트 (electron-updater). 브라우저 모드에서는 undefined입니다. */
  updater?: {
    getVersion: () => Promise<AppVersionDto>;
    check: () => Promise<UpdateStatusDto>;
    download: () => Promise<UpdateStatusDto>;
    install: () => Promise<void>;
    /** 새 상태를 구독합니다. 반환값을 부르면 구독을 끊습니다. */
    onStatus: (callback: (status: UpdateStatusDto) => void) => () => void;
    /** 새 버전을 찾았을 때(다운로드 전) 오는 알림 — 업데이트 팝업을 띄웁니다. */
    onAvailable?: (callback: (info: UpdateAvailableDto) => void) => () => void;
  };
};

interface Window {
  skriptApi?: SkriptApi;
}
