import type { WorkspaceLayout, WorkspaceState } from "./types";

/**
 * 워크스페이스 레이아웃(일반 스크립트 폴더 / 서버 plugins 폴더 / 서버 폴더) 안내 문구.
 * 화면 여러 곳(사이드바·상태줄·새 프로젝트 대화상자·애드온 패널)이 같은 말을 쓰도록 모았습니다.
 */

export const PLUGINS_FOLDER_HINT = "스크립트 폴더 · 마크 서버 폴더(구동기) · plugins 폴더 모두 선택 가능";

/** 서버 폴더를 열면 무엇이 자동으로 되는지 (런처·새 프로젝트·도움말 공통) */
export const SERVER_AUTO_HINT =
  "서버 폴더를 열면 plugins/Skript/scripts 를 잡고 RCON·애드온을 자동으로 맞춥니다.";

export function defaultScriptsLayout(scriptsRoot: string): WorkspaceLayout {
  return {
    kind: "scripts",
    openedPath: scriptsRoot,
    scriptsRoot,
    pluginsRoot: null,
    serverDir: null,
    note: "스크립트 폴더 · 이 폴더의 .sk 파일을 엽니다."
  };
}

/** 사이드바 배지에 쓰는 짧은 이름 */
export function layoutBadge(layout?: WorkspaceLayout | null): string | null {
  if (!layout || layout.kind === "scripts") {
    return null;
  }
  return layout.kind === "plugins" ? "plugins · Skript/scripts" : "서버 · 자동 연결";
}

/** 상태줄·토스트에 쓰는 한 줄 설명 */
export function layoutSummary(layout?: WorkspaceLayout | null): string {
  if (!layout) {
    return "로컬 폴더";
  }
  if (layout.kind === "plugins") {
    return `서버 plugins 폴더 · 스크립트 ${relativeScriptsFolder(layout)}`;
  }
  if (layout.kind === "server") {
    return `마인크래프트 서버 폴더 · 스크립트 ${relativeScriptsFolder(layout)}`;
  }
  return "스크립트 폴더";
}

/** plugins 폴더 기준 스크립트 위치 (표시용) */
export function relativeScriptsFolder(layout: WorkspaceLayout): string {
  const base = layout.pluginsRoot ?? layout.scriptsRoot;
  const relative = layout.scriptsRoot.startsWith(base)
    ? layout.scriptsRoot.slice(base.length).replace(/^[\\/]+/, "")
    : "";
  return relative ? relative.replace(/\\/g, "/") : ".";
}

/** 이 워크스페이스에서 서버 plugins 폴더를 쓸 수 있는지 */
export function hasPluginsFolder(layout?: WorkspaceLayout | null): boolean {
  return Boolean(layout && layout.kind !== "scripts" && layout.pluginsRoot);
}

/** 최근 프로젝트/폴더 선택에서 서버 폴더·plugins 폴더처럼 보이는 경로인지 (문구 안내용) */
export function looksLikePluginsFolder(path: string | null | undefined): boolean {
  if (typeof path !== "string") {
    return false;
  }
  const normalized = path.replace(/\\/g, "/").replace(/\/+$/, "").toLowerCase();
  return /(^|\/)plugins$/.test(normalized) || /(^|\/)plugins\/skript(\/scripts)?$/.test(normalized);
}

/** 서버 properties 안내에 덧붙일 문구 (plugins 폴더를 열었는지에 따라) */
export function workspaceServerHint(workspace: WorkspaceState | null): string {
  if (!workspace?.layout || workspace.layout.kind === "scripts") {
    return "서버 plugins 폴더를 열면 server.properties 의 RCON 설정을 자동으로 확인합니다.";
  }
  return workspace.layout.serverDir
    ? `server.properties: ${workspace.layout.serverDir}`
    : "server.properties 를 찾지 못했습니다. plugins 폴더의 상위 폴더에 있어야 합니다.";
}
