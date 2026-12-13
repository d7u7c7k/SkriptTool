/**
 * 앱 상단 메뉴바(파일 · 편집 · 보기 · 도움말)의 한 벌짜리 정의.
 *
 * 예전에는 Electron 의 네이티브 메뉴(`Menu.setApplicationMenu`)가 이 메뉴를 그렸는데,
 * Windows 에서는 그 메뉴 띠와 창 타이틀바가 OS 테마(흰색)로 고정되어 앱 테마와 어긋났습니다.
 * 이제는 앱 안에서 직접 그린 커스텀 타이틀바가 이 정의로 메뉴를 그리고,
 * 네이티브 메뉴는 macOS 의 시스템 메뉴바에만 남깁니다.
 *
 * 여기에는 화면(DOM)과 무관한 순수 데이터·계산만 둡니다. (검증 스크립트가 그대로 import 합니다)
 */

/** 렌더러(App.tsx)가 직접 처리하는 앱 동작 */
export type AppMenuActionId =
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

/** main 프로세스가 webContents 로 실행하는 동작 (예전 네이티브 메뉴의 role) */
export type NativeMenuCommandId =
  | "edit-undo"
  | "edit-redo"
  | "edit-cut"
  | "edit-copy"
  | "edit-paste"
  | "edit-select-all"
  | "toggle-devtools"
  | "quit";

export type MenuCommandId = AppMenuActionId | NativeMenuCommandId;

export type MenuItemModel = {
  kind: "item";
  id: MenuCommandId;
  label: string;
  /** Windows/Linux 표기. "CmdOrCtrl" 는 macOS 에서 Command 로 바뀝니다. */
  accelerator?: string;
  /** macOS 에서만 다른 단축키를 쓰는 경우 (예: 다시 실행) */
  macAccelerator?: string;
  /** Electron 앱에서만 뜻이 있는 항목 (브라우저 미리보기에서는 숨깁니다) */
  electronOnly?: boolean;
};

export type MenuSeparatorModel = { kind: "separator" };

export type MenuEntryModel = MenuItemModel | MenuSeparatorModel;

export type MenuSectionModel = {
  id: string;
  label: string;
  entries: MenuEntryModel[];
};

export const menuSections: MenuSectionModel[] = [
  {
    id: "file",
    label: "파일",
    entries: [
      { kind: "item", id: "new-project", label: "새 프로젝트 만들기", accelerator: "CmdOrCtrl+Shift+N" },
      { kind: "item", id: "open-project", label: "프로젝트 열기…", accelerator: "CmdOrCtrl+O" },
      { kind: "separator" },
      { kind: "item", id: "open-room", label: "방 열기 (내 폴더 공유)…", electronOnly: true },
      { kind: "item", id: "join-room", label: "방 입장 (방 코드로 접속)…", electronOnly: true },
      { kind: "separator" },
      { kind: "item", id: "new-file", label: "새 파일", accelerator: "CmdOrCtrl+N" },
      { kind: "item", id: "save", label: "저장", accelerator: "CmdOrCtrl+S" },
      { kind: "item", id: "save-as", label: "다른 이름으로 저장…", accelerator: "CmdOrCtrl+Alt+S" },
      { kind: "separator" },
      { kind: "item", id: "quit", label: "종료", electronOnly: true }
    ]
  },
  {
    id: "edit",
    label: "편집",
    entries: [
      { kind: "item", id: "edit-undo", label: "실행 취소", accelerator: "CmdOrCtrl+Z" },
      { kind: "item", id: "edit-redo", label: "다시 실행", accelerator: "CmdOrCtrl+Y", macAccelerator: "CmdOrCtrl+Shift+Z" },
      { kind: "separator" },
      { kind: "item", id: "edit-cut", label: "잘라내기", accelerator: "CmdOrCtrl+X" },
      { kind: "item", id: "edit-copy", label: "복사", accelerator: "CmdOrCtrl+C" },
      { kind: "item", id: "edit-paste", label: "붙여넣기", accelerator: "CmdOrCtrl+V" },
      { kind: "item", id: "edit-select-all", label: "모두 선택", accelerator: "CmdOrCtrl+A" }
    ]
  },
  {
    id: "view",
    label: "보기",
    entries: [
      { kind: "item", id: "toggle-sidebar", label: "사이드바 토글", accelerator: "CmdOrCtrl+B" },
      { kind: "item", id: "toggle-inspector", label: "코드 흐름 토글", accelerator: "CmdOrCtrl+Shift+I" },
      { kind: "separator" },
      { kind: "item", id: "open-tutorial", label: "캠페인 튜토리얼", accelerator: "CmdOrCtrl+Shift+T" },
      { kind: "item", id: "open-settings", label: "설정…", accelerator: "CmdOrCtrl+," },
      { kind: "separator" },
      { kind: "item", id: "toggle-devtools", label: "개발자 도구", accelerator: "F12", electronOnly: true }
    ]
  },
  {
    id: "help",
    label: "도움말",
    entries: [{ kind: "item", id: "check-updates", label: "업데이트 확인…" }]
  }
];

/**
 * 네이티브 메뉴를 걷어낸 뒤(Windows/Linux) 렌더러가 직접 받아야 하는 단축키.
 * 나머지(Ctrl+S·Ctrl+O·Ctrl+N·Ctrl+B·Ctrl+Shift+I …)는 App.tsx 의 기존 키 처리와
 * Chromium 기본 편집 키가 이미 맡고 있어서, 여기서 또 처리하면 두 번 실행됩니다.
 */
export const rendererAcceleratorIds: MenuCommandId[] = ["new-project", "open-tutorial", "open-settings"];

const SECTION_LABEL_ORDER = menuSections.map((section) => section.label);

/** 메뉴 막대에 보이는 순서 그대로의 섹션 이름 (파일 · 편집 · 보기 · 도움말) */
export function menuBarLabels(): string[] {
  return [...SECTION_LABEL_ORDER];
}

export function allMenuItems(sections: MenuSectionModel[] = menuSections): MenuItemModel[] {
  return sections.flatMap((section) => section.entries.filter((entry): entry is MenuItemModel => entry.kind === "item"));
}

export function findMenuItem(id: MenuCommandId, sections: MenuSectionModel[] = menuSections): MenuItemModel | undefined {
  return allMenuItems(sections).find((item) => item.id === id);
}

/** 항목에 붙은 단축키 문자열 (macOS 는 macAccelerator 우선) */
export function acceleratorOf(item: MenuItemModel, platform: string): string | null {
  if (platform === "darwin" && item.macAccelerator) {
    return item.macAccelerator;
  }
  return item.accelerator ?? null;
}

export type ParsedAccelerator = {
  key: string;
  ctrl: boolean;
  meta: boolean;
  alt: boolean;
  shift: boolean;
};

/** "CmdOrCtrl+Alt+S" 같은 문자열을 키 조합으로 나눕니다. Mac 은 CmdOrCtrl 이 Command. */
export function parseAccelerator(accelerator: string, platform = "win32"): ParsedAccelerator {
  const parts = accelerator.split("+").map((part) => part.trim());
  const parsed: ParsedAccelerator = { key: "", ctrl: false, meta: false, alt: false, shift: false };
  for (const part of parts) {
    const lower = part.toLowerCase();
    if (lower === "cmdorctrl" || lower === "commandorcontrol") {
      if (platform === "darwin") {
        parsed.meta = true;
      } else {
        parsed.ctrl = true;
      }
    } else if (lower === "ctrl" || lower === "control") {
      parsed.ctrl = true;
    } else if (lower === "cmd" || lower === "command" || lower === "super") {
      parsed.meta = true;
    } else if (lower === "alt" || lower === "option") {
      parsed.alt = true;
    } else if (lower === "shift") {
      parsed.shift = true;
    } else if (part) {
      parsed.key = part;
    }
  }
  return parsed;
}

/** 메뉴에 그대로 보여 줄 단축키 표기. (Windows "Ctrl+Shift+N" / macOS "⇧⌘N") */
export function acceleratorLabel(accelerator: string | null | undefined, platform = "win32"): string | null {
  if (!accelerator) {
    return null;
  }
  const parsed = parseAccelerator(accelerator, platform);
  const key = parsed.key.length === 1 ? parsed.key.toUpperCase() : parsed.key;
  if (platform === "darwin") {
    // macOS 관례 순서: Control ⌃ · Option ⌥ · Shift ⇧ · Command ⌘
    const symbols =
      (parsed.ctrl ? "⌃" : "") + (parsed.alt ? "⌥" : "") + (parsed.shift ? "⇧" : "") + (parsed.meta ? "⌘" : "");
    return `${symbols}${key}`;
  }
  const parts: string[] = [];
  if (parsed.ctrl || parsed.meta) {
    parts.push("Ctrl");
  }
  if (parsed.alt) {
    parts.push("Alt");
  }
  if (parsed.shift) {
    parts.push("Shift");
  }
  parts.push(key);
  return parts.join("+");
}

export type KeyLike = {
  key: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
  shiftKey?: boolean;
};

/** 키 입력이 이 단축키와 맞는지. 필수 수정자는 눌려 있어야 하고, 나머지는 눌리면 안 됩니다. */
export function acceleratorMatches(accelerator: string, event: KeyLike, platform = "win32"): boolean {
  const parsed = parseAccelerator(accelerator, platform);
  if (!parsed.key) {
    return false;
  }
  const eventKey = (event.key ?? "").toLowerCase();
  const wantKey = parsed.key.toLowerCase();
  if (eventKey !== wantKey) {
    return false;
  }
  const ctrl = Boolean(event.ctrlKey);
  const meta = Boolean(event.metaKey);
  const alt = Boolean(event.altKey);
  const shift = Boolean(event.shiftKey);
  // macOS 에서 CmdOrCtrl 은 Command, Windows/Linux 에서는 Ctrl.
  const modOk = platform === "darwin" ? meta && !ctrl : ctrl && !meta;
  if (modOk !== (parsed.ctrl || parsed.meta)) {
    return false;
  }
  if (alt !== parsed.alt || shift !== parsed.shift) {
    return false;
  }
  return true;
}

/**
 * 이 키 입력이 어떤 메뉴 명령인지 찾습니다.
 * ids 를 주면 그 명령들만 봅니다(렌더러가 직접 받을 단축키 목록).
 */
export function matchMenuAccelerator(
  event: KeyLike,
  platform = "win32",
  ids: MenuCommandId[] = rendererAcceleratorIds
): MenuCommandId | null {
  for (const item of allMenuItems()) {
    if (!ids.includes(item.id)) {
      continue;
    }
    const accelerator = acceleratorOf(item, platform);
    if (accelerator && acceleratorMatches(accelerator, event, platform)) {
      return item.id;
    }
  }
  return null;
}

export type MenuFilter = {
  /** Electron 앱인지 (false 면 quit·개발자 도구처럼 앱에서만 되는 항목을 숨깁니다) */
  isElectron: boolean;
};

/**
 * 그릴 메뉴만 남깁니다. 숨긴 항목 때문에 구분선이 맨 앞·맨 뒤에 홀로 남거나
 * 두 줄이 겹치지 않게 정리합니다.
 */
export function filterMenuSections(sections: MenuSectionModel[], filter: MenuFilter): MenuSectionModel[] {
  const cleaned: MenuSectionModel[] = [];
  for (const section of sections) {
    const entries: MenuEntryModel[] = [];
    for (const entry of section.entries) {
      if (entry.kind === "item" && entry.electronOnly && !filter.isElectron) {
        continue;
      }
      if (entry.kind === "separator" && (entries.length === 0 || entries[entries.length - 1].kind === "separator")) {
        continue;
      }
      entries.push(entry);
    }
    while (entries.length > 0 && entries[entries.length - 1].kind === "separator") {
      entries.pop();
    }
    if (entries.length > 0) {
      cleaned.push({ ...section, entries });
    }
  }
  return cleaned;
}
