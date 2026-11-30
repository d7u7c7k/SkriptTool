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
  getMcLibraryStatus,
  pickMcLibraryPack,
  removeMcLibraryVersion,
  syncMcLibrary
} from "./minecraftLibrary.cjs";

const isDev = Boolean(process.env.VITE_DEV_SERVER_URL);
const SKIP_DIRECTORIES = new Set(["node_modules", "dist", "dist-electron", "release", ".git", ".vscode", ".idea"]);
const MAX_DEPTH = 6;
const CONFIG_FILE = ".skripttool.json";
const MAIN_FILE = "main.sk";

/** 다이얼로그의 부모 창으로 쓸 주 창. 창을 닫으면 비웁니다. */
let mainWindow: BrowserWindow | null = null;

/* ---------------- 자동 업데이트 (electron-updater) ---------------- */

type UpdateStateDto = {
  state: "idle" | "checking" | "available" | "not-available" | "downloading" | "downloaded" | "error" | "disabled";
  version?: string;
  percent?: number;
  message?: string;
  releaseDate?: string;
};

let lastUpdateStatus: UpdateStateDto = { state: "idle" };
let updaterReady = false;

function sendUpdateStatus(next: UpdateStateDto) {
  lastUpdateStatus = next;
  for (const window of BrowserWindow.getAllWindows()) {
    window.webContents.send("update:status", next);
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
    sendUpdateStatus({ state: "available", version: info.version, releaseDate: info.releaseDate });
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

async function snapshot(rootPath: string) {
  const tree = await buildTree(rootPath);
  return { root: { name: path.basename(rootPath), path: rootPath }, tree };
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
    backgroundColor: "#0d1015",
    show: false,
    // 앱 메뉴(파일·편집·보기·도움말)가 항상 보이도록 자동 숨김을 끕니다.
    autoHideMenuBar: false,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });

  mainWindow = window;
  window.once("ready-to-show", () => window.show());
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
    const tree = await buildTree(root);
    return { root: { name: path.basename(root), path: root }, tree, config: String(configText ?? "") };
  }
);

ipcMain.handle("project:open", async () => {
  const rootPath = await askOpenDirectory({
    title: "Skript 프로젝트 폴더 열기",
    buttonLabel: "프로젝트 열기",
    properties: ["openDirectory"]
  });

  if (!rootPath) {
    return null;
  }

  try {
    allowedRoots.add(rootPath);
    const tree = await buildTree(rootPath);
    return {
      root: { name: path.basename(rootPath), path: rootPath },
      tree,
      config: await readConfigText(rootPath)
    };
  } catch (error) {
    allowedRoots.delete(rootPath);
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
    allowedRoots.add(rootPath);
    const tree = await buildTree(rootPath);
    return {
      root: { name: path.basename(rootPath), path: rootPath },
      tree,
      config: await readConfigText(rootPath)
    };
  } catch (error) {
    allowedRoots.delete(rootPath);
    throw new Error(`프로젝트 폴더를 읽지 못했습니다: ${errorMessage(error)}`);
  }
});

ipcMain.handle("project:readConfig", async (_event, rootPath: string) => {
  const root = requireRoot(rootPath);
  return readConfigText(root);
});

ipcMain.handle("project:writeConfig", async (_event, rootPath: string, configText: string) => {
  const root = requireRoot(rootPath);
  await fs.writeFile(path.join(root, CONFIG_FILE), configText, "utf8");
});

ipcMain.handle("workspace:openFolder", async () => {
  const rootPath = await askOpenDirectory({
    title: "Skript 프로젝트 폴더 열기",
    properties: ["openDirectory", "createDirectory"]
  });

  if (!rootPath) {
    return null;
  }

  allowedRoots.add(rootPath);
  return snapshot(rootPath);
});

ipcMain.handle("workspace:refresh", async (_event, rootPath: string) => {
  return snapshot(requireRoot(rootPath));
});

ipcMain.handle("workspace:readFile", async (_event, filePath: string) => {
  const resolved = resolveAllowed(filePath);
  return fs.readFile(resolved, "utf8");
});

ipcMain.handle("workspace:writeFile", async (_event, filePath: string, content: string) => {
  const resolved = resolveAllowed(filePath);
  await fs.writeFile(resolved, content, "utf8");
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
  return { path: target, name: path.basename(target), relativePath: normalized };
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
  return { path: target, name: path.basename(target) };
});

void app.whenReady().then(() => {
  Menu.setApplicationMenu(buildAppMenu());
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
