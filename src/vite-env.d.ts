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

type WorkspaceSnapshotDto = {
  root: WorkspaceRootDto;
  tree: TreeNodeDto[];
};

type OpenedProjectDto = WorkspaceSnapshotDto & {
  /** `.skripttool.json` 원문 (없으면 null) */
  config: string | null;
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

type SkriptApi = {
  platform: string;
  openFolder: () => Promise<WorkspaceSnapshotDto | null>;
  refreshFolder: (rootPath: string) => Promise<WorkspaceSnapshotDto>;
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
  /** Electron에서만 제공됩니다. 브라우저 모드에서는 undefined입니다. */
  mcLibrary?: {
    getStatus: () => Promise<McLibraryStatusDto>;
    sync: (targetMcVersion: string | null) => Promise<McLibrarySyncResultDto>;
    pickPack: () => Promise<McLibrarySyncResultDto>;
    removeVersion: (versionKey: string) => Promise<McLibraryStatusDto>;
  };
  /** 설치형 앱의 자동 업데이트 (electron-updater). 브라우저 모드에서는 undefined입니다. */
  updater?: {
    getVersion: () => Promise<AppVersionDto>;
    check: () => Promise<UpdateStatusDto>;
    download: () => Promise<UpdateStatusDto>;
    install: () => Promise<void>;
    /** 새 상태를 구독합니다. 반환값을 부르면 구독을 끊습니다. */
    onStatus: (callback: (status: UpdateStatusDto) => void) => () => void;
  };
};

interface Window {
  skriptApi?: SkriptApi;
}
