/**
 * 편집 중 임시 자동저장(드래프트).
 *
 * 정우님 피드백: "저장 안 하고 꺼도 다시 해당 프로젝트 열 때 마지막 작성으로 돌아오기 /
 * 저장된 위치로 돌아오기 해 줘."
 *
 * - 파일 내용을 1.2초 디바운스로 localStorage에 적어 둡니다. (프로젝트 경로 + 파일 경로 기준)
 * - 디스크에 마지막으로 저장된 내용(savedContent)도 같이 보관해서, 다시 열 때
 *   "디스크가 그대로인데 드래프트만 다르다" = 복구 후보로 판단합니다.
 * - 디스크 파일이 드래프트를 만든 뒤에 바뀌었다면(다른 편집기에서 저장 등) 복구를 권하지 않고 버립니다.
 *
 * React를 모르는 순수 모듈이라 `npm run verify:completion`에서 그대로 검사합니다.
 */

export const DRAFT_STORAGE_KEY = "skripttool.drafts.v1";

/** 한 파일의 임시 저장본 */
export type FileDraft = {
  /** 편집 중이던 내용 */
  content: string;
  /** 이 내용이 만들어질 때 디스크에 저장되어 있던 내용 */
  savedContent: string;
  /** 마지막으로 임시 저장한 시각 (ISO) */
  updatedAt: string;
};

/** 한 프로젝트의 파일별 드래프트 (키: 파일 상대 경로) */
export type ProjectDrafts = Record<string, FileDraft>;

/** 전체 저장소 (키: 프로젝트 키) */
export type DraftStore = Record<string, ProjectDrafts>;

/** 너무 큰 파일은 임시 저장하지 않습니다 (localStorage 용량 보호). */
export const MAX_DRAFT_BYTES = 200_000;
/** 프로젝트당 보관할 최대 파일 수 */
export const MAX_DRAFTS_PER_PROJECT = 40;
/** 마지막 편집 후 이만큼 지나면 저장합니다. */
export const DRAFT_DEBOUNCE_MS = 1200;

export type DraftProjectLike = {
  kind: "memory" | "browser" | "electron" | "room";
  root: { name: string; path: string };
};

/** 프로젝트를 구분하는 키. 메모리 프로젝트는 이름으로만 구분합니다. */
export function projectDraftKey(project: DraftProjectLike): string {
  if (project.kind === "memory") {
    return `memory:${project.root.name}`;
  }
  return `${project.kind}:${project.root.path}`;
}

function isFileDraft(value: unknown): value is FileDraft {
  if (!value || typeof value !== "object") {
    return false;
  }
  const candidate = value as Partial<FileDraft>;
  return typeof candidate.content === "string" && typeof candidate.savedContent === "string";
}

/** 저장소 전체를 읽습니다. 깨진 값은 조용히 버립니다. */
export function readDraftStore(raw: string | null): DraftStore {
  if (!raw) {
    return {};
  }
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object") {
      return {};
    }
    const store: DraftStore = {};
    for (const [projectKey, projectValue] of Object.entries(parsed as Record<string, unknown>)) {
      if (!projectValue || typeof projectValue !== "object") {
        continue;
      }
      const drafts: ProjectDrafts = {};
      for (const [path, draftValue] of Object.entries(projectValue as Record<string, unknown>)) {
        if (path && isFileDraft(draftValue)) {
          drafts[path] = {
            content: draftValue.content,
            savedContent: draftValue.savedContent,
            updatedAt: typeof draftValue.updatedAt === "string" ? draftValue.updatedAt : new Date(0).toISOString()
          };
        }
      }
      if (Object.keys(drafts).length > 0) {
        store[projectKey] = drafts;
      }
    }
    return store;
  } catch {
    return {};
  }
}

export function serializeDraftStore(store: DraftStore): string {
  return JSON.stringify(store);
}

/** 드래프트 하나를 넣은 새 저장소 (원본은 바꾸지 않음). */
export function withDraft(
  store: DraftStore,
  projectKey: string,
  relativePath: string,
  draft: FileDraft
): DraftStore {
  const project = { ...(store[projectKey] ?? {}) };
  project[relativePath] = draft;

  // 오래된 것부터 정리해 파일 수를 제한합니다.
  const paths = Object.keys(project);
  if (paths.length > MAX_DRAFTS_PER_PROJECT) {
    paths
      .sort((left, right) => (project[left].updatedAt < project[right].updatedAt ? -1 : 1))
      .slice(0, paths.length - MAX_DRAFTS_PER_PROJECT)
      .forEach((oldPath) => {
        delete project[oldPath];
      });
  }

  return { ...store, [projectKey]: project };
}

/** 드래프트 하나를 지운 새 저장소. 그 프로젝트의 마지막 파일이면 프로젝트 키도 지웁니다. */
export function withoutDraft(store: DraftStore, projectKey: string, relativePath: string): DraftStore {
  const project = { ...(store[projectKey] ?? {}) };
  delete project[relativePath];
  const next = { ...store };
  if (Object.keys(project).length === 0) {
    delete next[projectKey];
  } else {
    next[projectKey] = project;
  }
  return next;
}

/** 이 프로젝트에 남아 있는 복구 후보(저장본과 다른 드래프트)들 */
export function pendingDrafts(store: DraftStore, projectKey: string): Array<{ path: string; draft: FileDraft }> {
  const project = store[projectKey] ?? {};
  return Object.entries(project)
    .filter(([, draft]) => draft.content !== draft.savedContent)
    .map(([path, draft]) => ({ path, draft }))
    .sort((left, right) => (left.draft.updatedAt < right.draft.updatedAt ? 1 : -1));
}

export type RestoreDecision =
  /** 디스크와 드래프트가 같다 → 복구할 것이 없음 */
  | { kind: "none" }
  /** 디스크는 그대로인데 드래프트가 다르다 → 사용자에게 물어봅니다 */
  | { kind: "offer"; draft: FileDraft }
  /** 디스크가 드래프트 이후에 바뀌었다 → 드래프트는 버립니다 */
  | { kind: "stale"; draft: FileDraft };

/**
 * 열려는 파일에 대해 복구를 물어볼지 정합니다.
 * - 디스크 내용이 드래프트의 savedContent와 다르면, 그 사이에 디스크가 바뀐 것이므로 stale.
 * - 드래프트가 저장본과 같으면 복구할 것이 없으므로 none.
 */
export function decideRestore(draft: FileDraft | undefined, diskContent: string): RestoreDecision {
  if (!draft) {
    return { kind: "none" };
  }
  if (draft.savedContent !== diskContent) {
    return { kind: "stale", draft };
  }
  if (draft.content === draft.savedContent) {
    return { kind: "none" };
  }
  return { kind: "offer", draft };
}

/** "3분 전" 같은 짧은 표기 */
export function draftAgeLabel(updatedAt: string, now: number = Date.now()): string {
  const time = Date.parse(updatedAt);
  if (!Number.isFinite(time)) {
    return "언제인지 알 수 없음";
  }
  const seconds = Math.max(0, Math.round((now - time) / 1000));
  if (seconds < 60) {
    return "방금 전";
  }
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) {
    return `${minutes}분 전`;
  }
  const hours = Math.round(minutes / 60);
  if (hours < 24) {
    return `${hours}시간 전`;
  }
  const days = Math.round(hours / 24);
  return `${days}일 전`;
}

/* ── localStorage 접근 (브라우저/Electron 렌더러 공통) ─────────────────── */

function browserStorage(): Storage | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

export function loadDraftStore(): DraftStore {
  const storage = browserStorage();
  return storage ? readDraftStore(storage.getItem(DRAFT_STORAGE_KEY)) : {};
}

export function saveDraftStore(store: DraftStore): void {
  const storage = browserStorage();
  if (!storage) {
    return;
  }
  try {
    storage.setItem(DRAFT_STORAGE_KEY, serializeDraftStore(store));
  } catch {
    /* 용량이 부족해도 편집은 계속됩니다. */
  }
}

/** 편집 중인 내용을 임시 저장합니다. 너무 큰 파일은 건너뜁니다. */
export function persistDraft(
  projectKey: string,
  relativePath: string,
  content: string,
  savedContent: string,
  now: string = new Date().toISOString()
): DraftStore {
  const store = loadDraftStore();
  if (content.length > MAX_DRAFT_BYTES) {
    return store;
  }
  const next = withDraft(store, projectKey, relativePath, { content, savedContent, updatedAt: now });
  saveDraftStore(next);
  return next;
}

/** 저장이 끝났거나 복구를 거절한 파일의 드래프트를 지웁니다. */
export function clearDraft(projectKey: string, relativePath: string): DraftStore {
  const next = withoutDraft(loadDraftStore(), projectKey, relativePath);
  saveDraftStore(next);
  return next;
}
