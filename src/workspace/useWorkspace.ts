import { useCallback, useEffect, useRef, useState } from "react";
import {
  createWorkspaceFile,
  createWorkspaceFolder,
  deleteWorkspaceEntry,
  normalizeSkriptFileName,
  readWorkspaceFile,
  refreshWorkspace,
  renameWorkspaceEntry,
  roomFilePath,
  saveWorkspaceFileAs,
  writeWorkspaceFile
} from "./fileSystem";
import {
  DRAFT_DEBOUNCE_MS,
  clearDraft,
  decideRestore,
  loadDraftStore,
  persistDraft,
  projectDraftKey,
  type FileDraft
} from "./drafts";
import {
  findFileByRelativePath,
  firstFile,
  isTabDirty,
  isWorkspaceReadOnly,
  type FileNode,
  type OpenTab,
  type WorkspaceState
} from "./types";

function describeError(error: unknown): string {  if (error instanceof Error && error.message) {
    return error.message;
  }
  return typeof error === "string" ? error : "알 수 없는 오류가 발생했습니다.";
}

/** 두 절대 경로가 같은 폴더를 가리키는지 (구분자·끝 슬래시·대소문자 차이 흡수) */
function samePath(left: string | null | undefined, right: string | null | undefined): boolean {
  if (!left || !right) {
    return false;
  }
  const normalize = (value: string) => value.replace(/\\/g, "/").replace(/\/+$/, "").toLowerCase();
  return normalize(left) === normalize(right);
}

function newFileTemplate(relativePath: string): string {  const name = relativePath.split("/").pop() ?? relativePath;
  return `# ${name}\n# 여기에 Skript 코드를 작성하세요. 오른쪽 "코드 흐름"에서 실행 순서를 확인할 수 있습니다.\n\n`;
}

/** 다른 참가자가 바꾼 파일 — 편집 중이라 덮어쓰지 않고 알려만 줍니다. */
export type ExternalChange = {
  name: string;
  by: string;
  at: string;
};

/** 저장하지 않고 닫았을 때 복구할지 물어볼 상태 */
export type PendingRestore = {
  path: string;
  relativePath: string;
  name: string;
  /** 디스크에 저장된 내용 */
  diskContent: string;
  /** 마지막으로 편집하던 내용 */
  draft: FileDraft;
};

export function useWorkspace(onStatus: (message: string) => void) {
  const [workspace, setWorkspace] = useState<WorkspaceState | null>(null);
  const [tabs, setTabs] = useState<OpenTab[]>([]);
  const [activePath, setActivePath] = useState<string | null>(null);
  /** 마지막으로 편집하던 내용을 복구할지 물어보기 위한 상태 */
  const [pendingRestore, setPendingRestore] = useState<PendingRestore | null>(null);
  /** 원격 방에서 다른 참가자가 바꾼 파일들 (키: 탭 경로) */
  const [externalChanges, setExternalChanges] = useState<Record<string, ExternalChange>>({});
  /** 디바운스 저장이 끝나기 전에 닫아도 잃지 않도록 최신 값을 들어 둡니다. */
  const tabsRef = useRef<OpenTab[]>([]);
  const workspaceRef = useRef<WorkspaceState | null>(null);
  tabsRef.current = tabs;
  workspaceRef.current = workspace;

  /** 지금 탭의 편집 내용을 즉시 임시 저장합니다. (닫기·복구 직전에 사용) */
  const flushDrafts = useCallback(() => {
    const current = workspaceRef.current;
    if (!current) {
      return;
    }
    const key = projectDraftKey(current);
    for (const tab of tabsRef.current) {
      if (tab.content !== tab.savedContent) {
        persistDraft(key, tab.relativePath, tab.content, tab.savedContent);
      } else {
        clearDraft(key, tab.relativePath);
      }
    }
  }, []);

  /** 창을 바로 닫아도 마지막 입력을 잃지 않도록 닫기 직전에 한 번 더 저장합니다. */
  useEffect(() => {
    const handleBeforeUnload = () => flushDrafts();
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [flushDrafts]);

  /** 편집 중인 내용을 1.2초 디바운스로 임시 저장합니다. */
  useEffect(() => {
    if (!workspace) {
      return;
    }
    const key = projectDraftKey(workspace);
    const timer = window.setTimeout(() => {
      for (const tab of tabs) {
        if (tab.content !== tab.savedContent) {
          persistDraft(key, tab.relativePath, tab.content, tab.savedContent);
        } else {
          clearDraft(key, tab.relativePath);
        }
      }
    }, DRAFT_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [tabs, workspace]);

  const activeTab = tabs.find((tab) => tab.path === activePath) ?? null;

  /** 이 파일에 남은 드래프트를 확인해 복구 후보로 올립니다. */
  const checkDraft = useCallback((project: WorkspaceState, node: FileNode, diskContent: string) => {
    const store = loadDraftStore();
    const draft = store[projectDraftKey(project)]?.[node.relativePath];
    const decision = decideRestore(draft, diskContent);
    if (decision.kind === "stale") {
      clearDraft(projectDraftKey(project), node.relativePath);
      return;
    }
    if (decision.kind === "offer") {
      setPendingRestore({
        path: node.path,
        relativePath: node.relativePath,
        name: node.name,
        diskContent,
        draft: decision.draft
      });
    }
  }, []);

  /**
   * 새 프로젝트/폴더로 전환합니다. 이전 프로젝트의 탭은 모두 닫습니다.
   *
   * - 전환 직전에 편집 중이던 내용을 드래프트로 남겨, 1.2초 디바운스가 끝나기 전에
   *   다른 프로젝트를 열어도 마지막 입력을 잃지 않습니다.
   * - 읽기에 실패해도 이전 프로젝트의 탭이 새 워크스페이스에 남지 않게, 탭을 먼저 비웁니다.
   *   (남아 있으면 새 프로젝트에서 저장을 눌렀을 때 이전 프로젝트 파일에 쓰이게 됩니다.)
   */
  const loadWorkspace = useCallback(
    async (next: WorkspaceState, preferredRelativePath?: string | null) => {
      flushDrafts();
      const file =
        (preferredRelativePath ? findFileByRelativePath(next.tree, preferredRelativePath) : undefined) ??
        firstFile(next.tree);
      setWorkspace(next);
      setTabs([]);
      setActivePath(null);
      setPendingRestore(null);
      setExternalChanges({});
      if (!file) {
        return null;
      }
      let content: string;
      try {
        content = await readWorkspaceFile(next, file.path);
      } catch (error) {
        onStatus(`열기 실패: ${describeError(error)}`);
        return file;
      }
      setTabs([
        {
          path: file.path,
          name: file.name,
          relativePath: file.relativePath,
          content,
          savedContent: content
        }
      ]);
      setActivePath(file.path);
      checkDraft(next, file, content);
      return file;
    },
    [checkDraft, flushDrafts, onStatus]
  );

  const closeWorkspace = useCallback(() => {
    flushDrafts();
    setWorkspace(null);
    setTabs([]);
    setActivePath(null);
    setPendingRestore(null);
    setExternalChanges({});
  }, [flushDrafts]);

  const hasDirtyTabs = tabs.some((tab) => isTabDirty(tab));

  const openFile = useCallback(
    async (node: FileNode) => {
      if (!workspace) {
        return;
      }
      if (tabs.some((tab) => tab.path === node.path)) {
        setActivePath(node.path);
        return;
      }
      try {
        const content = await readWorkspaceFile(workspace, node.path);
        setTabs((previous) =>
          previous.some((tab) => tab.path === node.path)
            ? previous
            : [
                ...previous,
                {
                  path: node.path,
                  name: node.name,
                  relativePath: node.relativePath,
                  content,
                  savedContent: content
                }
              ]
        );
        setActivePath(node.path);
        checkDraft(workspace, node, content);
      } catch (error) {
        onStatus(`열기 실패: ${describeError(error)}`);
      }
    },
    [checkDraft, onStatus, tabs, workspace]
  );

  const refresh = useCallback(async () => {
    if (!workspace) {
      return;
    }
    try {
      const next = await refreshWorkspace(workspace);
      setWorkspace(next);
      onStatus(workspace.kind === "room" ? "방의 파일 목록을 새로고침했습니다." : "파일 트리를 새로고침했습니다.");
    } catch (error) {
      onStatus(`새로고침 실패: ${describeError(error)}`);
    }
  }, [onStatus, workspace]);

  /** 알림 없이 트리만 새로 고칩니다. (다른 참가자의 변경 반영) */
  const refreshTreeSilently = useCallback(
    async (current: WorkspaceState) => {
      try {
        setWorkspace(await refreshWorkspace(current));
      } catch (error) {
        onStatus(`방 파일 목록을 새로 고치지 못했습니다: ${describeError(error)}`);
      }
    },
    [onStatus]
  );

  const createFile = useCallback(
    async (rawName: string): Promise<boolean> => {
      if (!workspace) {
        return false;
      }
      if (isWorkspaceReadOnly(workspace)) {
        onStatus("읽기 전용 권한입니다. 방장에게 편집 권한을 받아야 파일을 만들 수 있습니다.");
        return false;
      }
      try {
        const relativePath = normalizeSkriptFileName(rawName);
        if (findFileByRelativePath(workspace.tree, relativePath)) {
          throw new Error("이미 같은 이름의 파일이 있습니다.");
        }
        const content = newFileTemplate(relativePath);
        const created = await createWorkspaceFile(workspace, relativePath, content);
        const next = await refreshWorkspace(workspace);
        setWorkspace(next);
        setTabs((previous) => [
          ...previous,
          {
            path: created.path,
            name: created.name,
            relativePath: created.relativePath ?? relativePath,
            content,
            savedContent: content
          }
        ]);
        setActivePath(created.path);
        onStatus(`${relativePath} 파일을 만들었습니다.`);
        return true;
      } catch (error) {
        onStatus(`새 파일 실패: ${describeError(error)}`);
        return false;
      }
    },
    [onStatus, workspace]
  );

  /** 빈 폴더 만들기 — 파일 트리 상단 버튼 */
  const createFolder = useCallback(
    async (rawName: string): Promise<boolean> => {
      if (!workspace) {
        return false;
      }
      if (isWorkspaceReadOnly(workspace)) {
        onStatus("읽기 전용 권한입니다. 방장에게 편집 권한을 받아야 폴더를 만들 수 있습니다.");
        return false;
      }
      try {
        const created = await createWorkspaceFolder(workspace, rawName);
        setWorkspace(await refreshWorkspace(workspace));
        onStatus(`${created.relativePath} 폴더를 만들었습니다. (빈 폴더는 파일을 넣으면 목록에 보입니다)`);
        return true;
      } catch (error) {
        onStatus(`폴더 만들기 실패: ${describeError(error)}`);
        return false;
      }
    },
    [onStatus, workspace]
  );

  const saveTab = useCallback(
    async (path?: string): Promise<boolean> => {
      if (!workspace) {
        return false;
      }
      if (isWorkspaceReadOnly(workspace)) {
        onStatus("읽기 전용 권한입니다. 방장에게 편집 권한을 받아야 저장할 수 있습니다.");
        return false;
      }
      const tab = tabs.find((item) => item.path === (path ?? activePath));
      if (!tab) {
        return false;
      }
      try {
        await writeWorkspaceFile(workspace, tab.path, tab.content);
        setTabs((previous) =>
          previous.map((item) => (item.path === tab.path ? { ...item, savedContent: item.content } : item))
        );
        setExternalChanges((previous) => {
          if (!previous[tab.path]) {
            return previous;
          }
          const next = { ...previous };
          delete next[tab.path];
          return next;
        });
        onStatus(`${tab.name} 저장 완료`);
        return true;
      } catch (error) {
        onStatus(`저장 실패: ${describeError(error)}`);
        return false;
      }
    },
    [activePath, onStatus, tabs, workspace]
  );

  const saveTabAs = useCallback(async () => {
    const tab = activeTab;
    if (!tab || !workspace) {
      return;
    }
    try {
      const result = await saveWorkspaceFileAs(workspace, tab.name, tab.content);
      if (!result) {
        return;
      }
      // 다른 이름으로 저장하면 파일 위치가 바뀌므로, 리로드(sk reload)가 가리킬 이름도
      // 새 파일 기준으로 맞춥니다. (예전 파일 이름이 남으면 엉뚱한 스크립트를 리로드합니다)
      const rootPath = workspace.root.path;
      const relativePath =
        result.relativePath ??
        (result.path.startsWith(`${rootPath}/`) || result.path.startsWith(`${rootPath}\\`)
          ? result.path.slice(rootPath.length + 1).replace(/\\/g, "/")
          : result.name);
      setTabs((previous) =>
        previous.map((item) =>
          item.path === tab.path
            ? {
                ...item,
                path: result.path,
                name: result.name,
                relativePath,
                savedContent: item.content
              }
            : item
        )
      );
      setActivePath(result.path);
      if (workspace.kind !== "electron") {
        setWorkspace(await refreshWorkspace(workspace));
      }
      onStatus(`다른 이름으로 저장: ${result.name}`);
    } catch (error) {
      onStatus(`저장 실패: ${describeError(error)}`);
    }
  }, [activeTab, onStatus, workspace]);

  /** 파일 트리에서 이름 바꾸기 — 탭 경로도 함께 옮깁니다. */
  const renameFile = useCallback(
    async (relativePath: string, nextName: string): Promise<boolean> => {
      if (!workspace) {
        return false;
      }
      if (isWorkspaceReadOnly(workspace)) {
        onStatus("읽기 전용 권한입니다. 방장에게 편집 권한을 받아야 이름을 바꿀 수 있습니다.");
        return false;
      }
      const segments = relativePath.split("/");
      segments.pop();
      const folder = segments.join("/");
      const targetRelative = folder ? `${folder}/${nextName.trim()}` : nextName.trim();
      try {
        const renamed = await renameWorkspaceEntry(workspace, relativePath, targetRelative);
        setTabs((previous) =>
          previous.map((item) =>
            item.relativePath === relativePath
              ? {
                  ...item,
                  path: renamed.path,
                  name: renamed.name,
                  relativePath: renamed.relativePath
                }
              : item
          )
        );
        setActivePath((previous) => (previous === roomFilePath(relativePath) ? renamed.path : previous));
        setWorkspace(await refreshWorkspace(workspace));
        onStatus(`${relativePath} → ${renamed.relativePath} 이름을 바꿨습니다.`);
        return true;
      } catch (error) {
        onStatus(`이름 바꾸기 실패: ${describeError(error)}`);
        return false;
      }
    },
    [onStatus, workspace]
  );

  /** 파일 트리에서 삭제 — 열려 있던 탭도 닫습니다. */
  const deleteFile = useCallback(
    async (relativePath: string): Promise<boolean> => {
      if (!workspace) {
        return false;
      }
      if (isWorkspaceReadOnly(workspace)) {
        onStatus("읽기 전용 권한입니다. 방장에게 편집 권한을 받아야 지울 수 있습니다.");
        return false;
      }
      try {
        await deleteWorkspaceEntry(workspace, relativePath);
        const remaining = tabsRef.current.filter((item) => item.relativePath !== relativePath);
        if (remaining.length !== tabsRef.current.length) {
          setTabs(remaining);
          setActivePath((previous) =>
            tabsRef.current.some((item) => item.path === previous && item.relativePath === relativePath)
              ? (remaining[0]?.path ?? null)
              : previous
          );
        }
        setWorkspace(await refreshWorkspace(workspace));
        onStatus(`${relativePath} 파일을 지웠습니다.`);
        return true;
      } catch (error) {
        onStatus(`삭제 실패: ${describeError(error)}`);
        return false;
      }
    },
    [onStatus, workspace]
  );

  const updateContent = useCallback((path: string, content: string) => {
    setTabs((previous) => previous.map((tab) => (tab.path === path ? { ...tab, content } : tab)));
  }, []);

  const closeTab = useCallback(
    (path: string) => {
      const index = tabs.findIndex((tab) => tab.path === path);
      const next = tabs.filter((tab) => tab.path !== path);
      setTabs(next);
      if (activePath === path) {
        const fallback = next[Math.min(Math.max(index, 0), next.length - 1)];
        setActivePath(fallback ? fallback.path : null);
      }
    },
    [activePath, tabs]
  );

  /* ------------------- 원격 방 실시간 반영 (v2.15) ------------------- */

  /**
   * 다른 참가자가 파일을 저장/생성/삭제/이름 바꾸면 화면을 맞춥니다.
   * - 편집 중(저장 안 됨)인 파일은 **덮어쓰지 않고** 알림만 띄웁니다.
   *   (사용자가 `새로고침` 을 고를 때만 디스크 내용으로 바꿉니다)
   */
  const handleRoomEvent = useCallback(
    async (event: RoomEventDto) => {
      const current = workspaceRef.current;
      if (!current) {
        return;
      }
      // 방장(A컴) 화면: 참가자가 고친 파일을 내 로컬 워크스페이스에도 반영합니다.
      const hostEvent = event.hostRoom === true;
      if (current.kind !== "room" && !(hostEvent && current.kind === "electron" && samePath(current.root.path, event.roomRoot))) {
        return;
      }
      const tabsNow = tabsRef.current;
      switch (event.type) {
        case "tree-changed":
        case "file-created":
        case "folder-created":
          await refreshTreeSilently(current);
          if (event.type === "file-created" && event.path) {
            onStatus(`다른 참가자가 ${event.path} 파일을 만들었습니다.`);
          }
          return;
        case "file-deleted": {
          if (!event.path) {
            await refreshTreeSilently(current);
            return;
          }
          const open = tabsNow.find((tab) => tab.relativePath === event.path);
          if (open) {
            const remaining = tabsNow.filter((tab) => tab.path !== open.path);
            setTabs(remaining);
            setActivePath((previous) => (previous === open.path ? (remaining[0]?.path ?? null) : previous));
          }
          await refreshTreeSilently(current);
          onStatus(`다른 참가자가 ${event.path} 파일을 지웠습니다.`);
          return;
        }
        case "file-renamed": {
          if (!event.from || !event.to) {
            await refreshTreeSilently(current);
            return;
          }
          const nextPath = roomFilePath(event.to);
          setTabs((previous) =>
            previous.map((tab) =>
              tab.relativePath === event.from
                ? { ...tab, path: nextPath, relativePath: event.to as string, name: (event.to as string).split("/").pop() ?? tab.name }
                : tab
            )
          );
          setActivePath((previous) => (previous === roomFilePath(event.from as string) ? nextPath : previous));
          await refreshTreeSilently(current);
          onStatus(`다른 참가자가 ${event.from} → ${event.to} 로 이름을 바꿨습니다.`);
          return;
        }
        case "file-changed": {
          if (!event.path) {
            return;
          }
          const tab = tabsNow.find((item) => item.relativePath === event.path);
          if (!tab) {
            await refreshTreeSilently(current);
            return;
          }
          if (isTabDirty(tab)) {
            setExternalChanges((previous) => ({
              ...previous,
              [tab.path]: { name: tab.name, by: event.nickname ?? "다른 참가자", at: event.at }
            }));
            onStatus(
              `${event.nickname ?? "다른 참가자"} 님이 ${tab.name}을 저장했습니다. 편집 중이라 그대로 두었습니다.`
            );
            return;
          }
          try {
            const content = await readWorkspaceFile(current, tab.path);
            setTabs((previous) =>
              previous.map((item) =>
                item.path === tab.path ? { ...item, content, savedContent: content } : item
              )
            );
            onStatus(`${event.nickname ?? "다른 참가자"} 님이 ${tab.name}을 저장해 새로 불러왔습니다.`);
          } catch (error) {
            onStatus(`바뀐 파일을 불러오지 못했습니다: ${describeError(error)}`);
          }
          return;
        }
        case "permission": {
          if (!event.permission) {
            return;
          }
          const permission = event.permission;
          setWorkspace((previous) =>
            previous && previous.kind === "room" && previous.room
              ? { ...previous, room: { ...previous.room, permission } }
              : previous
          );
          onStatus(event.message ?? "방장이 권한을 바꿨습니다.");
          return;
        }
        case "participants": {
          if (!event.participants) {
            return;
          }
          const count = event.participants.length;
          setWorkspace((previous) =>
            previous && previous.kind === "room" && previous.room
              ? { ...previous, room: { ...previous.room, participants: count } }
              : previous
          );
          return;
        }
        default:
          return;
      }
    },
    [onStatus, refreshTreeSilently]
  );

  useEffect(() => {
    const api = window.skriptApi;
    if (typeof api?.room?.onEvent !== "function") {
      return;
    }
    return api.room.onEvent((event) => {
      void handleRoomEvent(event);
    });
  }, [handleRoomEvent]);

  /** 편집 중인데 다른 참가자가 바꾼 파일 — 지금 배너에 띄울 하나 */
  const externalChange = Object.entries(externalChanges)[0] ?? null;

  /** 배너에서 `새로고침` — 내 편집을 버리고 방의 최신 내용으로 엽니다. */
  const reloadExternal = useCallback(async () => {
    const current = workspaceRef.current;
    if (!current || !externalChange) {
      return;
    }
    const [path, info] = externalChange;
    try {
      const content = await readWorkspaceFile(current, path);
      setTabs((previous) =>
        previous.map((item) => (item.path === path ? { ...item, content, savedContent: content } : item))
      );
      setExternalChanges((previous) => {
        const next = { ...previous };
        delete next[path];
        return next;
      });
      onStatus(`${info.name}을 방의 최신 내용으로 새로 불러왔습니다.`);
    } catch (error) {
      onStatus(`새로고침 실패: ${describeError(error)}`);
    }
  }, [externalChange, onStatus]);

  /** 배너에서 `내 편집 유지` — 알림만 닫습니다. */
  const dismissExternal = useCallback(() => {
    if (!externalChange) {
      return;
    }
    const [path] = externalChange;
    setExternalChanges((previous) => {
      const next = { ...previous };
      delete next[path];
      return next;
    });
  }, [externalChange]);

  /** "가장 마지막 작성으로 돌아오기" — 디스크 내용은 그대로 두고 편집본만 되살립니다. */
  const restorePendingDraft = useCallback(() => {
    if (!pendingRestore) {
      return;
    }
    setTabs((previous) =>
      previous.map((tab) => (tab.path === pendingRestore.path ? { ...tab, content: pendingRestore.draft.content } : tab))
    );
    setActivePath(pendingRestore.path);
    onStatus(`${pendingRestore.name} · 마지막으로 작성하던 내용으로 복구했습니다. (아직 저장되지 않음)`);
    setPendingRestore(null);
  }, [onStatus, pendingRestore]);

  /** "저장된 위치로 돌아오기" — 임시 저장본을 버리고 디스크 내용으로 엽니다. */
  const discardPendingDraft = useCallback(() => {
    if (!pendingRestore) {
      return;
    }
    if (workspace) {
      clearDraft(projectDraftKey(workspace), pendingRestore.relativePath);
    }
    onStatus(`${pendingRestore.name} · 저장된 내용으로 열었습니다.`);
    setPendingRestore(null);
  }, [onStatus, pendingRestore, workspace]);

  return {
    workspace,
    tabs,
    activeTab,
    activePath,
    hasDirtyTabs,
    pendingRestore,
    externalChange,
    restorePendingDraft,
    discardPendingDraft,
    reloadExternal,
    dismissExternal,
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
    activateTab: setActivePath
  };
}
