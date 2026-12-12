/**
 * 사용자 단축키 데이터 모델.
 *
 * - Monaco 기본 키바인딩보다 먼저 실행되어야 하므로 App의 window 캡처 단계에서 매칭합니다.
 * - 실제 코드 삽입은 각 에디터(SkriptEditor / 튜토리얼 에디터)가 등록한 inserter가 맡습니다.
 * - 이 파일은 React/Monaco를 모르는 순수 모듈이라 `npm run verify:completion`에서 그대로 검사합니다.
 */

export type ShortcutKeyCombo = {
  /** Windows/Linux의 Ctrl, macOS의 Cmd를 모두 ctrl로 표기합니다. */
  ctrl: boolean;
  alt: boolean;
  shift: boolean;
  /** event.key를 정규화한 값 (소문자 글자, 숫자, ",", "f1" 등) */
  key: string;
};

/** 앱 안의 도구·패널을 여는 액션 */
export type ShortcutToolId =
  | "open-tools"
  | "toggle-inspector"
  | "toggle-sidebar"
  | "open-settings"
  | "open-tutorial"
  | "open-environment"
  | "open-addons"
  | "save-file"
  | "new-file"
  | "open-project";

export type ShortcutAction =
  /** 에디터 커서 자리에 코드를 넣습니다. `$0`은 삽입 후 커서가 놓일 자리입니다. */
  | { type: "insert"; code: string }
  /** 앱 기능을 실행합니다. */
  | { type: "tool"; tool: ShortcutToolId };

export type ShortcutBinding = {
  id: string;
  /** 설정 화면에 보여 줄 이름 */
  label: string;
  combo: ShortcutKeyCombo;
  action: ShortcutAction;
  enabled: boolean;
  /** 기본 프리셋에서 온 단축키면 프리셋 id, 사용자가 만든 것이면 null */
  presetId: string | null;
};

export const SHORTCUT_STORAGE_KEY = "skripttool.shortcuts.v1";

export const SHORTCUT_TOOL_LABELS: Record<ShortcutToolId, string> = {
  "open-tools": "도구 팔레트(시각 빌더) 열기",
  "toggle-inspector": "코드 흐름 인스펙터 열기/닫기",
  "toggle-sidebar": "파일 사이드바 열기/닫기",
  "open-settings": "설정 열기",
  "open-tutorial": "캠페인 튜토리얼 열기",
  "open-environment": "환경(MC/Skript/애드온) 메뉴 열기",
  "open-addons": "확장(애드온) 관리 열기",
  "save-file": "현재 파일 저장",
  "new-file": "새 파일 만들기",
  "open-project": "프로젝트 열기"
};

export const SHORTCUT_TOOL_ORDER: ShortcutToolId[] = [
  "open-tools",
  "open-tutorial",
  "open-settings",
  "open-environment",
  "open-addons",
  "toggle-inspector",
  "toggle-sidebar",
  "save-file",
  "new-file",
  "open-project"
];

function combo(ctrl: boolean, alt: boolean, shift: boolean, key: string): ShortcutKeyCombo {
  return { ctrl, alt, shift, key };
}

/** 처음 실행할 때 넣어 두는 기본 단축키 */
export const defaultShortcutBindings: ShortcutBinding[] = [
  {
    // v2.6: Ctrl+I 는 `player's inventory` 대신 도구 팔레트(시각 빌더)를 엽니다.
    id: "preset-tools",
    label: "도구 팔레트",
    combo: combo(true, false, false, "i"),
    action: { type: "tool", tool: "open-tools" },
    enabled: true,
    presetId: "preset-tools"
  },
  {
    id: "preset-loop-players",
    label: "모든 플레이어 반복",
    combo: combo(true, false, true, "l"),
    action: { type: "insert", code: "loop all players:\n  $0" },
    enabled: true,
    presetId: "preset-loop-players"
  },
  {
    id: "preset-send",
    label: "메시지 보내기",
    combo: combo(true, false, true, "s"),
    action: { type: "insert", code: 'send "$0" to player' },
    enabled: true,
    presetId: "preset-send"
  },
  {
    id: "preset-flow-inspector",
    label: "코드 흐름 인스펙터",
    combo: combo(true, false, true, "f"),
    action: { type: "tool", tool: "toggle-inspector" },
    enabled: true,
    presetId: "preset-flow-inspector"
  },
  {
    id: "preset-tutorial",
    label: "캠페인 튜토리얼",
    combo: combo(true, false, true, "t"),
    action: { type: "tool", tool: "open-tutorial" },
    enabled: true,
    presetId: "preset-tutorial"
  },
  {
    id: "preset-settings",
    label: "설정",
    combo: combo(true, false, false, ","),
    action: { type: "tool", tool: "open-settings" },
    enabled: true,
    presetId: "preset-settings"
  },
  {
    id: "preset-environment",
    label: "환경 메뉴",
    combo: combo(true, false, true, "e"),
    action: { type: "tool", tool: "open-environment" },
    enabled: true,
    presetId: "preset-environment"
  }
];

/** 앱에 원래 있던 단축키. 사용자가 같은 키를 쓰면 사용자 단축키가 먼저 실행됩니다. */
export const reservedShortcutNotes: Array<{ keys: string; description: string }> = [
  { keys: "Ctrl+S", description: "현재 파일 저장" },
  { keys: "Ctrl+Alt+S", description: "다른 이름으로 저장" },
  { keys: "Ctrl+O", description: "프로젝트 열기" },
  { keys: "Ctrl+N", description: "새 파일" },
  { keys: "Ctrl+B", description: "파일 사이드바" },
  { keys: "Ctrl+E", description: "확장(애드온) 관리" },
  { keys: "Ctrl+Shift+I", description: "코드 흐름 인스펙터(기본 내장)" }
];

const MODIFIER_KEYS = new Set(["control", "ctrl", "meta", "cmd", "command", "shift", "alt", "option", "altgraph"]);

/** event.key를 단축키 표기로 정규화합니다. */
export function normalizeEventKey(key: string): string {
  const lower = key.toLowerCase();
  if (lower === " " || lower === "spacebar") {
    return "space";
  }
  if (lower === "esc") {
    return "escape";
  }
  if (lower === "arrowup") {
    return "up";
  }
  if (lower === "arrowdown") {
    return "down";
  }
  if (lower === "arrowleft") {
    return "left";
  }
  if (lower === "arrowright") {
    return "right";
  }
  if (lower === "return") {
    return "enter";
  }
  return lower;
}

export type KeyboardLike = {
  key: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  shiftKey?: boolean;
  altKey?: boolean;
};

/** 수정 키만 눌린 상태면 null (녹화 중 대기). */
export function comboFromEvent(event: KeyboardLike): ShortcutKeyCombo | null {
  const key = normalizeEventKey(event.key);
  if (!key || MODIFIER_KEYS.has(key)) {
    return null;
  }
  return {
    ctrl: Boolean(event.ctrlKey || event.metaKey),
    alt: Boolean(event.altKey),
    shift: Boolean(event.shiftKey),
    key
  };
}

export function comboEquals(left: ShortcutKeyCombo, right: ShortcutKeyCombo): boolean {
  return left.key === right.key && left.ctrl === right.ctrl && left.alt === right.alt && left.shift === right.shift;
}

/** 이 이벤트가 단축키와 맞는가. macOS에서는 Cmd도 ctrl로 취급합니다. */
export function comboMatchesEvent(binding: ShortcutKeyCombo, event: KeyboardLike): boolean {
  const pressed = comboFromEvent(event);
  if (!pressed) {
    return false;
  }
  return comboEquals(binding, pressed);
}

const KEY_LABELS: Record<string, string> = {
  space: "Space",
  enter: "Enter",
  tab: "Tab",
  escape: "Esc",
  backspace: "Backspace",
  delete: "Delete",
  up: "↑",
  down: "↓",
  left: "←",
  right: "→"
};

export function keyLabel(key: string): string {
  if (KEY_LABELS[key]) {
    return KEY_LABELS[key];
  }
  if (/^f\d{1,2}$/.test(key)) {
    return key.toUpperCase();
  }
  return key.length === 1 ? key.toUpperCase() : key;
}

/** "Ctrl+Shift+L" 형태의 표시용 문자열 */
export function formatCombo(comboValue: ShortcutKeyCombo): string {
  const parts: string[] = [];
  if (comboValue.ctrl) {
    parts.push("Ctrl");
  }
  if (comboValue.alt) {
    parts.push("Alt");
  }
  if (comboValue.shift) {
    parts.push("Shift");
  }
  parts.push(keyLabel(comboValue.key));
  return parts.join("+");
}

const KEY_PARTS: Record<string, string> = {
  ctrl: "ctrl",
  control: "ctrl",
  cmd: "ctrl",
  command: "ctrl",
  meta: "ctrl",
  shift: "shift",
  alt: "alt",
  option: "alt"
};

/** 사용자가 직접 입력한 "Ctrl+Shift+L" 문자열을 콤보로 바꿉니다. */
export function parseCombo(text: string): ShortcutKeyCombo | null {
  const tokens = text
    .split("+")
    .map((token) => token.trim().toLowerCase())
    .filter(Boolean);
  if (tokens.length === 0) {
    return null;
  }
  let ctrl = false;
  let alt = false;
  let shift = false;
  let key = "";
  for (const token of tokens) {
    const mapped = KEY_PARTS[token];
    if (mapped === "ctrl") {
      ctrl = true;
    } else if (mapped === "shift") {
      shift = true;
    } else if (mapped === "alt") {
      alt = true;
    } else {
      key = normalizeEventKey(token);
    }
  }
  if (!key) {
    return null;
  }
  return { ctrl, alt, shift, key };
}

export function describeAction(action: ShortcutAction): string {
  if (action.type === "insert") {
    const singleLine = action.code.replace(/\s+/g, " ").trim();
    return singleLine.length > 42 ? `코드 삽입 · ${singleLine.slice(0, 42)}…` : `코드 삽입 · ${singleLine}`;
  }
  return SHORTCUT_TOOL_LABELS[action.tool] ?? action.tool;
}

/** 같은 키 조합을 쓰는 단축키끼리 표시하기 위한 키 */
export function comboKey(comboValue: ShortcutKeyCombo): string {
  return `${comboValue.ctrl ? 1 : 0}${comboValue.alt ? 1 : 0}${comboValue.shift ? 1 : 0}:${comboValue.key}`;
}

function isShortcutToolId(value: unknown): value is ShortcutToolId {
  return typeof value === "string" && value in SHORTCUT_TOOL_LABELS;
}

function sanitizeAction(value: unknown): ShortcutAction | null {
  if (!value || typeof value !== "object") {
    return null;
  }
  const action = value as { type?: unknown; code?: unknown; tool?: unknown };
  if (action.type === "insert" && typeof action.code === "string") {
    const code = action.code.replace(/\r\n?/g, "\n");
    return code.trim() ? { type: "insert", code: code.slice(0, 4000) } : null;
  }
  if (action.type === "tool" && isShortcutToolId(action.tool)) {
    return { type: "tool", tool: action.tool };
  }
  return null;
}

function sanitizeCombo(value: unknown): ShortcutKeyCombo | null {
  if (!value || typeof value !== "object") {
    return null;
  }
  const candidate = value as Partial<ShortcutKeyCombo>;
  if (typeof candidate.key !== "string" || !candidate.key.trim()) {
    return null;
  }
  return {
    ctrl: candidate.ctrl === true,
    alt: candidate.alt === true,
    shift: candidate.shift === true,
    key: normalizeEventKey(candidate.key).slice(0, 20)
  };
}

/**
 * 예전 기본값(`Ctrl+I` → `player's inventory` 삽입)을 쓰던 저장값을 도구 팔레트로 옮깁니다.
 * 사용자가 직접 만든 삽입 단축키는 건드리지 않도록, 기본 프리셋(preset-inventory)에서 온 것만 바꿉니다.
 */
export function migrateLegacyShortcuts(bindings: ShortcutBinding[]): ShortcutBinding[] {
  return bindings.map((binding) => {
    if (binding.presetId !== "preset-inventory") {
      return binding;
    }
    return {
      ...binding,
      label: "도구 팔레트",
      action: { type: "tool", tool: "open-tools" },
      presetId: "preset-tools"
    };
  });
}

/**
 * localStorage에서 읽은 값을 검증합니다.
 * 단축키가 하나도 남지 않으면 null을 돌려 기본 프리셋을 쓰게 합니다.
 */
export function sanitizeShortcutBindings(value: unknown): ShortcutBinding[] | null {
  if (!Array.isArray(value)) {
    return null;
  }
  const seenIds = new Set<string>();
  const bindings: ShortcutBinding[] = [];
  value.forEach((item, index) => {
    if (!item || typeof item !== "object") {
      return;
    }
    const candidate = item as Partial<ShortcutBinding>;
    const parsedCombo = sanitizeCombo(candidate.combo);
    const parsedAction = sanitizeAction(candidate.action);
    if (!parsedCombo || !parsedAction) {
      return;
    }
    const presetId = typeof candidate.presetId === "string" ? candidate.presetId : null;
    let id = typeof candidate.id === "string" && candidate.id.trim() ? candidate.id.trim() : `binding-${index}`;
    while (seenIds.has(id)) {
      id = `${id}-${index}`;
    }
    seenIds.add(id);
    const label = typeof candidate.label === "string" && candidate.label.trim() ? candidate.label.trim().slice(0, 60) : "";
    bindings.push({
      id,
      label: label || describeAction(parsedAction),
      combo: parsedCombo,
      action: parsedAction,
      enabled: candidate.enabled !== false,
      presetId
    });
  });
  return bindings.length > 0 ? migrateLegacyShortcuts(bindings) : null;
}

export function cloneDefaultShortcuts(): ShortcutBinding[] {
  return defaultShortcutBindings.map((binding) => ({
    ...binding,
    combo: { ...binding.combo },
    action: { ...binding.action }
  }));
}

/** 기본 프리셋만 남기고 사용자 단축키를 지웁니다. */
export function resetShortcuts(): ShortcutBinding[] {
  return cloneDefaultShortcuts();
}

export function upsertShortcut(bindings: ShortcutBinding[], binding: ShortcutBinding): ShortcutBinding[] {
  const index = bindings.findIndex((item) => item.id === binding.id);
  if (index === -1) {
    return [...bindings, binding];
  }
  const next = [...bindings];
  next[index] = binding;
  return next;
}

export function removeShortcut(bindings: ShortcutBinding[], id: string): ShortcutBinding[] {
  return bindings.filter((binding) => binding.id !== id);
}

export function createShortcutId(): string {
  return `user-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

/**
 * 삽입할 코드를 현재 줄 들여쓰기에 맞춰 준비합니다.
 * - 첫 줄은 그대로, 이후 줄은 현재 줄 들여쓰기를 붙입니다.
 * - `$0`은 커서 위치이며 결과 문자열에서는 빠집니다.
 */
export function prepareInsertion(code: string, indent: string): { text: string; cursorOffset: number } {
  const normalized = code.replace(/\r\n?/g, "\n");
  const lines = normalized.split("\n");
  const indented = lines.map((line, index) => (index === 0 || !line.trim() ? line : `${indent}${line}`)).join("\n");
  const markerIndex = indented.indexOf("$0");
  if (markerIndex === -1) {
    return { text: indented, cursorOffset: indented.length };
  }
  const text = indented.slice(0, markerIndex) + indented.slice(markerIndex + 2);
  return { text, cursorOffset: markerIndex };
}

/** 현재 줄의 앞쪽 공백(탭/스페이스)을 그대로 가져옵니다. */
export function detectIndent(lineText: string): string {
  const match = /^[ \t]*/.exec(lineText);
  return match ? match[0] : "";
}

/** 여러 에디터(메인/튜토리얼) 중 마지막에 등록된 곳에 코드를 넣습니다. */
export type SnippetInserter = (code: string) => boolean;

const inserters: SnippetInserter[] = [];

export function registerSnippetInserter(inserter: SnippetInserter): () => void {
  inserters.push(inserter);
  return () => {
    const index = inserters.lastIndexOf(inserter);
    if (index !== -1) {
      inserters.splice(index, 1);
    }
  };
}

export function insertSnippet(code: string): boolean {
  const inserter = inserters[inserters.length - 1];
  if (!inserter) {
    return false;
  }
  return inserter(code);
}

export function hasSnippetInserter(): boolean {
  return inserters.length > 0;
}
