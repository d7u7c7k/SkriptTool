export type WorkspaceKind = "memory" | "browser" | "electron" | "room";

/**
 * 원격 방 워크스페이스 정보 (v2.15).
 * 참가자(B·C컴)가 방에 들어왔을 때 파일·트리 동작은 모두 이 정보를 보고 판단합니다.
 *  - permission "read" 면 저장·만들기·이름 바꾸기·삭제를 막습니다(호스트 서버도 한 번 더 막음).
 *  - configText 는 호스트 폴더의 `.skripttool.json` 원문입니다(참가자는 고치지 않습니다).
 */
export type WorkspaceRoomInfo = {
  roomId: string;
  roomName: string;
  rootName: string;
  nickname: string;
  permission: "write" | "read";
  selfId: string;
  code: string;
  address: string | null;
  /** 접속 중인 참가자 수 (방장 포함) */
  participants: number;
  configText: string | null;
};

/**
 * 워크스페이스 레이아웃.
 *  - "scripts": 고른 폴더의 .sk 를 그대로 씁니다 (예전과 같은 동작)
 *  - "plugins": 서버의 plugins 폴더를 골랐고, plugins/Skript/scripts 의 .sk 를 씁니다
 *  - "server": 마인크래프트 서버 폴더를 골랐고, plugins/Skript/scripts 의 .sk 를 씁니다
 */
export type WorkspaceLayoutKind = "scripts" | "plugins" | "server";

export type WorkspaceLayout = {
  kind: WorkspaceLayoutKind;
  /** 사용자가 고른 폴더 (최근 목록·새로고침에 씁니다) */
  openedPath: string;
  /** .sk 를 읽고 쓰는 실제 폴더 (= workspace.root.path) */
  scriptsRoot: string;
  /** 서버 plugins 폴더 (plugins·서버 폴더를 골랐을 때만) */
  pluginsRoot: string | null;
  /** server.properties 가 있는 서버 폴더 */
  serverDir: string | null;
  /** 화면에 보여 줄 한 줄 안내 */
  note: string;
};

export type WorkspaceRoot = {
  name: string;
  path: string;
};

export type FileNode = {
  kind: "file";
  name: string;
  path: string;
  relativePath: string;
};

export type FolderNode = {
  kind: "folder";
  name: string;
  path: string;
  relativePath: string;
  children: TreeNode[];
};

export type TreeNode = FileNode | FolderNode;

export type WorkspaceSnapshot = {
  root: WorkspaceRoot;
  tree: TreeNode[];
  /** Electron에서 plugins·서버 폴더를 골랐을 때 채워집니다. 일반 폴더는 kind "scripts". */
  layout?: WorkspaceLayout;
};

export type WorkspaceState = WorkspaceSnapshot & {
  kind: WorkspaceKind;
  /** 원격 방 워크스페이스일 때만 채워집니다. */
  room?: WorkspaceRoomInfo;
};

/** 방에서 읽기 전용인지 (저장·만들기·이름 바꾸기·삭제 불가) */
export function isWorkspaceReadOnly(workspace: WorkspaceState | null | undefined): boolean {
  return Boolean(workspace && workspace.kind === "room" && workspace.room?.permission === "read");
}

export type OpenTab = {
  path: string;
  name: string;
  relativePath: string;
  content: string;
  savedContent: string;
};

export type SaveResult = {
  path: string;
  name: string;
  relativePath?: string;
};

export function isTabDirty(tab: OpenTab): boolean {
  return tab.content !== tab.savedContent;
}

export function firstFile(tree: TreeNode[]): FileNode | undefined {
  // 현재 폴더의 파일을 먼저 고르고, 없으면 하위 폴더로 내려갑니다.
  for (const node of tree) {
    if (node.kind === "file") {
      return node;
    }
  }
  for (const node of tree) {
    if (node.kind === "folder") {
      const nested = firstFile(node.children);
      if (nested) {
        return nested;
      }
    }
  }
  return undefined;
}

export function findFileByRelativePath(tree: TreeNode[], relativePath: string): FileNode | undefined {
  for (const node of tree) {
    if (node.kind === "file") {
      if (node.relativePath === relativePath) {
        return node;
      }
    } else {
      const nested = findFileByRelativePath(node.children, relativePath);
      if (nested) {
        return nested;
      }
    }
  }
  return undefined;
}

export function countFiles(tree: TreeNode[]): number {
  return tree.reduce((total, node) => total + (node.kind === "file" ? 1 : countFiles(node.children)), 0);
}

/* ------------------------- 서버 plugins 폴더 정보 ------------------------- */

/** plugins 폴더의 .jar 하나에서 읽은 정보 (main 프로세스가 plugin.yml 을 파싱) */
export type PluginJarInfo = {
  fileName: string;
  path: string;
  name: string;
  version: string;
  description: string;
  main: string;
  apiVersion: string;
  depends: string[];
  softDepends: string[];
  /** plugin.yml 의 skripttool-syntaxes (있으면 자동완성 후보로 쓸 수 있습니다) */
  syntaxes: string[];
  /** depend 에 Skript 가 있거나 이름에 Skript 가 들어가면 true */
  skriptAddon: boolean;
  /** 읽지 못했을 때 이유 */
  error?: string;
};

export type PluginScanResult = {
  ok: boolean;
  pluginsRoot: string | null;
  items: PluginJarInfo[];
  message: string;
};

/** server.properties 에서 읽은 RCON 상태 */
export type ServerRconInfoResult = {
  found: boolean;
  serverDir: string | null;
  path?: string;
  enableRcon?: boolean;
  port?: number;
  hasPassword?: boolean;
  message: string;
};
