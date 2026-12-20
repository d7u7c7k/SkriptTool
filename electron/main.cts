import {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
  Menu,
  type MenuItemConstructorOptions,
  type OpenDialogOptions,
  type SaveDialogOptions
} from "electron";
import { autoUpdater } from "electron-updater";
import type { ProgressInfo, UpdateInfo } from "electron-updater";
import fs from "node:fs/promises";
import type { Dirent } from "node:fs";
import path from "node:path";
import {
  detectScriptsLayout,
  ensureServerRcon,
  inspectServer,
  readServerProperties,
  readServerPropertiesPassword,
  scanPluginsForLayout,
  type ScriptsLayout
} from "./mcServer.cjs";
import {
  getMcLibraryStatus,
  pickMcLibraryPack,
  removeMcLibraryVersion,
  syncMcLibrary
} from "./minecraftLibrary.cjs";
import { reloadSkript, testRconConnection } from "./rcon.cjs";
import { sanitizeRconEndpoint } from "./rconProtocol.cjs";
import { RoomClient, pingRoom } from "./roomClient.cjs";
import { RoomHostServer, type RoomHostState } from "./roomHost.cjs";
import { RoomTunnel, type RoomTunnelState } from "./roomTunnel.cjs";
import {
  createRoomPassword,
  formatRoomAddress,
  normalizeRoomRelativePath,
  parseRoomAddress,
  roomPasswordProblem,
  type RoomPermission
} from "./roomProtocol.cjs";
import {
  hasRconSecret,
  loadRconSecret,
  rconEncryptionAvailable,
  rconStorageLabel,
  saveRconSecret
} from "./rconSettings.cjs";

const isDev = Boolean(process.env.VITE_DEV_SERVER_URL);
const SKIP_DIRECTORIES = new Set(["node_modules", "dist", "dist-electron", "release", ".git", ".vscode", ".idea"]);
const MAX_DEPTH = 6;
const CONFIG_FILE = ".skripttool.json";
const MAIN_FILE = "main.sk";

/* ---------------- 창 상단(타이틀바) 테마 ---------------- */

/** 커스텀 타이틀바 높이(px). 렌더러의 `.app-titlebar` 높이와 같아야 합니다. */
const TITLEBAR_HEIGHT = 34;

/** 창을 처음 만들 때의 타이틀바 색. 렌더러가 뜨자마자 현재 테마 색으로 바꿉니다. */
const DEFAULT_CHROME = { color: "#12161d", symbolColor: "#e6edf3" };

/** Windows/Linux 에서만 OS 창 컨트롤 오버레이를 씁니다. macOS 는 신호등 버튼이 따로 있습니다. */
function supportsTitleBarOverlay(): boolean {
  return process.platform === "win32" || process.platform === "linux";
}

/** 렌더러가 보낸 색이 hex 인지 확인합니다(잘못된 값이면 예외가 나므로 먼저 거릅니다). */
function sanitizeChromeColor(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }
  const trimmed = value.trim();
  return /^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(trimmed) ? trimmed : null;
}

/**
 * 창 오버레이(최소화·최대화·닫기 버튼 영역) 색을 앱 테마에 맞춥니다.
 * 오버레이를 지원하지 않는 플랫폼·구버전 Electron 에서는 조용히 넘어갑니다.
 */
function applyTitleBarOverlay(win: BrowserWindow, color: string, symbolColor: string): boolean {
  if (!supportsTitleBarOverlay() || win.isDestroyed()) {
    return false;
  }
  const setOverlay = (win as BrowserWindow & {
    setTitleBarOverlay?: (options: { color: string; symbolColor: string; height: number }) => void;
  }).setTitleBarOverlay;
  if (typeof setOverlay !== "function") {
    return false;
  }
  try {
    setOverlay.call(win, { color, symbolColor, height: TITLEBAR_HEIGHT });
    return true;
  } catch {
    return false;
  }
}

/** 다이얼로그의 부모 창으로 쓸 주 창. 창을 닫으면 비웁니다. */
let mainWindow: BrowserWindow | null = null;

/* ---------------- 자동 업데이트 (electron-updater) ---------------- */

type UpdateStateDto = {
  state: "idle" | "checking" | "available" | "not-available" | "downloading" | "downloaded" | "error" | "disabled";
  version?: string;
  percent?: number;
  message?: string;
  releaseDate?: string;
  /** 릴리스 노트 (팝업에 보여 줍니다) */
  notes?: string | null;
};

let lastUpdateStatus: UpdateStateDto = { state: "idle" };
let updaterReady = false;

/**
 * GitHub Releases 가 아직 하나도 없을 때 electron-updater 가 내는 오류인지 판별합니다.
 * 첫 릴리스 전에는 이 오류가 정상 상태이므로 빨간 오류 경고 대신 "최신 상태"로 알려 줍니다.
 * (예: "No published versions on GitHub", "Cannot parse releases feed", 404)
 */
function isMissingReleaseError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error ?? "");
  return (
    /no published versions/i.test(message) ||
    /cannot parse releases feed/i.test(message) ||
    (/\b404\b/.test(message) && /release|github|latest\.yml|feed/i.test(message))
  );
}

/** 첫 릴리스 전에 보여 줄 상태. 오류가 아니라 "지금 버전을 쓰면 된다"는 안내립니다. */
function noReleaseStatus(): UpdateStateDto {
  return {
    state: "not-available",
    version: app.getVersion(),
    message: "아직 GitHub 릴리스가 없습니다. 지금 설치된 버전을 쓰고 있어요."
  };
}

function sendUpdateStatus(next: UpdateStateDto) {
  lastUpdateStatus = next;
  for (const window of BrowserWindow.getAllWindows()) {
    window.webContents.send("update:status", next);
  }
}

/** 렌더러가 보낼 릴리스 노트 길이 제한 (HTML 이 오는 경우도 있어 태그는 걷어 냅니다) */
function releaseNotesText(notes: UpdateInfo["releaseNotes"]): string | null {
  if (!notes) {
    return null;
  }
  const raw = Array.isArray(notes)
    ? notes.map((entry) => `${entry.version ? `v${entry.version}\n` : ""}${entry.note ?? ""}`).join("\n")
    : String(notes);
  const text = raw.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  return text ? text.slice(0, 4000) : null;
}

/**
 * 새 버전을 찾았을 때의 알림. 다운로드는 하지 않고 "새 버전이 있어요"만 알립니다.
 * (사용자가 팝업에서 `업데이트`를 눌러야 `update:download` 로 내려받기 시작)
 */
type UpdateAvailableDto = {
  version: string;
  currentVersion: string;
  releaseDate: string | null;
  notes: string | null;
};

function sendUpdateAvailable(info: UpdateInfo) {
  const payload: UpdateAvailableDto = {
    version: info.version,
    currentVersion: app.getVersion(),
    releaseDate: info.releaseDate ?? null,
    notes: releaseNotesText(info.releaseNotes)
  };
  for (const window of BrowserWindow.getAllWindows()) {
    window.webContents.send("update:available", payload);
  }
}

/** 이벤트를 한 번만 연결합니다. 개발 모드(패키징 전)에서는 부르지 않습니다. */
function configureUpdater() {
  if (updaterReady) {
    return;
  }
  updaterReady = true;
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = true;

  autoUpdater.on("checking-for-update", () => {
    sendUpdateStatus({ state: "checking", message: "새 버전을 확인하는 중…" });
  });
  autoUpdater.on("update-available", (info: UpdateInfo) => {
    const notes = releaseNotesText(info.releaseNotes);
    // autoDownload = false 라서 여기서는 아무것도 받지 않습니다. 팝업으로 먼저 물어봅니다.
    sendUpdateStatus({ state: "available", version: info.version, releaseDate: info.releaseDate, notes });
    sendUpdateAvailable(info);
  });
  autoUpdater.on("update-not-available", () => {
    sendUpdateStatus({ state: "not-available", version: app.getVersion(), message: "최신 버전을 쓰고 있습니다." });
  });
  autoUpdater.on("download-progress", (progress: ProgressInfo) => {
    sendUpdateStatus({
      state: "downloading",
      percent: progress.percent,
      message: `${Math.round(progress.percent)}% (${Math.round(progress.transferred / 1024 / 1024)}MB / ${Math.round(
        progress.total / 1024 / 1024
      )}MB)`
    });
  });
  autoUpdater.on("update-downloaded", (info: UpdateInfo) => {
    sendUpdateStatus({ state: "downloaded", version: info.version, message: "재시작하면 설치됩니다." });
  });
  autoUpdater.on("error", (error: Error) => {
    // 첫 릴리스 전에는 흔히 나는 오류이므로 경고창을 띄우지 않습니다.
    if (isMissingReleaseError(error)) {
      sendUpdateStatus(noReleaseStatus());
      return;
    }
    sendUpdateStatus({ state: "error", message: error?.message ?? "업데이트 중 오류가 발생했습니다." });
  });
}

ipcMain.handle("update:getVersion", () => ({ version: app.getVersion(), packaged: app.isPackaged }));

ipcMain.handle("update:check", async (): Promise<UpdateStateDto> => {
  if (!app.isPackaged) {
    return { state: "disabled", message: "개발 모드에서는 자동 업데이트가 비활성화됩니다." };
  }
  configureUpdater();
  try {
    await autoUpdater.checkForUpdates();
  } catch (error) {
    if (isMissingReleaseError(error)) {
      const status = noReleaseStatus();
      sendUpdateStatus(status);
      return status;
    }
    return {
      state: "error",
      message: error instanceof Error ? error.message : "업데이트 확인에 실패했습니다."
    };
  }
  return lastUpdateStatus;
});

ipcMain.handle("update:download", async (): Promise<UpdateStateDto> => {
  if (!app.isPackaged) {
    return { state: "disabled", message: "개발 모드에서는 자동 업데이트가 비활성화됩니다." };
  }
  configureUpdater();
  try {
    await autoUpdater.downloadUpdate();
  } catch (error) {
    return {
      state: "error",
      message: error instanceof Error ? error.message : "업데이트 다운로드에 실패했습니다."
    };
  }
  return lastUpdateStatus;
});

ipcMain.handle("update:install", () => {
  if (!app.isPackaged) {
    sendUpdateStatus({ state: "disabled", message: "개발 모드에서는 자동 업데이트가 비활성화됩니다." });
    return;
  }
  configureUpdater();
  // 다운로드가 끝난 상태에서만 호출됩니다. 창을 닫고 설치 프로그램을 실행합니다.
  setImmediate(() => autoUpdater.quitAndInstall(false, true));
});

/* ---------------- 창 상단 테마 · 커스텀 메뉴 명령 ---------------- */

/**
 * 렌더러의 테마가 바뀔 때마다 창 오버레이(타이틀바 배경 + 최소화/최대화/닫기 기호) 색을 맞춥니다.
 * OS 기본 타이틀바를 쓰면 Windows 테마(흰색)로 고정되어 앱 테마와 어긋나기 때문에,
 * 창은 titleBarStyle: "hidden" + titleBarOverlay 로 만들고 색만 앱에서 넘겨 줍니다.
 */
ipcMain.on("theme:updateChrome", (event, payload: { color?: unknown; symbolColor?: unknown } | null) => {
  const target = BrowserWindow.fromWebContents(event.sender);
  const color = sanitizeChromeColor(payload?.color);
  const symbolColor = sanitizeChromeColor(payload?.symbolColor) ?? color;
  if (!target || !color || !symbolColor) {
    return;
  }
  applyTitleBarOverlay(target, color, symbolColor);
});

/** 예전 네이티브 메뉴의 role 몫. 렌더러의 커스텀 메뉴바가 이 IPC 로 부릅니다. */
type NativeMenuCommand =
  | "edit-undo"
  | "edit-redo"
  | "edit-cut"
  | "edit-copy"
  | "edit-paste"
  | "edit-select-all"
  | "toggle-devtools"
  | "quit";

const NATIVE_MENU_COMMANDS = new Set<string>([
  "edit-undo",
  "edit-redo",
  "edit-cut",
  "edit-copy",
  "edit-paste",
  "edit-select-all",
  "toggle-devtools",
  "quit"
]);

ipcMain.handle("menu:exec", (event, command: NativeMenuCommand) => {
  if (typeof command !== "string" || !NATIVE_MENU_COMMANDS.has(command)) {
    return false;
  }
  const target = BrowserWindow.fromWebContents(event.sender) ?? mainWindow;
  const contents = target && !target.isDestroyed() ? target.webContents : null;
  switch (command as NativeMenuCommand) {
    case "edit-undo":
      contents?.undo();
      return true;
    case "edit-redo":
      contents?.redo();
      return true;
    case "edit-cut":
      contents?.cut();
      return true;
    case "edit-copy":
      contents?.copy();
      return true;
    case "edit-paste":
      contents?.paste();
      return true;
    case "edit-select-all":
      contents?.selectAll();
      return true;
    case "toggle-devtools":
      contents?.toggleDevTools();
      return true;
    case "quit":
      app.quit();
      return true;
    default:
      return false;
  }
});

type FileNodeDto = { kind: "file"; name: string; path: string; relativePath: string };
type FolderNodeDto = {
  kind: "folder";
  name: string;
  path: string;
  relativePath: string;
  children: TreeNodeDto[];
};
type TreeNodeDto = FileNodeDto | FolderNodeDto;

/** 사용자가 이 세션에서 직접 연 폴더와 파일만 렌더러가 읽고 쓸 수 있습니다. */
const allowedRoots = new Set<string>();
const allowedFiles = new Set<string>();

function isInside(root: string, target: string): boolean {
  const relative = path.relative(root, target);
  return relative === "" || (!relative.startsWith("..") && !path.isAbsolute(relative));
}

function resolveAllowed(target: string): string {
  const resolved = path.resolve(target);
  for (const root of allowedRoots) {
    if (isInside(root, resolved)) {
      return resolved;
    }
  }
  if (allowedFiles.has(resolved)) {
    return resolved;
  }
  throw new Error("허용되지 않은 경로입니다. 먼저 폴더를 열어 주세요.");
}

function requireRoot(rootPath: string): string {
  const resolved = path.resolve(rootPath);
  if (!allowedRoots.has(resolved)) {
    throw new Error("먼저 폴더를 열어 주세요.");
  }
  return resolved;
}

async function buildTree(directory: string, base = "", depth = 0): Promise<TreeNodeDto[]> {
  if (depth > MAX_DEPTH) {
    return [];
  }

  let entries: Dirent[] = [];
  try {
    entries = await fs.readdir(directory, { withFileTypes: true });
  } catch {
    return [];
  }

  const folders: FolderNodeDto[] = [];
  const files: FileNodeDto[] = [];

  for (const entry of entries) {
    if (entry.name.startsWith(".")) {
      continue;
    }
    const fullPath = path.join(directory, entry.name);
    const relativePath = base ? `${base}/${entry.name}` : entry.name;

    if (entry.isDirectory()) {
      if (SKIP_DIRECTORIES.has(entry.name)) {
        continue;
      }
      const children = await buildTree(fullPath, relativePath, depth + 1);
      if (children.length > 0) {
        folders.push({ kind: "folder", name: entry.name, path: fullPath, relativePath, children });
      }
    } else if (entry.isFile() && entry.name.toLowerCase().endsWith(".sk")) {
      files.push({ kind: "file", name: entry.name, path: fullPath, relativePath });
    }
  }

  folders.sort((left, right) => left.name.localeCompare(right.name, "ko"));
  files.sort((left, right) => left.name.localeCompare(right.name, "ko"));
  return [...folders, ...files];
}

/**
 * 워크스페이스 스냅샷. root.path 는 .sk 파일을 읽고 쓰는 실제 폴더(scriptsRoot)이고,
 * layout 에 사용자가 고른 폴더(plugins·서버 폴더)와 안내를 함께 담습니다.
 * 일반 폴더는 layout.kind === "scripts" 로 예전과 똑같이 동작합니다.
 */
async function snapshot(scriptsRoot: string, layout: ScriptsLayout) {
  const tree = await buildTree(scriptsRoot);
  return {
    root: { name: path.basename(layout.openedPath), path: scriptsRoot },
    tree,
    layout: toLayoutDto(layout)
  };
}

function toLayoutDto(layout: ScriptsLayout) {
  return {
    kind: layout.kind,
    openedPath: layout.openedPath,
    scriptsRoot: layout.scriptsRoot,
    pluginsRoot: layout.pluginsRoot,
    serverDir: layout.serverDir,
    note: layout.note
  };
}

/**
 * 렌더러가 보낸 경로(rootPath = scriptsRoot)에 맞는 레이아웃을 다시 계산합니다.
 * 새로고침 때는 처음 고른 폴더(openedPath)를 넘겨 이름·안내가 바뀌지 않게 합니다.
 */
async function layoutFor(rootPath: string, openedPath?: string | null): Promise<ScriptsLayout> {
  const root = path.resolve(rootPath);
  if (typeof openedPath === "string" && openedPath.trim()) {
    const detected = await detectScriptsLayout(openedPath);
    if (path.resolve(detected.scriptsRoot) === root) {
      return detected;
    }
  }
  const own = await detectScriptsLayout(root);
  if (path.resolve(own.scriptsRoot) === root) {
    return own;
  }
  return {
    kind: "scripts",
    openedPath: root,
    scriptsRoot: root,
    pluginsRoot: null,
    serverDir: null,
    serverPropertiesPath: null,
    note: "스크립트 폴더 · 이 폴더의 .sk 파일을 엽니다."
  };
}

/** 서버 폴더로 열었을 때 자동으로 연결하는 정보 (렌더러 DTO 와 같은 모양) */
type ServerConnectDto = {
  ok: boolean;
  kind: ScriptsLayout["kind"];
  serverDir: string | null;
  pluginsRoot: string | null;
  properties: { path: string; enableRcon: boolean; port: number; hasPassword: boolean } | null;
  rcon: { host: string; port: number; hasPassword: boolean; autoConnected: boolean; message: string } | null;
  versions: { minecraft: string | null; skript: string | null; minecraftSource: string | null; skriptSource: string | null };
  plugins: Array<{ fileName: string; name: string; version: string; skriptAddon: boolean; error?: string }>;
  /** 이번에 server.properties 를 바꿔 RCON 을 켰는지 */
  autoConfigured: boolean;
  /** 바꾸기 전 원본을 남긴 백업 파일 (없으면 null) */
  backupPath: string | null;
  notes: string[];
};

/** 로컬 마크 서버는 늘 이 주소입니다. (원격 서버는 설정에서 직접) */
const LOCAL_RCON_HOST = "127.0.0.1";

/**
 * 서버 폴더(또는 plugins 폴더)를 열 때 자동 연결.
 *   1) server.properties 의 RCON 을 확인하고, 꺼져 있으면 켠다(주석·줄바꿈 보존, 원본 백업).
 *   2) 그 비밀번호를 앱 데이터(safeStorage)에 저장해 리로드에 바로 쓸 수 있게 한다.
 *   3) plugins/*.jar 를 읽어 애드온·버전 정보를 렌더러에 넘긴다(애드온 자동 추가는 렌더러가 판단).
 * 비밀번호 값 자체는 렌더러로 보내지 않습니다.
 */
async function connectServerForLayout(layout: ScriptsLayout): Promise<ServerConnectDto | null> {
  if (!layout.serverDir && !layout.pluginsRoot) {
    return null;
  }

  let inspected;
  try {
    inspected = await inspectServer(layout);
  } catch (error) {
    return {
      ok: false,
      kind: layout.kind,
      serverDir: layout.serverDir,
      pluginsRoot: layout.pluginsRoot,
      properties: null,
      rcon: null,
      versions: { minecraft: null, skript: null, minecraftSource: null, skriptSource: null },
      plugins: [],
      autoConfigured: false,
      backupPath: null,
      notes: [`서버 폴더를 읽지 못했습니다: ${errorMessage(error)}`]
    };
  }

  const notes: string[] = [];
  let properties = inspected.properties;
  let autoConfigured = false;
  let backupPath: string | null = null;

  if (layout.serverDir) {
    if (layout.kind === "server") {
      // 서버 폴더(구동기)를 직접 골랐을 때만 server.properties 를 고칩니다.
      // plugins 폴더만 고른 경우에는 남의 설정 파일을 바꾸지 않고 읽기만 합니다.
      const ensured = await ensureServerRcon(layout.serverDir);
      if (ensured.found) {
        autoConfigured = ensured.changed;
        backupPath = ensured.backupPath;
        properties = {
          path: ensured.path ?? layout.serverPropertiesPath ?? "",
          enableRcon: ensured.enableRcon,
          port: ensured.port,
          hasPassword: ensured.hasPassword
        };
        if (ensured.message) {
          notes.push(ensured.message);
        }
        if (ensured.password) {
          try {
            await saveRconSecret(LOCAL_RCON_HOST, ensured.port, ensured.password);
          } catch (error) {
            notes.push(`RCON 비밀번호를 앱 데이터에 저장하지 못했습니다: ${errorMessage(error)}`);
          }
        }
      } else {
        notes.push(ensured.message);
      }
    } else if (properties && properties.enableRcon && properties.hasPassword) {
      // plugins 폴더만 열었을 때: 이미 켜 둔 비밀번호를 읽어 와 리로드에 바로 쓰게만 합니다.
      const password = await readServerPropertiesPassword(layout.serverDir);
      if (password) {
        try {
          await saveRconSecret(LOCAL_RCON_HOST, properties.port, password);
          notes.push("plugins 폴더의 server.properties RCON 설정을 읽어 자동 연결했습니다. (파일은 바꾸지 않았습니다)");
        } catch (error) {
          notes.push(`RCON 비밀번호를 앱 데이터에 저장하지 못했습니다: ${errorMessage(error)}`);
        }
      }
    }
  }

  let rcon: ServerConnectDto["rcon"] = null;
  if (properties && properties.enableRcon && properties.hasPassword) {
    const hasPassword = await hasRconSecret(LOCAL_RCON_HOST, properties.port);
    rcon = {
      host: LOCAL_RCON_HOST,
      port: properties.port,
      hasPassword,
      autoConnected: hasPassword,
      message: hasPassword
        ? `RCON ${LOCAL_RCON_HOST}:${properties.port} 자동 연결됨`
        : `RCON 주소는 ${LOCAL_RCON_HOST}:${properties.port} 이지만 비밀번호를 저장하지 못했습니다.`
    };
  }

  if (!properties) {
    notes.push(
      layout.serverDir
        ? "서버 폴더에서 server.properties 를 찾지 못했습니다. RCON 자동 연결은 server.properties 가 있을 때 됩니다."
        : "plugins 폴더만 열어서 server.properties 는 확인하지 못했습니다. 서버 폴더(구동기)를 열면 RCON 까지 자동으로 맞춥니다."
    );
  }

  return {
    ok: true,
    kind: layout.kind,
    serverDir: layout.serverDir,
    pluginsRoot: layout.pluginsRoot,
    properties,
    rcon,
    versions: inspected.versions,
    plugins: inspected.plugins.map((plugin) => ({
      fileName: plugin.fileName,
      name: plugin.name,
      version: plugin.version,
      skriptAddon: plugin.skriptAddon,
      ...(plugin.error ? { error: plugin.error } : {})
    })),
    autoConfigured,
    backupPath,
    notes
  };
}

/** 고른 폴더를 워크스페이스로 엽니다. (읽기·쓰기 허용 범위는 scriptsRoot 하나입니다) */
async function openWorkspaceAt(selectedPath: string) {
  const layout = await detectScriptsLayout(selectedPath);
  allowedRoots.add(path.resolve(layout.scriptsRoot));
  try {
    const snap = await snapshot(layout.scriptsRoot, layout);
    const server = await connectServerForLayout(layout);
    return { ...snap, config: await readConfigText(layout.scriptsRoot), server };
  } catch (error) {
    allowedRoots.delete(path.resolve(layout.scriptsRoot));
    throw error;
  }
}

async function readConfigText(rootPath: string): Promise<string | null> {
  try {
    return await fs.readFile(path.join(rootPath, CONFIG_FILE), "utf8");
  } catch {
    return null;
  }
}

/** 프로젝트 폴더 이름으로 쓸 수 없는 문자를 제거합니다. 경로 탈출도 함께 막습니다. */
function sanitizeFolderName(input: string): string {
  const cleaned = input
    .trim()
    .replace(/[\\/:*?"<>|]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^\.+/, "")
    // Windows는 폴더 이름 끝의 마침표와 공백을 허용하지 않습니다.
    .replace(/[. ]+$/, "")
    .trim();
  if (!cleaned) {
    throw new Error("프로젝트 이름에 쓸 수 있는 글자가 없습니다. 다른 이름을 입력해 주세요.");
  }
  return cleaned.slice(0, 80);
}

function createWindow() {
  const window = new BrowserWindow({
    width: 1500,
    height: 940,
    minWidth: 1024,
    minHeight: 680,
    title: "SkriptTool v2",
    backgroundColor: DEFAULT_CHROME.color,
    show: false,
    // 창 상단은 앱이 직접 그리는 타이틀바(.app-titlebar)가 씁니다.
    // macOS 는 신호등 버튼이 내용 위에 겹치는 hiddenInset, Windows 는 hidden + titleBarOverlay.
    ...(process.platform === "darwin"
      ? { titleBarStyle: "hiddenInset" as const }
      : process.platform === "win32"
        ? {
            titleBarStyle: "hidden" as const,
            titleBarOverlay: { color: DEFAULT_CHROME.color, symbolColor: DEFAULT_CHROME.symbolColor, height: TITLEBAR_HEIGHT }
          }
        : {}),
    // 네이티브 메뉴 띠는 Windows 에서 흰 줄로 남으므로 감춥니다(macOS 는 시스템 메뉴바를 씁니다).
    autoHideMenuBar: process.platform !== "darwin",
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });

  mainWindow = window;
  window.once("ready-to-show", () => {
    window.show();
    // 렌더러가 테마를 읽기 전까지 기본 색으로 두고, 테마가 오면 theme:updateChrome 이 덮어씁니다.
    applyTitleBarOverlay(window, DEFAULT_CHROME.color, DEFAULT_CHROME.symbolColor);
  });
  window.on("closed", () => {
    if (mainWindow === window) {
      mainWindow = null;
    }
  });

  if (isDev) {
    void window.loadURL(process.env.VITE_DEV_SERVER_URL!);
  } else {
    void window.loadFile(path.join(__dirname, "../dist/index.html"));
  }

  return window;
}

/* ---------------- 앱 메뉴 (파일 · 편집 · 보기 · 도움말) ---------------- */

/** 렌더러(App.tsx)가 처리하는 메뉴 액션 id */
type MenuAction =
  | "new-project"
  | "open-project"
  | "open-room"
  | "join-room"
  | "new-file"
  | "save"
  | "save-as"
  | "toggle-sidebar"
  | "toggle-inspector"
  | "open-tutorial"
  | "open-settings"
  | "check-updates";

function sendMenuAction(action: MenuAction) {
  const target = BrowserWindow.getFocusedWindow() ?? mainWindow;
  if (target && !target.isDestroyed()) {
    target.webContents.send("menu:action", action);
  }
}

/**
 * 메뉴 항목 하나. 억셀러레이터를 메뉴가 직접 등록하면 렌더러의 키 처리와
 * 두 번 실행될 수 있으므로, 렌더러가 이미 처리하는 키는 `register`를 끕니다.
 * (메뉴에는 단축키가 그대로 보입니다)
 */
function menuItem(
  label: string,
  action: MenuAction,
  accelerator?: string,
  register = true
): MenuItemConstructorOptions {
  const item: MenuItemConstructorOptions = { label, click: () => sendMenuAction(action) };
  if (accelerator) {
    item.accelerator = accelerator;
    item.registerAccelerator = register;
  }
  return item;
}

function buildAppMenu(): Menu {
  // Electron은 템플릿 객체를 정규화하며 손볼 수 있어, 구분선도 매번 새로 만듭니다.
  const separator = (): MenuItemConstructorOptions => ({ type: "separator" });
  const template: MenuItemConstructorOptions[] = [
    {
      label: "파일",
      submenu: [
        menuItem("새 프로젝트 만들기", "new-project", "CmdOrCtrl+Shift+N"),
        menuItem("프로젝트 열기…", "open-project", "CmdOrCtrl+O", false),
        separator(),
        menuItem("방 열기 (내 폴더 공유)…", "open-room"),
        menuItem("방 입장 (방 코드로 접속)…", "join-room"),
        separator(),
        menuItem("새 파일", "new-file", "CmdOrCtrl+N", false),
        menuItem("저장", "save", "CmdOrCtrl+S", false),
        menuItem("다른 이름으로 저장…", "save-as", "CmdOrCtrl+Alt+S", false),
        separator(),
        { role: "quit", label: "종료" }
      ]
    },
    {
      label: "편집",
      submenu: [
        { role: "undo", label: "실행 취소" },
        { role: "redo", label: "다시 실행" },
        separator(),
        { role: "cut", label: "잘라내기" },
        { role: "copy", label: "복사" },
        { role: "paste", label: "붙여넣기" },
        { role: "selectAll", label: "모두 선택" }
      ]
    },
    {
      label: "보기",
      submenu: [
        menuItem("사이드바 토글", "toggle-sidebar", "CmdOrCtrl+B", false),
        menuItem("코드 흐름 토글", "toggle-inspector", "CmdOrCtrl+Shift+I", false),
        separator(),
        menuItem("캠페인 튜토리얼", "open-tutorial", "CmdOrCtrl+Shift+T"),
        menuItem("설정…", "open-settings", "CmdOrCtrl+,"),
        separator(),
        { role: "toggleDevTools", label: "개발자 도구" }
      ]
    },
    {
      label: "도움말",
      submenu: [menuItem("업데이트 확인…", "check-updates")]
    }
  ];

  if (process.platform === "darwin") {
    template.unshift({
      label: app.name,
      submenu: [{ role: "about" }, separator(), { role: "hide" }, { role: "quit" }]
    });
  }

  return Menu.buildFromTemplate(template);
}

/* ---------------- 다이얼로그 공통 (부모 창 · 오류 문구) ---------------- */

function errorMessage(error: unknown, fallback = "알 수 없는 오류가 발생했습니다."): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return typeof error === "string" && error.trim() ? error : fallback;
}

/**
 * Windows에서 부모 창 없이 다이얼로그를 띄우면 창 뒤에 가려지거나
 * 포커스를 잃어 '아무 일도 안 일어난 것'처럼 보입니다. 항상 부모 창을 넘깁니다.
 */
function dialogParent(): BrowserWindow | undefined {
  const focused = BrowserWindow.getFocusedWindow();
  if (focused && !focused.isDestroyed()) {
    return focused;
  }
  if (mainWindow && !mainWindow.isDestroyed()) {
    return mainWindow;
  }
  return undefined;
}

async function askOpenDirectory(options: OpenDialogOptions): Promise<string | null> {
  const parent = dialogParent();
  let result;
  try {
    result = parent ? await dialog.showOpenDialog(parent, options) : await dialog.showOpenDialog(options);
  } catch (error) {
    throw new Error(`폴더 선택 창을 열지 못했습니다: ${errorMessage(error)}`);
  }
  if (result.canceled || result.filePaths.length === 0) {
    return null;
  }
  return path.resolve(result.filePaths[0]);
}

async function askSaveFile(options: SaveDialogOptions): Promise<string | null> {
  const parent = dialogParent();
  let result;
  try {
    result = parent ? await dialog.showSaveDialog(parent, options) : await dialog.showSaveDialog(options);
  } catch (error) {
    throw new Error(`저장 창을 열지 못했습니다: ${errorMessage(error)}`);
  }
  if (result.canceled || !result.filePath) {
    return null;
  }
  return path.resolve(result.filePath);
}

ipcMain.handle("project:pickParent", async () => {
  return askOpenDirectory({
    title: "새 프로젝트를 만들 상위 폴더 선택",
    buttonLabel: "이 폴더 선택",
    properties: ["openDirectory", "createDirectory"]
  });
});

ipcMain.handle(
  "project:create",
  async (_event, parentPath: string, folderName: string, configText: string, mainContent: string) => {
    if (typeof parentPath !== "string" || !parentPath.trim()) {
      throw new Error("저장 위치가 선택되지 않았습니다. 폴더를 다시 선택해 주세요.");
    }

    const parent = path.resolve(parentPath);
    const parentStats = await fs.stat(parent).catch(() => null);
    if (!parentStats || !parentStats.isDirectory()) {
      throw new Error("상위 폴더를 찾을 수 없습니다. 저장 위치를 다시 선택해 주세요.");
    }

    const layout = await detectScriptsLayout(parent);

    // plugins 폴더(또는 서버 폴더)를 골랐으면 하위에 새 폴더를 만들지 않고
    // plugins/Skript/scripts 를 그대로 프로젝트 폴더로 씁니다. 이미 있는 .sk 는 건드리지 않습니다.
    if (layout.kind !== "scripts") {
      const scriptsRoot = path.resolve(layout.scriptsRoot);
      const mainPath = path.join(scriptsRoot, MAIN_FILE);
      try {
        await fs.mkdir(scriptsRoot, { recursive: true });
        await fs.writeFile(path.join(scriptsRoot, CONFIG_FILE), String(configText ?? ""), "utf8");
        const existingMain = await fs.stat(mainPath).catch(() => null);
        if (!existingMain) {
          await fs.writeFile(mainPath, String(mainContent ?? ""), "utf8");
        }
      } catch (error) {
        throw new Error(
          `서버 plugins 폴더에 설정을 쓰지 못했습니다: ${errorMessage(error)} — 쓰기 권한이 있는지 확인해 주세요.`
        );
      }
      allowedRoots.add(scriptsRoot);
      const snap = await snapshot(scriptsRoot, layout);
      return { ...snap, config: String(configText ?? ""), keptExisting: true, server: await connectServerForLayout(layout) };
    }

    const folder = sanitizeFolderName(String(folderName ?? ""));
    const root = path.join(parent, folder);
    if (!isInside(parent, root) || root === parent) {
      throw new Error("프로젝트 폴더 경로가 올바르지 않습니다.");
    }

    const existing = await fs.stat(root).catch(() => null);
    if (existing) {
      if (!existing.isDirectory()) {
        throw new Error(`같은 이름의 파일이 이미 있습니다: ${folder}`);
      }
      const entries = await fs.readdir(root).catch(() => []);
      if (entries.length > 0) {
        throw new Error(`"${folder}" 폴더가 이미 있고 비어 있지 않습니다. 다른 이름을 써 주세요.`);
      }
    }

    try {
      if (!existing) {
        await fs.mkdir(root, { recursive: true });
      }
      await fs.writeFile(path.join(root, CONFIG_FILE), String(configText ?? ""), "utf8");
      await fs.writeFile(path.join(root, MAIN_FILE), String(mainContent ?? ""), "utf8");
    } catch (error) {
      throw new Error(
        `프로젝트 폴더에 파일을 쓰지 못했습니다: ${errorMessage(error)} — 쓰기 권한이 있는 다른 위치를 선택해 주세요.`
      );
    }

    allowedRoots.add(root);
    const snap = await snapshot(root, layout);
    return { ...snap, config: String(configText ?? "") };
  }
);

ipcMain.handle("project:open", async () => {
  const rootPath = await askOpenDirectory({
    title: "스크립트 폴더 · 마크 서버 폴더(구동기) · plugins 폴더 열기",
    buttonLabel: "프로젝트 열기",
    properties: ["openDirectory"]
  });

  if (!rootPath) {
    return null;
  }

  try {
    return await openWorkspaceAt(rootPath);
  } catch (error) {
    throw new Error(`프로젝트 폴더를 읽지 못했습니다: ${errorMessage(error)}`);
  }
});

ipcMain.handle("project:openAt", async (_event, targetPath: string) => {
  // 최근 프로젝트 목록에서 바로 여는 경로입니다. 렌더러는 로컬 앱 코드뿐이고,
  // 실제로 존재하는 폴더만 열리도록 여기서 한 번 더 확인합니다.
  if (typeof targetPath !== "string" || !targetPath.trim()) {
    throw new Error("프로젝트 경로가 비어 있습니다.");
  }
  const rootPath = path.resolve(targetPath);
  const stats = await fs.stat(rootPath).catch(() => null);
  if (!stats || !stats.isDirectory()) {
    throw new Error("프로젝트 폴더를 찾을 수 없습니다. 이동되었거나 삭제되었을 수 있습니다.");
  }
  try {
    return await openWorkspaceAt(rootPath);
  } catch (error) {
    throw new Error(`프로젝트 폴더를 읽지 못했습니다: ${errorMessage(error)}`);
  }
});

ipcMain.handle("project:readConfig", async (_event, rootPath: string) => {
  const root = requireRoot(rootPath);
  return readConfigText(root);
});

ipcMain.handle("project:writeConfig", async (_event, rootPath: string, configText: string) => {
  const root = requireRoot(rootPath);
  await fs.mkdir(root, { recursive: true });
  await fs.writeFile(path.join(root, CONFIG_FILE), configText, "utf8");
});

/* ---------------- plugins 폴더 · RCON ---------------- */

/** workspace.root.path(scriptsRoot) 로 레이아웃을 다시 계산합니다. */
async function layoutOfRoot(rootPath: string): Promise<ScriptsLayout> {
  const root = requireRoot(rootPath);
  const layout = await detectScriptsLayout(root);
  if (path.resolve(layout.scriptsRoot) === root) {
    return layout;
  }
  return {
    kind: "scripts",
    openedPath: root,
    scriptsRoot: root,
    pluginsRoot: null,
    serverDir: null,
    serverPropertiesPath: null,
    note: "스크립트 폴더 · 이 폴더의 .sk 파일을 엽니다."
  };
}

/** plugins 폴더의 .jar 들을 읽어 애드온 목록을 돌려줍니다. */
ipcMain.handle("plugins:scanAddons", async (_event, rootPath: string) => {
  const layout = await layoutOfRoot(rootPath);
  if (!layout.pluginsRoot) {
    return {
      ok: false,
      pluginsRoot: null,
      items: [],
      message: "이 워크스페이스는 plugins 폴더가 아니라서 jar 를 읽을 수 없습니다. 서버의 plugins 폴더를 열어 주세요."
    };
  }
  const scanned = await scanPluginsForLayout(layout);
  return {
    ok: true,
    pluginsRoot: scanned.pluginsRoot,
    items: scanned.items,
    message:
      scanned.items.length === 0
        ? "plugins 폴더에 .jar 파일이 없습니다."
        : `plugins 폴더에서 플러그인 ${scanned.items.length}개를 찾았습니다.`
  };
});

/** 서버 폴더의 server.properties 에서 RCON 설정 상태를 읽습니다. */
ipcMain.handle("server:rconInfo", async (_event, rootPath: string) => {  const layout = await layoutOfRoot(rootPath);
  const read = await readServerProperties(layout.serverDir);
  if (!read) {
    return {
      found: false,
      serverDir: layout.serverDir,
      message: layout.serverDir
        ? "서버 폴더에서 server.properties 를 찾지 못했습니다."
        : "server.properties 를 찾지 못했습니다. plugins 폴더나 서버 폴더를 열면 자동으로 확인합니다."
    };
  }
  return {
    found: true,
    serverDir: layout.serverDir,
    path: read.path,
    enableRcon: read.info.enableRcon,
    port: read.info.port,
    hasPassword: read.info.hasPassword,
    message: read.info.enableRcon
      ? "server.properties 에 RCON 이 켜져 있습니다."
      : "server.properties 에 RCON 이 꺼져 있습니다. enable-rcon=true 로 바꾸고 서버를 재시작해야 합니다."
  };
});

/**
 * 서버 자동 연결을 다시 실행합니다. (이미 열린 프로젝트에서 server.properties 를 직접 고친 뒤
 * "다시 연결"을 누를 때, 또는 프로젝트를 새로 연 뒤 렌더러가 한 번 더 확인할 때)
 */
ipcMain.handle("server:autoConnect", async (_event, rootPath: string) => {
  const layout = await layoutOfRoot(rootPath);
  return connectServerForLayout(layout);
});

/** 저장된 RCON 비밀번호가 있는지만 알려 줍니다. 값은 렌더러로 보내지 않습니다. */
ipcMain.handle("rcon:status", async (_event, host: string, port: number) => {
  const endpoint = sanitizeRconEndpoint(host, port);
  if (!endpoint.ok) {
    return { ok: false, message: endpoint.message };
  }
  return {
    ok: true,
    host: endpoint.host,
    port: endpoint.port,
    hasPassword: await hasRconSecret(endpoint.host, endpoint.port),
    encryptionAvailable: rconEncryptionAvailable(),
    storage: rconStorageLabel()
  };
});

/**
 * 비밀번호 저장(또는 삭제). userData 에만 쓰고 프로젝트 폴더에는 남기지 않습니다.
 *  - password 문자열 : 새로 저장
 *  - null            : 저장된 비밀번호 삭제
 *  - 생략(undefined) : 기존 값 유지 (주소만 바꿀 때 비밀번호가 지워지지 않게)
 */
ipcMain.handle("rcon:saveSettings", async (_event, host: string, port: number, password?: string | null) => {
  const endpoint = sanitizeRconEndpoint(host, port);
  if (!endpoint.ok) {
    return { ok: false, message: endpoint.message };
  }
  const hasPassword =
    password === undefined
      ? await hasRconSecret(endpoint.host, endpoint.port)
      : await saveRconSecret(endpoint.host, endpoint.port, password);
  return {
    ok: true,
    host: endpoint.host,
    port: endpoint.port,
    hasPassword,
    encryptionAvailable: rconEncryptionAvailable(),
    storage: rconStorageLabel(),
    message:
      password === undefined
        ? "RCON 주소를 저장했습니다."
        : hasPassword
          ? "비밀번호를 저장했습니다."
          : "저장된 비밀번호를 지웠습니다."
  };
});

/** server.properties 의 rcon.password 를 읽어 저장합니다. (사용자가 누를 때만) */
ipcMain.handle("rcon:importFromServer", async (_event, rootPath: string, host: string, port: number) => {
  const layout = await layoutOfRoot(rootPath);
  const password = await readServerPropertiesPassword(layout.serverDir);
  if (!password) {
    return {
      ok: false,
      message: "server.properties 에서 rcon.password 를 찾지 못했습니다. 서버 설정을 확인해 주세요."
    };
  }
  const read = await readServerProperties(layout.serverDir);
  const endpoint = sanitizeRconEndpoint(host, read?.info.port ?? port);
  if (!endpoint.ok) {
    return { ok: false, message: endpoint.message };
  }
  const hasPassword = await saveRconSecret(endpoint.host, endpoint.port, password);
  return {
    ok: true,
    host: endpoint.host,
    port: endpoint.port,
    hasPassword,
    encryptionAvailable: rconEncryptionAvailable(),
    storage: rconStorageLabel(),
    message: `server.properties 의 비밀번호를 ${endpoint.host}:${endpoint.port} 로 저장했습니다.`
  };
});

/** 연결 테스트. 저장된 비밀번호로 인증하고 list 응답까지 확인합니다. */
ipcMain.handle("rcon:test", async (_event, host: string, port: number) => {
  const endpoint = sanitizeRconEndpoint(host, port);
  if (!endpoint.ok) {
    return { ok: false, command: "list", response: "", message: endpoint.message };
  }
  const password = await loadRconSecret(endpoint.host, endpoint.port);
  if (password === null) {
    return {
      ok: false,
      command: "list",
      response: "",
      message: "저장된 RCON 비밀번호가 없습니다. 설정에서 비밀번호를 먼저 저장해 주세요."
    };
  }
  return testRconConnection({ host: endpoint.host, port: endpoint.port, password });
});

/**
 * 에디터의 리로드 버튼. 스크립트 이름(없으면 전체)으로 `sk reload` 를 보냅니다.
 * 인증 정보는 main 이 userData 에서 직접 읽습니다.
 */
ipcMain.handle("rcon:reload", async (_event, host: string, port: number, scriptPath: string | null) => {
  const endpoint = sanitizeRconEndpoint(host, port);
  if (!endpoint.ok) {
    return { ok: false, command: "", response: "", message: endpoint.message };
  }
  const password = await loadRconSecret(endpoint.host, endpoint.port);
  if (password === null) {
    return {
      ok: false,
      command: "",
      response: "",
      message:
        "저장된 RCON 비밀번호가 없습니다. 리로드 설정에서 비밀번호를 저장한 뒤 다시 눌러 주세요."
    };
  }
  return reloadSkript({ host: endpoint.host, port: endpoint.port, password, scriptPath });
});

ipcMain.handle("workspace:openFolder", async () => {
  const rootPath = await askOpenDirectory({
    title: "스크립트 폴더 · 마크 서버 폴더(구동기) · plugins 폴더 열기",
    properties: ["openDirectory", "createDirectory"]
  });

  if (!rootPath) {
    return null;
  }

  const layout = await detectScriptsLayout(rootPath);
  allowedRoots.add(path.resolve(layout.scriptsRoot));
  return { ...(await snapshot(layout.scriptsRoot, layout)), server: await connectServerForLayout(layout) };
});

ipcMain.handle("workspace:refresh", async (_event, rootPath: string, openedPath?: string | null) => {
  const root = requireRoot(rootPath);
  return snapshot(root, await layoutFor(root, openedPath));
});

ipcMain.handle("workspace:readFile", async (_event, filePath: string) => {
  const resolved = resolveAllowed(filePath);
  return fs.readFile(resolved, "utf8");
});

ipcMain.handle("workspace:writeFile", async (_event, filePath: string, content: string) => {
  const resolved = resolveAllowed(filePath);
  await fs.writeFile(resolved, content, "utf8");
  notifyRoomHost(resolved, "file-changed");
});

ipcMain.handle("workspace:createFile", async (_event, rootPath: string, relativePath: string, content: string) => {
  const root = requireRoot(rootPath);
  const normalized = relativePath.replace(/\\/g, "/").replace(/^\/+/, "");

  if (!normalized || normalized.split("/").some((segment) => segment === ".." || segment === ".")) {
    throw new Error("사용할 수 없는 파일 경로입니다.");
  }
  if (!/\.sk$/i.test(normalized)) {
    throw new Error(".sk 파일만 만들 수 있습니다.");
  }

  const target = path.resolve(root, normalized);
  if (!isInside(root, target) || target === root) {
    throw new Error("워크스페이스 밖에는 파일을 만들 수 없습니다.");
  }

  // plugins 폴더만 있고 Skript/scripts 가 아직 없어도 첫 파일을 만들 수 있게 합니다.
  await fs.mkdir(path.dirname(target), { recursive: true });
  try {
    await fs.writeFile(target, content, { encoding: "utf8", flag: "wx" });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "EEXIST") {
      throw new Error("이미 같은 이름의 파일이 있습니다.");
    }
    throw error;
  }

  allowedFiles.add(target);
  notifyRoomHost(target, "file-created");
  return { path: target, name: path.basename(target), relativePath: normalized };
});

/** 폴더 만들기 — 파일 트리에서 `gui` 같은 폴더를 바로 만듭니다. */
ipcMain.handle("workspace:createFolder", async (_event, rootPath: string, relativePath: string) => {
  const root = requireRoot(rootPath);
  const target = resolveInsideWorkspace(root, relativePath);
  await fs.mkdir(target, { recursive: true });
  notifyRoomHost(target, "file-created");
  return { path: target, relativePath: relativePathOf(root, target) };
});

/** 이름 바꾸기 — 같은 워크스페이스 안에서만 됩니다. */
ipcMain.handle(
  "workspace:rename",
  async (_event, rootPath: string, fromRelative: string, toRelative: string) => {
    const root = requireRoot(rootPath);
    const from = resolveInsideWorkspace(root, fromRelative);
    const to = resolveInsideWorkspace(root, toRelative);
    if (!/\.sk$/i.test(to)) {
      throw new Error(".sk 파일로만 이름을 바꿀 수 있습니다.");
    }
    const existing = await fs.stat(to).catch(() => null);
    if (existing) {
      throw new Error("같은 이름의 파일이나 폴더가 이미 있습니다.");
    }
    await fs.mkdir(path.dirname(to), { recursive: true });
    await fs.rename(from, to);
    // 이름이 바뀌어도 계속 저장할 수 있게 허용 목록도 옮겨 줍니다.
    if (allowedFiles.delete(from)) {
      allowedFiles.add(to);
    }
    allowedFiles.add(to);
    notifyRoomHost(to, "file-renamed", relativePathOf(root, from));
    return { path: to, name: path.basename(to), relativePath: relativePathOf(root, to), from: fromRelative };
  }
);

/** 삭제 — 파일은 그대로, 폴더는 비어 있을 때만 지웁니다. */
ipcMain.handle("workspace:delete", async (_event, rootPath: string, relativePath: string) => {
  const root = requireRoot(rootPath);
  const target = resolveInsideWorkspace(root, relativePath);
  const stats = await fs.lstat(target);
  if (stats.isDirectory()) {
    const entries = await fs.readdir(target);
    if (entries.length > 0) {
      throw new Error("폴더가 비어 있지 않습니다. 안의 파일을 먼저 지워 주세요.");
    }
    await fs.rmdir(target);
  } else {
    await fs.unlink(target);
  }
  allowedFiles.delete(target);
  notifyRoomHost(target, "file-deleted");
  return { ok: true, relativePath };
});

/* ---------------- 인게임 마크 공용 리소스 라이브러리 ---------------- */

ipcMain.handle("mcLibrary:getStatus", async () => getMcLibraryStatus());

ipcMain.handle("mcLibrary:sync", async (_event, targetMcVersion: string | null) => syncMcLibrary(targetMcVersion));

ipcMain.handle("mcLibrary:pickPack", async () => pickMcLibraryPack());

ipcMain.handle("mcLibrary:removeVersion", async (_event, versionKey: string) => removeMcLibraryVersion(versionKey));

ipcMain.handle("workspace:saveAs", async (_event, suggestedName: string, content: string) => {
  const suggested = String(suggestedName ?? "script");
  const target = await askSaveFile({
    title: "Skript 파일로 저장",
    defaultPath: suggested.toLowerCase().endsWith(".sk") ? suggested : `${suggested}.sk`,
    filters: [{ name: "Skript", extensions: ["sk"] }]
  });

  if (!target) {
    return null;
  }

  try {
    await fs.writeFile(target, String(content ?? ""), "utf8");
  } catch (error) {
    throw new Error(`파일을 저장하지 못했습니다: ${errorMessage(error)}`);
  }
  allowedFiles.add(target);
  notifyRoomHost(target, "file-created");
  return { path: target, name: path.basename(target) };
});

/* ---------------- 원격 방: 호스팅(A컴) · 입장(B·C컴) (v2.15) ---------------- */

/** 지금 이 앱이 열어 둔 방 서버 (한 번에 하나) */
let roomHost: RoomHostServer | null = null;
/** 이 앱이 접속한 방 (게스트 모드) */
const roomClient = new RoomClient();
/** 게스트 롱폴링 감시 해제 */
let stopRoomWatch: (() => void) | null = null;
/** 원클릭 자동 터널 (v2.15.1) — 방을 열 때만 만들어 둡니다 */
let roomTunnel: RoomTunnel | null = null;
/** 사용자가 고급 항목에 직접 넣은 외부 주소 (자동 터널을 끄면 이 주소로 돌아갑니다) */
let manualPublicAddress: string | null = null;
/** 지금 방 서버에 실제로 적용된 외부 주소 (중복 적용 방지) */
let appliedPublicAddress: string | null = null;

function sendToRenderer(channel: string, payload: unknown) {
  for (const window of BrowserWindow.getAllWindows()) {
    window.webContents.send(channel, payload);
  }
}

/* ---------------- 원격 방 자동 터널 (v2.15.1) ---------------- */

const IDLE_TUNNEL_STATE: RoomTunnelState = { status: "idle", url: null, message: null };

function tunnelStateNow(): RoomTunnelState {
  return roomTunnel?.state() ?? { ...IDLE_TUNNEL_STATE };
}

/** 렌더러가 받는 방장 상태 — 방 서버 상태 + 터널 진행 상황 */
function roomHostView(state: RoomHostState): RoomHostState & { tunnel: RoomTunnelState } {
  return { ...state, tunnel: tunnelStateNow() };
}

function currentRoomHostView(): (RoomHostState & { tunnel: RoomTunnelState }) | null {
  return roomHost?.running ? roomHostView(roomHost.state()) : null;
}

function broadcastRoomHostState(): void {
  const view = currentRoomHostView();
  if (view) {
    sendToRenderer("room:hostState", view);
  }
}

/**
 * 터널이 준비되면 방 코드·초대 문구가 외부 주소로 저절로 바뀌고, 끊기거나 끄면
 * 사용자가 직접 넣은 주소(없으면 같은 와이파이 주소)로 되돌립니다.
 */
function applyHostAddressFromTunnel(tunnel: RoomTunnel): void {
  const host = roomHost;
  if (!host?.running) {
    return;
  }
  const tunnelState = tunnel.state();
  const desired = tunnelState.status === "ready" && tunnelState.url ? tunnelState.url : manualPublicAddress;
  if (desired !== appliedPublicAddress) {
    const result = host.setPublicAddress(desired);
    if (result.ok) {
      appliedPublicAddress = desired;
    } else if (desired !== null) {
      // 터널 주소가 해석되지 않으면 수동 주소(또는 LAN)로 돌아갑니다.
      const fallback = host.setPublicAddress(manualPublicAddress);
      appliedPublicAddress = fallback.ok ? manualPublicAddress : null;
    }
  }
  broadcastRoomHostState();
}

function ensureRoomTunnel(): RoomTunnel {
  if (!roomTunnel) {
    const tunnel = new RoomTunnel({ binDir: path.join(app.getPath("userData"), "bin") });
    tunnel.onStateChange(() => applyHostAddressFromTunnel(tunnel));
    roomTunnel = tunnel;
  }
  return roomTunnel;
}

/** 고급 항목의 수동 외부 주소 검사 (빈 값은 null = 같은 와이파이 주소) */
function parseManualPublicAddress(input: string | null): { ok: true; value: string | null } | { ok: false; message: string } {
  if (!input || !input.trim()) {
    return { ok: true, value: null };
  }
  const parsed = parseRoomAddress(input);
  if (!parsed.ok) {
    return { ok: false, message: parsed.message };
  }
  return { ok: true, value: input.trim() };
}

/** 호스트 앱에서 파일을 바꿨으면 방 참가자에게 알립니다(참가자 화면의 파일·트리 갱신). */
function notifyRoomHost(
  absolutePath: string,
  type: "file-changed" | "file-created" | "file-deleted" | "file-renamed",
  fromRelative?: string
) {
  if (!roomHost?.running) {
    return;
  }
  roomHost.notifyFileChange(absolutePath, type, fromRelative);
}

/** 워크스페이스 루트 안의 상대 경로를 실제 경로로 (`,..` · 절대 경로 차단) */
function resolveInsideWorkspace(root: string, relativePath: string): string {
  const normalized = normalizeRoomRelativePath(relativePath);
  if (!normalized.ok) {
    throw new Error(normalized.message);
  }
  const target = path.resolve(root, normalized.relativePath);
  if (!isInside(root, target) || target === root) {
    throw new Error("워크스페이스 밖의 경로는 다룰 수 없습니다.");
  }
  return target;
}

/** 절대 경로 → 워크스페이스 기준 상대 경로 */
function relativePathOf(root: string, target: string): string {
  return path.relative(path.resolve(root), path.resolve(target)).replace(/\\/g, "/");
}

/** 게스트가 보낸 방 안 파일 경로 검사 */
function guestRelativePath(value: unknown): string {
  const normalized = normalizeRoomRelativePath(value);
  if (!normalized.ok) {
    throw new Error(normalized.message);
  }
  return normalized.relativePath;
}

/** 게스트 쓰기 권한 확인 — 서버도 한 번 더 막지만 화면에서 빨리 알려 주려고 먼저 봅니다. */
function requireGuestWrite(): void {
  if (!roomClient.connected) {
    throw new Error("방에 연결되어 있지 않습니다. 방 코드로 다시 입장해 주세요.");
  }
  if (roomClient.session?.permission !== "write") {
    throw new Error("읽기 전용 권한입니다. 방장에게 편집 권한을 받아야 저장할 수 있습니다.");
  }
}

/** 참가자 화면이 쓰는 스냅샷 모양 */
type RoomGuestSnapshotDto = {
  roomId: string;
  roomName: string;
  rootName: string;
  code: string;
  address: string | null;
  nickname: string;
  permission: RoomPermission;
  selfId: string;
  entries: string[];
  config: string | null;
  participants: Array<{
    id: string;
    nickname: string;
    permission: RoomPermission;
    joinedAt: string;
    lastSeen: string;
    isHost: boolean;
  }>;
};

function toGuestSnapshot(source: {
  room: { id: string; name: string; rootName: string };
  self: { id: string; nickname: string; permission: RoomPermission; joinedAt: string };
  entries: string[];
  config: string | null;
  participants: RoomGuestSnapshotDto["participants"];
  code: string;
  address: string | { host: string; port: number; secure: boolean } | null;
}): RoomGuestSnapshotDto {
  return {
    roomId: source.room.id,
    roomName: source.room.name,
    rootName: source.room.rootName,
    code: source.code,
    address:
      source.address === null
        ? null
        : typeof source.address === "string"
          ? source.address
          : formatRoomAddress(source.address),
    nickname: source.self.nickname,
    permission: source.self.permission,
    selfId: source.self.id,
    entries: source.entries,
    config: source.config,
    participants: source.participants
  };
}

function guestSnapshotFromState(): RoomGuestSnapshotDto {
  const state = roomClient.state();
  return {
    roomId: state.roomId ?? "",
    roomName: state.roomName,
    rootName: state.rootName,
    code: state.code,
    address: state.address,
    nickname: state.nickname,
    permission: state.permission,
    selfId: roomClient.session?.id ?? "",
    entries: [],
    config: null,
    participants: []
  };
}

/** 공유할 폴더 고르기 (방 열기 모달에서 씁니다) */
ipcMain.handle("room:hostPickFolder", async () =>
  askOpenDirectory({
    title: "방으로 공유할 폴더 선택 (스크립트 폴더 · 서버 plugins 폴더)",
    buttonLabel: "이 폴더 공유",
    properties: ["openDirectory", "createDirectory"]
  })
);

ipcMain.handle(
  "room:hostStart",
  async (
    _event,
    input: {
      folderPath?: string;
      roomName?: string;
      password?: string;
      nickname?: string;
      permission?: RoomPermission;
      publicAddress?: string | null;
      /** true 면 방이 열린 뒤 외부 접속용 임시 터널(cloudflared)을 자동으로 시작합니다 (v2.15.1) */
      tunnel?: boolean;
      port?: number;
    }
  ) => {
    if (roomHost?.running) {
      return { ok: false, message: "이미 방을 열고 있습니다. 먼저 방을 닫아 주세요.", state: currentRoomHostView() };
    }
    if (roomClient.connected) {
      return { ok: false, message: "방에 접속 중에는 새 방을 열 수 없습니다. 먼저 방에서 나가 주세요.", state: null };
    }
    const folder = String(input?.folderPath ?? "").trim();
    if (!folder) {
      throw new Error("공유할 폴더를 먼저 선택해 주세요.");
    }
    let password = String(input?.password ?? "").trim();
    if (!password) {
      password = createRoomPassword(8);
    } else {
      const problem = roomPasswordProblem(password);
      if (problem) {
        throw new Error(problem);
      }
    }
    const host = new RoomHostServer({
      root: folder,
      roomName: input?.roomName,
      password,
      nickname: input?.nickname,
      defaultPermission: input?.permission === "read" ? "read" : "write",
      publicAddress: input?.publicAddress ?? null,
      port: Number(input?.port) || undefined
    });
    let state: RoomHostState;
    try {
      state = await host.start();
    } catch (error) {
      await host.stop().catch(() => undefined);
      throw error;
    }
    roomHost = host;
    manualPublicAddress = input?.publicAddress?.trim() || null;
    appliedPublicAddress = manualPublicAddress;
    host.onStateChange((next) => sendToRenderer("room:hostState", roomHostView(next)));
    // 참가자가 고친 파일을 방장(A컴) 화면에도 알립니다.
    // 방장 자신이 한 일(by 없음)은 이미 화면에 반영되어 있어 보내지 않습니다.
    const forward = new Set(["file-changed", "file-created", "file-deleted", "file-renamed", "folder-created", "tree-changed"]);
    host.onEvent((event) => {
      if (!event.by || !forward.has(event.type)) {
        return;
      }
      sendToRenderer("room:event", { ...event, hostRoom: true, roomRoot: host.root });
    });

    // 새 방을 열 때마다 이전 터널은 정리하고, 요청했으면 새로 시작합니다.
    const tunnel = ensureRoomTunnel();
    await tunnel.stop();
    if (input?.tunnel && state.port) {
      void tunnel.start(state.port);
    }
    return { ok: true, state: roomHostView(state) };
  }
);

ipcMain.handle("room:hostStop", async () => {
  const host = roomHost;
  roomHost = null;
  manualPublicAddress = null;
  appliedPublicAddress = null;
  if (roomTunnel) {
    await roomTunnel.stop();
  }
  if (!host) {
    return { ok: true, message: "열려 있는 방이 없습니다.", state: null };
  }
  await host.stop();
  return { ok: true, message: "방을 닫았습니다. 참가자 연결과 자동 터널을 정리했습니다.", state: null };
});

ipcMain.handle("room:hostState", () => currentRoomHostView());

/** 자동 터널 켜기/끄기 (v2.15.1) */
ipcMain.handle("room:hostTunnel", async (_event, enabled: boolean) => {
  const port = roomHost?.running ? roomHost.state().port : null;
  if (!roomHost?.running || !port) {
    return { ok: false, message: "방이 열려 있지 않습니다.", state: null };
  }
  const tunnel = ensureRoomTunnel();
  if (enabled) {
    const now = tunnel.state();
    if (now.status === "ready" || now.status === "starting" || now.status === "downloading") {
      return {
        ok: true,
        message: now.message ?? "외부 주소를 준비하고 있습니다.",
        state: currentRoomHostView()
      };
    }
    void tunnel.start(port);
    return {
      ok: true,
      message: "다른 네트워크에서도 접속할 수 있게 외부 주소를 만들기 시작했습니다.",
      state: currentRoomHostView()
    };
  }
  await tunnel.stop();
  const result = roomHost.setPublicAddress(manualPublicAddress);
  if (result.ok) {
    appliedPublicAddress = manualPublicAddress;
  }
  broadcastRoomHostState();
  return {
    ok: true,
    message: manualPublicAddress
      ? "자동 터널을 껐습니다. 직접 입력한 외부 주소로 돌아갑니다."
      : "자동 터널을 껐습니다. 같은 와이파이(LAN) 주소로 돌아갑니다.",
    state: currentRoomHostView()
  };
});

ipcMain.handle("room:hostSetPublicAddress", (_event, address: string | null) => {
  if (!roomHost?.running) {
    return { ok: false, message: "방이 열려 있지 않습니다.", state: null };
  }
  const parsed = parseManualPublicAddress(address);
  if (!parsed.ok) {
    return { ok: false, message: parsed.message, state: currentRoomHostView() };
  }
  manualPublicAddress = parsed.value;
  const tunnel = tunnelStateNow();
  if (tunnel.status === "ready" && tunnel.url) {
    return {
      ok: true,
      message: "자동 터널이 켜져 있어 지금은 터널 주소를 씁니다. 자동 터널을 끄면 입력한 주소로 바뀝니다.",
      state: currentRoomHostView()
    };
  }
  const result = roomHost.setPublicAddress(manualPublicAddress);
  if (result.ok) {
    appliedPublicAddress = manualPublicAddress;
  }
  return { ...result, state: roomHostView(result.state) };
});

ipcMain.handle("room:hostPermission", (_event, id: string, permission: RoomPermission) => {
  if (!roomHost?.running) {
    return { ok: false, message: "방이 열려 있지 않습니다." };
  }
  return roomHost.setParticipantPermission(id, permission);
});

ipcMain.handle("room:hostKick", (_event, id: string) => {
  if (!roomHost?.running) {
    return { ok: false, message: "방이 열려 있지 않습니다." };
  }
  return roomHost.kick(id);
});

/** 게스트: 방 코드 + 비밀번호로 입장 */
ipcMain.handle(
  "room:join",
  async (_event, input: { code?: string; password?: string; nickname?: string }) => {
    if (roomClient.connected) {
      return { ok: false, message: "이미 방에 접속 중입니다. 먼저 방에서 나가 주세요." };
    }
    if (roomHost?.running) {
      return { ok: false, message: "방을 운영 중에는 방 입장을 할 수 없습니다. 먼저 방을 닫아 주세요." };
    }
    const result = await roomClient.join({
      code: String(input?.code ?? ""),
      password: String(input?.password ?? ""),
      nickname: String(input?.nickname ?? "")
    });
    if (!result.ok) {
      return result;
    }
    stopRoomWatch?.();
    stopRoomWatch = roomClient.startWatching(
      (event) => sendToRenderer("room:event", event),
      (message) => {
        sendToRenderer("room:dropped", { message });
        // 끊긴 세션을 정리해, 다시 입장할 때 "이미 접속 중"으로 막히지 않게 합니다.
        void roomClient.leave().catch(() => undefined);
      }
    );
    return { ok: true, snapshot: toGuestSnapshot(result) };
  }
);

ipcMain.handle("room:leave", async () => {
  stopRoomWatch?.();
  stopRoomWatch = null;
  await roomClient.leave();
  return { ok: true, message: "방에서 나왔습니다." };
});

ipcMain.handle("room:state", () => (roomClient.connected ? guestSnapshotFromState() : null));

ipcMain.handle("room:snapshot", async () => {
  const snapshot = await roomClient.snapshot();
  const state = roomClient.state();
  return toGuestSnapshot({
    room: snapshot.room,
    self: snapshot.self,
    entries: snapshot.entries,
    config: snapshot.config,
    participants: snapshot.participants,
    code: state.code,
    address: state.address
  });
});

ipcMain.handle("room:ping", async (_event, code: string) => pingRoom(String(code ?? "")));

/* 게스트 파일 작업 — 호스트 서버가 권한·경로를 다시 검사합니다. */
ipcMain.handle("room:readFile", async (_event, relativePath: string) => roomClient.readFile(guestRelativePath(relativePath)));

ipcMain.handle("room:writeFile", async (_event, relativePath: string, content: string) => {
  requireGuestWrite();
  await roomClient.writeFile(guestRelativePath(relativePath), String(content ?? ""));
});

ipcMain.handle("room:createFile", async (_event, relativePath: string, content: string) => {
  requireGuestWrite();
  const relative = guestRelativePath(relativePath);
  await roomClient.createFile(relative, String(content ?? ""));
  return { path: relative, name: path.basename(relative), relativePath: relative };
});

ipcMain.handle("room:createFolder", async (_event, relativePath: string) => {
  requireGuestWrite();
  const relative = guestRelativePath(relativePath);
  await roomClient.createFolder(relative);
  return { path: relative, relativePath: relative };
});

ipcMain.handle("room:rename", async (_event, fromRelative: string, toRelative: string) => {
  requireGuestWrite();
  const from = guestRelativePath(fromRelative);
  const to = guestRelativePath(toRelative);
  await roomClient.rename(from, to);
  return { path: to, name: path.basename(to), relativePath: to, from };
});

ipcMain.handle("room:delete", async (_event, relativePath: string) => {
  requireGuestWrite();
  const relative = guestRelativePath(relativePath);
  await roomClient.remove(relative);
  return { ok: true, relativePath: relative };
});

void app.whenReady().then(() => {
  // Windows/Linux 는 앱이 직접 그리는 커스텀 메뉴바(파일·편집·보기·도움말)를 씁니다.
  // 네이티브 메뉴를 남기면 창 위에 OS 색(흰색) 띠가 생겨 앱 테마와 어긋납니다.
  Menu.setApplicationMenu(process.platform === "darwin" ? buildAppMenu() : null);
  createWindow();

  // 설치형 앱에서는 시작 후 한 번 자동으로 새 버전을 확인합니다. (개발 모드에서는 건너뜁니다)
  if (app.isPackaged) {
    setTimeout(() => {
      configureUpdater();
      void autoUpdater.checkForUpdates().catch(() => undefined);
    }, 8000);
  }

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});

/** 앱을 끌 때 열어 둔 방 서버와 참가자 연결을 정리합니다. (다른 컴퓨터가 유령 참가자로 남지 않게) */
app.on("before-quit", () => {
  stopRoomWatch?.();
  stopRoomWatch = null;
  void roomClient.leave().catch(() => undefined);
  // 자동 터널 자식 프로세스(cloudflared)가 앱 종료 뒤에도 남지 않게 즉시 끊습니다.
  roomTunnel?.killNow();
  const host = roomHost;
  roomHost = null;
  void host?.stop().catch(() => undefined);
});
