import { PROJECT_CONFIG_FILE } from "../project/types";
import { pickDirectory, pickSaveFile, supportsDirectoryPicker, supportsSaveFilePicker, type DirectoryHandleLike, type FileHandleLike } from "./fsAccess";
import { sampleProject } from "./sampleProject";
import {
  firstFile,
  type FileNode,
  type FolderNode,
  type OpenTab,
  type PluginScanResult,
  type SaveResult,
  type ServerRconInfoResult,
  type TreeNode,
  type WorkspaceSnapshot,
  type WorkspaceState
} from "./types";

const MEMORY_SCHEME = "memory://";
const BROWSER_SCHEME = "browser://";
/** 원격 방 파일 경로 접두사 — main 이 이 경로를 방 상대 경로로 바꿔 서버에 물어봅니다. */
const ROOM_SCHEME = "room://";
const MEMORY_ROOT_PATH = `${MEMORY_SCHEME}/`;
const SKIP_FOLDERS = new Set(["node_modules", "dist", "dist-electron", "release", ".git", ".vscode"]);

type MemoryProject = {
  rootName: string;
  files: Map<string, string>;
  configText: string | null;
};

function freshMemoryProject(): MemoryProject {
  return {
    rootName: "예제 프로젝트",
    files: new Map(sampleProject.map((file) => [file.relativePath, file.content])),
    configText: null
  };
}

let memoryProject: MemoryProject = freshMemoryProject();
let browserRootHandle: DirectoryHandleLike | null = null;
const browserSavedHandles = new Map<string, FileHandleLike>();

export function memoryPath(relativePath: string): string {
  return `${MEMORY_SCHEME}${relativePath}`;
}

export function relativePathFromMemory(path: string): string {
  return path.startsWith(MEMORY_SCHEME) ? path.slice(MEMORY_SCHEME.length) : path;
}

function relativePathFromBrowser(path: string): string {
  return path.startsWith(BROWSER_SCHEME) ? path.slice(BROWSER_SCHEME.length) : path;
}

type TreeEntry = { relativePath: string };

type RawFolder = {
  folders: Map<string, RawFolder>;
  files: Array<{ name: string; relativePath: string }>;
};

function buildTree(entries: TreeEntry[], pathFor: (relativePath: string) => string): TreeNode[] {  const root: RawFolder = { folders: new Map(), files: [] };

  for (const entry of entries) {
    const segments = entry.relativePath.split("/").filter(Boolean);
    if (segments.length === 0) {
      continue;
    }
    const fileName = segments.pop();
    if (!fileName) {
      continue;
    }
    let cursor = root;
    for (const segment of segments) {
      let next = cursor.folders.get(segment);
      if (!next) {
        next = { folders: new Map(), files: [] };
        cursor.folders.set(segment, next);
      }
      cursor = next;
    }
    cursor.files.push({ name: fileName, relativePath: entry.relativePath });
  }

  const convert = (folder: RawFolder, base: string): TreeNode[] => {
    const folderNodes: FolderNode[] = [...folder.folders.entries()]
      .sort(([left], [right]) => left.localeCompare(right, "ko"))
      .map(([name, child]) => {
        const relativePath = base ? `${base}/${name}` : name;
        return {
          kind: "folder",
          name,
          path: pathFor(relativePath),
          relativePath,
          children: convert(child, relativePath)
        };
      });
    const fileNodes: FileNode[] = folder.files
      .sort((left, right) => left.name.localeCompare(right.name, "ko"))
      .map((file) => ({
        kind: "file",
        name: file.name,
        path: pathFor(file.relativePath),
        relativePath: file.relativePath
      }));
    return [...folderNodes, ...fileNodes];
  };

  return convert(root, "");
}

function memoryWorkspace(): WorkspaceState {
  const tree = buildTree(
    [...memoryProject.files.keys()].map((relativePath) => ({ relativePath })),
    memoryPath
  );
  return { kind: "memory", root: { name: memoryProject.rootName, path: MEMORY_ROOT_PATH }, tree };
}

/* ------------------- 원격 방(v2.15) 워크스페이스 ------------------- */

/** 방 파일 경로 — main 이 `room://` 뒤의 상대 경로만 호스트 서버로 보냅니다. */
export function roomFilePath(relativePath: string): string {
  return `${ROOM_SCHEME}${relativePath}`;
}

export function relativePathFromRoom(path: string): string {
  return path.startsWith(ROOM_SCHEME) ? path.slice(ROOM_SCHEME.length) : path;
}

/** 방마다 고유한 워크스페이스 키 (드래프트 분리용) */
export function roomRootPath(roomId: string): string {
  return `${ROOM_SCHEME}${roomId}`;
}

/** 상대 경로 목록으로 파일 트리를 만립니다. (원격 방·브라우저 폴더 공통) */
export function buildTreeFromEntries(entries: string[], pathFor: (relativePath: string) => string): TreeNode[] {
  return buildTree(
    entries.map((relativePath) => ({ relativePath })),
    pathFor
  );
}

/** 방 입장 응답 → 렌더러 워크스페이스 */
export function roomWorkspaceFromSnapshot(snapshot: RoomGuestSnapshotDto): WorkspaceState {
  return {
    kind: "room",
    root: { name: snapshot.roomName || snapshot.rootName, path: roomRootPath(snapshot.roomId || "room") },
    tree: buildTreeFromEntries(snapshot.entries, roomFilePath),
    room: {
      roomId: snapshot.roomId,
      roomName: snapshot.roomName,
      rootName: snapshot.rootName,
      nickname: snapshot.nickname,
      permission: snapshot.permission,
      selfId: snapshot.selfId,
      code: snapshot.code,
      address: snapshot.address,
      participants: snapshot.participants.length,
      configText: snapshot.config
    }
  };
}

function firstTabFor(state: WorkspaceState, content: string, file: FileNode): OpenTab {  return {
    path: file.path,
    name: file.name,
    relativePath: file.relativePath,
    content,
    savedContent: content
  };
}

/** 예제 워크스페이스(메모리)를 새로 만듭니다. */
export function createExampleWorkspace(configText: string | null): { state: WorkspaceState; initialFile: OpenTab | null } {
  memoryProject = freshMemoryProject();
  memoryProject.configText = configText;
  const state = memoryWorkspace();
  const file = firstFile(state.tree);
  const initialFile = file ? firstTabFor(state, memoryProject.files.get(file.relativePath) ?? "", file) : null;
  return { state, initialFile };
}

/** 브라우저 폴백·예제용 인메모리 프로젝트를 만듭니다. */
export function createMemoryProject(
  name: string,
  mainContent: string,
  configText: string
): { state: WorkspaceState; initialFile: OpenTab | null } {
  memoryProject = {
    rootName: name,
    files: new Map([["main.sk", mainContent]]),
    configText
  };
  const state = memoryWorkspace();
  const file = firstFile(state.tree);
  const initialFile = file ? firstTabFor(state, memoryProject.files.get(file.relativePath) ?? "", file) : null;
  return { state, initialFile };
}

export function detectWorkspaceKind(): WorkspaceState["kind"] {
  if (window.skriptApi) {
    return "electron";
  }
  return supportsDirectoryPicker() ? "browser" : "memory";
}

async function scanBrowserDirectory(handle: DirectoryHandleLike): Promise<WorkspaceSnapshot> {
  const entries: TreeEntry[] = [];

  const walk = async (directory: DirectoryHandleLike, base: string, depth: number): Promise<void> => {
    if (depth > 6) {
      return;
    }
    for await (const entry of directory.values()) {
      if (entry.name.startsWith(".")) {
        continue;
      }
      if (entry.kind === "directory") {
        if (SKIP_FOLDERS.has(entry.name)) {
          continue;
        }
        await walk(entry, base ? `${base}/${entry.name}` : entry.name, depth + 1);
      } else if (/\.sk$/i.test(entry.name)) {
        entries.push({ relativePath: base ? `${base}/${entry.name}` : entry.name });
      }
    }
  };

  await walk(handle, "", 0);

  return {
    root: { name: handle.name, path: `${BROWSER_SCHEME}/` },
    tree: buildTree(entries, (relativePath) => `${BROWSER_SCHEME}${relativePath}`)
  };
}

async function readBrowserConfigText(handle: DirectoryHandleLike): Promise<string | null> {
  try {
    const fileHandle = await handle.getFileHandle(PROJECT_CONFIG_FILE, { create: false });
    const file = await fileHandle.getFile();
    return await file.text();
  } catch {
    return null;
  }
}

async function writeBrowserConfigText(handle: DirectoryHandleLike, text: string): Promise<void> {
  const fileHandle = await handle.getFileHandle(PROJECT_CONFIG_FILE, { create: true });
  const writable = await fileHandle.createWritable();
  await writable.write(text);
  await writable.close();
}

export type OpenedProject = {
  state: WorkspaceState;
  /** .skripttool.json 원문. 없으면 null (기본값으로 열고 저장하면 됩니다) */
  configText: string | null;
  /** 서버 폴더(또는 plugins 폴더)를 열었을 때 Electron이 읽어 온 서버 정보 */
  server?: ServerConnectDto | null;
};

/**
 * preload가 오래된 빌드라 메서드가 없으면 "xxx is not a function" 대신
 * 무엇을 해야 하는지 알려 줍니다. (dist-electron이 낡았을 때 생기는 문제)
 */
function requireApiMethod(api: SkriptApi, method: string, feature: string): void {
  const value = (api as unknown as Record<string, unknown>)[method];
  if (typeof value !== "function") {
    throw new Error(
      `${feature} 기능을 이 빌드에서 찾지 못했습니다. 앱을 다시 빌드(npm run build)한 뒤 실행해 주세요.`
    );
  }
}

/** 폴더 선택 다이얼로그로 프로젝트를 엽니다. */
export async function openProjectFolder(): Promise<OpenedProject | null> {
  const api = window.skriptApi;
  if (api) {
    requireApiMethod(api, "openProject", "프로젝트 열기");
    const opened = await api.openProject();
    if (!opened) {
      return null;
    }
    return {
      state: { kind: "electron", root: opened.root, tree: opened.tree, layout: opened.layout },
      configText: opened.config,
      server: opened.server ?? null
    };
  }

  if (!supportsDirectoryPicker()) {
    throw new Error("이 환경에서는 폴더 열기를 지원하지 않습니다. 새 프로젝트를 만들거나 예제 워크스페이스를 사용하세요.");
  }

  const handle = await pickDirectory();
  browserRootHandle = handle;
  const snapshot = await scanBrowserDirectory(handle);
  return {
    state: { ...snapshot, kind: "browser" },
    configText: await readBrowserConfigText(handle)
  };
}

/** 최근 프로젝트 목록에서 경로로 바로 엽니다. (Electron) */
export async function openProjectAtPath(targetPath: string): Promise<OpenedProject> {
  const api = window.skriptApi;
  if (!api) {
    throw new Error("경로로 프로젝트를 여는 기능은 데스크톱 앱에서만 지원합니다.");
  }
  requireApiMethod(api, "openProjectAt", "최근 프로젝트 열기");
  const opened = await api.openProjectAt(targetPath);
  return {
    state: { kind: "electron", root: opened.root, tree: opened.tree, layout: opened.layout },
    configText: opened.config,
    server: opened.server ?? null
  };
}

/** Electron: 선택한 상위 폴더 아래에 프로젝트 폴더와 기본 파일을 만듭니다. */
export async function createProjectOnDisk(
  parentPath: string,
  folderName: string,
  configText: string,
  mainContent: string
): Promise<OpenedProject> {
  const api = window.skriptApi;
  if (!api) {
    throw new Error("폴더에 프로젝트를 만드는 기능은 데스크톱 앱에서만 지원합니다.");
  }
  requireApiMethod(api, "createProject", "새 프로젝트 만들기");
  const created = await api.createProject(parentPath, folderName, configText, mainContent);
  return {
    state: { kind: "electron", root: created.root, tree: created.tree, layout: created.layout },
    configText,
    server: created.server ?? null
  };
}

export async function refreshWorkspace(workspace: WorkspaceState): Promise<WorkspaceState> {
  if (workspace.kind === "electron" && window.skriptApi) {
    const snapshot = await window.skriptApi.refreshFolder(workspace.root.path, workspace.layout?.openedPath ?? null);
    return { ...snapshot, kind: "electron", layout: snapshot.layout ?? workspace.layout };
  }
  if (workspace.kind === "room") {
    const api = window.skriptApi;
    if (!api?.room) {
      throw new Error("원격 방을 이 빌드에서 찾지 못했습니다. 앱을 다시 빌드(npm run build)한 뒤 실행해 주세요.");
    }
    return roomWorkspaceFromSnapshot(await api.room.snapshot());
  }
  if (workspace.kind === "browser") {
    if (!browserRootHandle) {
      throw new Error("폴더 연결이 만료되었습니다. 폴더를 다시 열어 주세요.");
    }
    const snapshot = await scanBrowserDirectory(browserRootHandle);
    return { ...snapshot, kind: "browser" };
  }

  return memoryWorkspace();
}

export async function readProjectConfigText(workspace: WorkspaceState): Promise<string | null> {
  if (workspace.kind === "electron" && window.skriptApi) {
    return window.skriptApi.readProjectConfig(workspace.root.path);
  }
  if (workspace.kind === "room") {
    return workspace.room?.configText ?? null;
  }
  if (workspace.kind === "browser") {
    if (!browserRootHandle) {
      return null;
    }
    return readBrowserConfigText(browserRootHandle);
  }
  return memoryProject.configText;
}

export async function writeProjectConfigText(workspace: WorkspaceState, text: string): Promise<void> {
  if (workspace.kind === "electron" && window.skriptApi) {
    await window.skriptApi.writeProjectConfig(workspace.root.path, text);
    return;
  }
  if (workspace.kind === "room") {
    // 원격 방의 `.skripttool.json` 은 방장(A컴) 폴더의 것입니다. 참가자는 고치지 않습니다.
    return;
  }
  if (workspace.kind === "browser") {
    if (!browserRootHandle) {
      throw new Error("폴더 연결이 만료되었습니다. 폴더를 다시 열어 주세요.");
    }
    await writeBrowserConfigText(browserRootHandle, text);
    return;
  }
  memoryProject.configText = text;
}

async function resolveBrowserFile(relativePath: string, create: boolean) {
  if (!browserRootHandle) {
    throw new Error("먼저 폴더를 열어 주세요.");
  }
  const segments = relativePath.split("/").filter(Boolean);
  const fileName = segments.pop();
  if (!fileName) {
    throw new Error("파일 이름이 비어 있습니다.");
  }
  let directory = browserRootHandle;
  for (const segment of segments) {
    directory = await directory.getDirectoryHandle(segment, { create });
  }
  return directory.getFileHandle(fileName, { create });
}

export async function readWorkspaceFile(workspace: WorkspaceState, path: string): Promise<string> {
  if (workspace.kind === "electron" && window.skriptApi) {
    return window.skriptApi.readFile(path);
  }
  if (workspace.kind === "room") {
    const api = window.skriptApi;
    if (!api?.room) {
      throw new Error("원격 방을 이 빌드에서 찾지 못했습니다. 앱을 다시 빌드한 뒤 실행해 주세요.");
    }
    const file = await api.room.readFile(relativePathFromRoom(path));
    return file.content;
  }
  if (workspace.kind === "browser") {
    const handle = await resolveBrowserFile(relativePathFromBrowser(path), false);
    const file = await handle.getFile();
    return file.text();
  }
  const relativePath = relativePathFromMemory(path);
  const content = memoryProject.files.get(relativePath);
  if (content === undefined) {
    throw new Error("파일을 찾을 수 없습니다.");
  }
  return content;
}

export async function writeWorkspaceFile(workspace: WorkspaceState, path: string, content: string): Promise<void> {
  if (workspace.kind === "electron" && window.skriptApi) {
    await window.skriptApi.writeFile(path, content);
    return;
  }
  if (workspace.kind === "room") {
    const api = window.skriptApi;
    if (!api?.room) {
      throw new Error("원격 방을 이 빌드에서 찾지 못했습니다.");
    }
    await api.room.writeFile(relativePathFromRoom(path), content);
    return;
  }
  if (workspace.kind === "browser") {
    const savedHandle = path.startsWith("saved://") ? browserSavedHandles.get(path) : undefined;
    const handle = savedHandle ?? (await resolveBrowserFile(relativePathFromBrowser(path), false));
    const writable = await handle.createWritable();
    await writable.write(content);
    await writable.close();
    return;
  }
  memoryProject.files.set(relativePathFromMemory(path), content);
}

export function normalizeSkriptFileName(input: string): string {
  const cleaned = input
    .trim()
    .replace(/\\/g, "/")
    .replace(/^\/+/, "")
    .replace(/\/{2,}/g, "/");
  if (!cleaned) {
    throw new Error("파일 이름을 입력해 주세요.");
  }
  if (cleaned.split("/").some((segment) => segment === ".." || segment === ".")) {
    throw new Error("상위 폴더(..)로는 만들 수 없습니다.");
  }
  return /\.sk$/i.test(cleaned) ? cleaned : `${cleaned}.sk`;
}

export async function createWorkspaceFile(
  workspace: WorkspaceState,
  relativePath: string,
  content: string
): Promise<SaveResult & { content: string }> {
  const name = relativePath.split("/").pop() ?? relativePath;

  if (workspace.kind === "electron" && window.skriptApi) {
    const result = await window.skriptApi.createFile(workspace.root.path, relativePath, content);
    return { ...result, content };
  }

  if (workspace.kind === "room") {
    const api = window.skriptApi;
    if (!api?.room) {
      throw new Error("원격 방을 이 빌드에서 찾지 못했습니다.");
    }
    const created = await api.room.createFile(relativePath, content);
    const relative = created.relativePath ?? relativePath;
    return { path: roomFilePath(relative), name: created.name ?? name, relativePath: relative, content };
  }

  if (workspace.kind === "browser") {
    const handle = await resolveBrowserFile(relativePath, true);
    const writable = await handle.createWritable();
    await writable.write(content);
    await writable.close();
    return { path: `${BROWSER_SCHEME}${relativePath}`, name, relativePath, content };
  }

  if (memoryProject.files.has(relativePath)) {
    throw new Error("이미 같은 이름의 파일이 있습니다.");
  }
  memoryProject.files.set(relativePath, content);
  return { path: memoryPath(relativePath), name, relativePath, content };
}

export async function saveWorkspaceFileAs(
  workspace: WorkspaceState,
  suggestedName: string,
  content: string
): Promise<SaveResult | null> {
  if (workspace.kind === "electron" && window.skriptApi) {
    return window.skriptApi.saveFileAs(suggestedName, content);
  }

  if (workspace.kind === "room") {
    // 방 파일은 호스트 폴더 안에서만 존재합니다. 내 컴퓨터로 내려받지는 않습니다.
    throw new Error("원격 방에서는 '다른 이름으로 저장' 대신 파일 트리의 이름 바꾸기를 써 주세요.");
  }

  if (workspace.kind === "browser" && supportsSaveFilePicker()) {
    const handle = await pickSaveFile(suggestedName);
    const writable = await handle.createWritable();
    await writable.write(content);
    await writable.close();
    const savedPath = `saved://${handle.name}`;
    browserSavedHandles.set(savedPath, handle);
    return { path: savedPath, name: handle.name };
  }

  // 마지막 폴백: 현재 메모리 프로젝트의 exports 폴더로 저장
  const relativePath = `exports/${suggestedName.endsWith(".sk") ? suggestedName : `${suggestedName}.sk`}`;
  memoryProject.files.set(relativePath, content);
  return { path: memoryPath(relativePath), name: relativePath.split("/").pop() ?? suggestedName, relativePath };
}

/* ------------------- 폴더 만들기 · 이름 바꾸기 · 삭제 (파일 트리) ------------------- */

/** 폴더·파일 상대 경로 다듬기 (`..` 차단, 슬래시 통일) */
function cleanRelativePath(input: string, what: string): string {
  const cleaned = String(input ?? "")
    .trim()
    .replace(/\\/g, "/")
    .replace(/^\/+/, "")
    .replace(/\/{2,}/g, "/")
    .replace(/\/+$/, "");
  if (!cleaned) {
    throw new Error(`${what} 이름을 입력해 주세요.`);
  }
  if (cleaned.split("/").some((segment) => segment === ".." || segment === ".")) {
    throw new Error("상위 폴더(..)로는 만들 수 없습니다.");
  }
  return cleaned;
}

async function resolveBrowserDirectory(relativePath: string, create: boolean): Promise<DirectoryHandleLike> {
  if (!browserRootHandle) {
    throw new Error("먼저 폴더를 열어 주세요.");
  }
  let directory = browserRootHandle;
  for (const segment of relativePath.split("/").filter(Boolean)) {
    directory = await directory.getDirectoryHandle(segment, { create });
  }
  return directory;
}

/** 폴더 만들기 — 지금은 빈 폴더라도 목록에 나오지는 않고, 파일을 넣으면 나타납니다. */
export async function createWorkspaceFolder(
  workspace: WorkspaceState,
  relativePath: string
): Promise<{ relativePath: string }> {
  const cleaned = cleanRelativePath(relativePath, "폴더");
  if (workspace.kind === "electron" && window.skriptApi) {
    const created = await window.skriptApi.createFolder(workspace.root.path, cleaned);
    return { relativePath: created.relativePath ?? cleaned };
  }
  if (workspace.kind === "room") {
    const api = window.skriptApi;
    if (!api?.room) {
      throw new Error("원격 방을 이 빌드에서 찾지 못했습니다.");
    }
    await api.room.createFolder(cleaned);
    return { relativePath: cleaned };
  }
  if (workspace.kind === "browser") {
    await resolveBrowserDirectory(cleaned, true);
    return { relativePath: cleaned };
  }
  // 메모리 프로젝트는 폴더를 따로 두지 않습니다. (파일 경로에 폴더가 포함됩니다)
  return { relativePath: cleaned };
}

/** 이름 바꾸기 — `.sk` 파일만 지원합니다. */
export async function renameWorkspaceEntry(
  workspace: WorkspaceState,
  fromRelative: string,
  toRelative: string
): Promise<{ path: string; name: string; relativePath: string; from: string }> {
  const from = cleanRelativePath(fromRelative, "파일");
  const to = cleanRelativePath(toRelative, "새 파일");
  if (!/\.sk$/i.test(to)) {
    throw new Error("\".sk\" 파일로만 이름을 바꿀 수 있습니다.");
  }
  const name = to.split("/").pop() ?? to;
  if (workspace.kind === "electron" && window.skriptApi) {
    const renamed = await window.skriptApi.renameEntry(workspace.root.path, from, to);
    return { path: renamed.path, name: renamed.name ?? name, relativePath: renamed.relativePath ?? to, from };
  }
  if (workspace.kind === "room") {
    const api = window.skriptApi;
    if (!api?.room) {
      throw new Error("원격 방을 이 빌드에서 찾지 못했습니다.");
    }
    await api.room.rename(from, to);
    return { path: roomFilePath(to), name, relativePath: to, from };
  }
  if (workspace.kind === "browser") {
    throw new Error("브라우저 폴더에서는 이름 바꾸기를 지원하지 않습니다. 데스크톱 앱이나 원격 방에서 해 주세요.");
  }
  const content = memoryProject.files.get(from);
  if (content === undefined) {
    throw new Error("이름을 바꿀 파일을 찾을 수 없습니다.");
  }
  if (memoryProject.files.has(to)) {
    throw new Error("같은 이름의 파일이 이미 있습니다.");
  }
  memoryProject.files.delete(from);
  memoryProject.files.set(to, content);
  return { path: memoryPath(to), name, relativePath: to, from };
}

/** 삭제 — 파일 또는 빈 폴더 */
export async function deleteWorkspaceEntry(workspace: WorkspaceState, relativePath: string): Promise<void> {
  const cleaned = cleanRelativePath(relativePath, "파일");
  if (workspace.kind === "electron" && window.skriptApi) {
    await window.skriptApi.deleteEntry(workspace.root.path, cleaned);
    return;
  }
  if (workspace.kind === "room") {
    const api = window.skriptApi;
    if (!api?.room) {
      throw new Error("원격 방을 이 빌드에서 찾지 못했습니다.");
    }
    await api.room.remove(cleaned);
    return;
  }
  if (workspace.kind === "browser") {
    if (!browserRootHandle) {
      throw new Error("먼저 폴더를 열어 주세요.");
    }
    const segments = cleaned.split("/").filter(Boolean);
    const name = segments.pop();
    if (!name) {
      throw new Error("지울 파일 이름이 비어 있습니다.");
    }
    const directory = await resolveBrowserDirectory(segments.join("/"), false);
    await directory.removeEntry(name);
    return;
  }
  if (!memoryProject.files.delete(cleaned)) {
    throw new Error("지울 파일을 찾을 수 없습니다.");
  }
}

/* ------------------- 서버 plugins 폴더 · server.properties ------------------- */

/**
 * 워크스페이스가 서버 plugins 폴더(또는 서버 폴더)를 가리킬 때 그 plugins 폴더의 .jar 목록을 읽습니다.
 * 일반 폴더·브라우저 모드에서는 데스크톱 기능이 없으므로 안내 문구만 돌려줍니다.
 */
export async function scanWorkspacePlugins(workspace: WorkspaceState): Promise<PluginScanResult> {
  const api = window.skriptApi;
  if (!api?.plugins || workspace.kind !== "electron") {
    return {
      ok: false,
      pluginsRoot: null,
      items: [],
      message: "plugins 폴더의 jar 읽기는 데스크톱 앱에서 plugins 폴더를 열었을 때만 됩니다."
    };
  }
  if (typeof api.plugins.scanAddons !== "function") {
    throw new Error("plugins 폴더 애드온 감지 기능을 이 빌드에서 찾지 못했습니다. 앱을 다시 빌드(npm run build)한 뒤 실행해 주세요.");
  }
  return api.plugins.scanAddons(workspace.root.path);
}

/** 워크스페이스에 딸린 server.properties 의 RCON 설정 상태를 읽습니다. */
export async function readWorkspaceRconInfo(workspace: WorkspaceState | null): Promise<ServerRconInfoResult> {
  const api = window.skriptApi;
  if (!api?.server || !workspace || workspace.kind !== "electron") {
    return {
      found: false,
      serverDir: null,
      message: "server.properties 확인은 데스크톱 앱에서 서버 plugins 폴더를 열었을 때 자동으로 됩니다."
    };
  }
  return api.server.rconInfo(workspace.root.path);
}

/**
 * 이미 연 프로젝트에서 서버 자동 연결을 다시 실행합니다.
 * (server.properties 를 직접 고쳤거나, 처음 열 때 RCON 이 꺼져 있던 경우)
 */
export async function reconnectWorkspaceServer(workspace: WorkspaceState | null): Promise<ServerConnectDto | null> {
  const api = window.skriptApi;
  if (!api?.server || !workspace || workspace.kind !== "electron") {
    return null;
  }
  if (typeof api.server.autoConnect !== "function") {
    throw new Error("서버 자동 연결 기능을 이 빌드에서 찾지 못했습니다. 앱을 다시 빌드(npm run build)한 뒤 실행해 주세요.");
  }
  return api.server.autoConnect(workspace.root.path);
}
