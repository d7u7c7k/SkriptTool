import { useCallback, useEffect, useRef, useState } from "react";
import {
  createWorkspaceFile,
  normalizeSkriptFileName,
  readWorkspaceFile,
  refreshWorkspace,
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
import { findFileByRelativePath, firstFile, isTabDirty, type FileNode, type OpenTab, type WorkspaceState } from "./types";

function describeError(error: unknown): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return typeof error === "string" ? error : "알 수 없는 오류가 발생했습니다.";
}

function newFileTemplate(relativePath: string): string {
  const name = relativePath.split("/").pop() ?? relativePath;
  return `# ${name}\n# 여기에 Skript 코드를 작성하세요. 오른쪽 "코드 흐름"에서 실행 순서를 확인할 수 있습니다.\n\n`;
}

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
      onStatus("파일 트리를 새로고침했습니다.");
    } catch (error) {
      onStatus(`새로고침 실패: ${describeError(error)}`);
    }
  }, [onStatus, workspace]);

  const createFile = useCallback(
    async (rawName: string): Promise<boolean> => {
      if (!workspace) {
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

  const saveTab = useCallback(
    async (path?: string): Promise<boolean> => {
      if (!workspace) {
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
    restorePendingDraft,
    discardPendingDraft,
    loadWorkspace,
    closeWorkspace,
    openFile,
    refresh,
    createFile,
    saveTab,
    saveTabAs,
    updateContent,
    closeTab,
    activateTab: setActivePath
  };
}
