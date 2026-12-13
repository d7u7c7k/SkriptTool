import type { Monaco } from "@monaco-editor/react";
import type { editor } from "monaco-editor";
import { defaultTheme } from "./presets";
import type { ThemeDefinition } from "./types";

export const MONACO_THEME_ID = "skript-editor-theme";

/** 색이 바뀔 때마다 새 테마 id를 써서 Monaco가 즉시 다시 칠하도록 합니다. */
export function monacoThemeId(theme: ThemeDefinition): string {
  const key = Object.values(theme.colors).join("|");
  let hash = 0;
  for (let index = 0; index < key.length; index += 1) {
    hash = (hash * 31 + key.charCodeAt(index)) | 0;
  }
  return `${MONACO_THEME_ID}-${Math.abs(hash).toString(36)}`;
}

function normalizeHex(hex: string): string {
  const value = hex.trim().replace("#", "");
  if (/^[0-9a-fA-F]{3}$/.test(value)) {
    return `#${value
      .split("")
      .map((char) => char + char)
      .join("")}`.toLowerCase();
  }
  if (/^[0-9a-fA-F]{6}$/.test(value)) {
    return `#${value.toLowerCase()}`;
  }
  return "#000000";
}

/** CSS·일반 스타일용 rgba 문자열 */
export function hexToRgba(hex: string, alpha: number): string {
  const normalized = normalizeHex(hex);
  const r = Number.parseInt(normalized.slice(1, 3), 16);
  const g = Number.parseInt(normalized.slice(3, 5), 16);
  const b = Number.parseInt(normalized.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function alphaByte(alpha: number): string {
  const clamped = Math.min(1, Math.max(0, Number.isFinite(alpha) ? alpha : 1));
  return Math.round(clamped * 255)
    .toString(16)
    .padStart(2, "0");
}

/**
 * 투명도를 붙인 hex 색 `#rrggbbaa`.
 *
 * Monaco 테마의 colors 는 **hex 표기만** 읽습니다(vscode `Color.fromHex` → `parseHex`).
 * `rgba(...)` 같은 CSS 문자열을 넣으면 파싱에 실패해 **빨강(#FF0000)** 으로 칠해집니다.
 * (v2.6 에서 선택 영역을 rgba 로 지정했더니 드래그 색이 계속 빨강으로 보이던 원인)
 * 그래서 Monaco 에 넘기는 색은 모두 이 함수로 hex8 을 만듭니다.
 */
export function hex8(hex: string, alpha = 1): string {
  return `${normalizeHex(hex)}${alphaByte(alpha)}`;
}

/**
 * Monaco 테마 색으로 안전한 값으로 바꿉니다.
 * hex(#rgb/#rgba/#rrggbb/#rrggbbaa)는 그대로, rgba()/rgb()는 hex8 로 변환합니다.
 * 그 밖의 값은 투명으로 두어 "빨강으로 튀는" 일이 없게 합니다.
 */
export function monacoColor(value: string): string {
  const text = String(value ?? "").trim();
  if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(text)) {
    if (text.length === 4 || text.length === 5) {
      const expanded = `#${text
        .slice(1)
        .split("")
        .map((char) => char + char)
        .join("")}`;
      return expanded.toLowerCase();
    }
    return text.toLowerCase();
  }
  const rgba = /^rgba?\(([^)]+)\)$/i.exec(text);
  if (rgba) {
    const parts = rgba[1].split(/[,/\s]+/).filter(Boolean);
    const channels = parts.slice(0, 3).map((part) => Number.parseFloat(part));
    if (channels.length === 3 && channels.every((channel) => Number.isFinite(channel))) {
      const [r, g, b] = channels.map((channel) => Math.min(255, Math.max(0, Math.round(channel))));
      const alpha = parts.length > 3 ? Number.parseFloat(parts[3]) : 1;
      return `#${[r, g, b].map((channel) => channel.toString(16).padStart(2, "0")).join("")}${alphaByte(alpha)}`;
    }
  }
  return "#00000000";
}

/** 배경 위에 올릴 텍스트 색(밝기 기준) */
export function contrastText(hex: string): string {
  const normalized = normalizeHex(hex);
  const r = Number.parseInt(normalized.slice(1, 3), 16) / 255;
  const g = Number.parseInt(normalized.slice(3, 5), 16) / 255;
  const b = Number.parseInt(normalized.slice(5, 7), 16) / 255;
  const linear = [r, g, b].map((channel) => (channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4));
  const luminance = 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
  return luminance > 0.55 ? "#0b1017" : "#ffffff";
}

export function mix(hex: string, target: string, ratio: number): string {
  const a = normalizeHex(hex);
  const b = normalizeHex(target);
  const channels = [1, 3, 5].map((start) => {
    const from = Number.parseInt(a.slice(start, start + 2), 16);
    const to = Number.parseInt(b.slice(start, start + 2), 16);
    return Math.round(from + (to - from) * ratio)
      .toString(16)
      .padStart(2, "0");
  });
  return `#${channels.join("")}`;
}

const HEX_PATTERN = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

export function sanitizeTheme(theme: ThemeDefinition): ThemeDefinition {
  const fallback = defaultTheme.colors;
  const safe = (value: string | undefined, key: keyof typeof fallback) =>
    typeof value === "string" && HEX_PATTERN.test(value.trim()) ? normalizeHex(value) : fallback[key];

  const accent = safe(theme.colors.accent, "accent");
  // 예전에 저장한 커스텀 테마에는 selection 이 없습니다. 그때는 강조색에서 자연스럽게 만듭니다.
  const selection =
    typeof theme.colors.selection === "string" && HEX_PATTERN.test(theme.colors.selection.trim())
      ? normalizeHex(theme.colors.selection)
      : mix(accent, fallback.selection, 0.45);

  return {
    ...theme,
    name: typeof theme.name === "string" && theme.name.trim() ? theme.name : "내 테마",
    appearance: theme.appearance === "light" ? "light" : "dark",
    colors: {
      background: safe(theme.colors.background, "background"),
      surface: safe(theme.colors.surface, "surface"),
      editorBackground: safe(theme.colors.editorBackground, "editorBackground"),
      border: safe(theme.colors.border, "border"),
      text: safe(theme.colors.text, "text"),
      muted: safe(theme.colors.muted, "muted"),
      accent,
      selection
    },
    editor: {
      fontFamily:
        typeof theme.editor.fontFamily === "string" && theme.editor.fontFamily.trim()
          ? theme.editor.fontFamily.trim()
          : defaultTheme.editor.fontFamily,
      fontSize: Math.min(
        24,
        Math.max(11, Math.round(Number(theme.editor.fontSize)) || defaultTheme.editor.fontSize)
      ),
      lineHeight: Math.min(
        44,
        Math.max(16, Math.round(Number(theme.editor.lineHeight)) || defaultTheme.editor.lineHeight)
      )
    }
  };
}

/**
 * 선택 영역(마우스 드래그) 색 세트.
 *
 * 테마마다 `colors.selection`(hex) 하나를 정해 두고, 투명도만 상황별로 다르게 씁니다.
 *  - 드래그로 선택한 영역 / 포커스가 다른 곳에 있을 때 / 같은 단어 강조 / 찾기 결과
 * 모두 hex8 로 돌려주므로 Monaco 테마에 그대로 넣어도 색이 깨지지 않습니다.
 * (일반 텍스트 `::selection` 도 이 값을 CSS 변수로 받아 같은 색을 씁니다)
 */
export function selectionPalette(theme: ThemeDefinition) {
  const isLight = theme.appearance === "light";
  const base = theme.colors.selection;
  return {
    /** 사용자가 고른 선택 영역 기본색 */
    base,
    /** 드래그로 선택한 영역 */
    background: hex8(base, isLight ? 0.42 : 0.34),
    /** 에디터 포커스가 다른 곳에 있을 때의 선택 */
    inactive: hex8(base, isLight ? 0.24 : 0.18),
    /** 같은 단어의 나머지 위치 */
    highlight: hex8(mix(base, theme.colors.accent, 0.3), isLight ? 0.26 : 0.22),
    /** 읽기 참조 강조 */
    word: hex8(mix(theme.colors.text, theme.colors.editorBackground, 0.4), 0.16),
    /** 쓰기 참조 강조 */
    wordStrong: hex8(mix(base, theme.colors.text, 0.25), 0.26),
    /** 찾기 결과 */
    find: hex8(mix(theme.colors.accent, theme.colors.text, 0.3), 0.3),
    /** 선택 영역 테두리 */
    border: hex8(theme.colors.accent, 0.35)
  };
}

export function buildMonacoTheme(theme: ThemeDefinition): editor.IStandaloneThemeData {
  const isLight = theme.appearance === "light";
  const { colors } = theme;
  const selection = selectionPalette(theme);
  const lineHighlight = mix(colors.editorBackground, colors.text, isLight ? 0.04 : 0.06);
  const guide = mix(colors.editorBackground, colors.border, 0.85);
  const stringColor = isLight ? "#0f766e" : "#9ad8a8";
  const numberColor = isLight ? "#b45309" : "#f3c07b";
  const typeColor = isLight ? "#7c3aed" : "#c4a7ff";
  const localVar = isLight ? "#0e7490" : "#8fd7f0";
  const globalVar = isLight ? "#b45309" : "#f0b37e";
  const colorCode = isLight ? "#be123c" : "#ff9db1";

  return {
    base: isLight ? "vs" : "vs-dark",
    inherit: true,
    rules: [
      { token: "", foreground: colors.text.replace("#", ""), background: colors.editorBackground.replace("#", "") },
      { token: "comment", foreground: colors.muted.replace("#", ""), fontStyle: "italic" },
      { token: "string", foreground: stringColor.replace("#", "") },
      { token: "string.quoted", foreground: stringColor.replace("#", "") },
      { token: "string.escape", foreground: colorCode.replace("#", "") },
      { token: "string.invalid", foreground: "f87171" },
      { token: "number", foreground: numberColor.replace("#", "") },
      { token: "keyword", foreground: colors.accent.replace("#", ""), fontStyle: "bold" },
      { token: "keyword.event", foreground: colors.accent.replace("#", ""), fontStyle: "bold" },
      { token: "keyword.condition", foreground: isLight ? "a16207" : "e7c86b" },
      { token: "keyword.effect", foreground: isLight ? "0f766e" : "7fe3d4" },
      { token: "type", foreground: typeColor.replace("#", "") },
      { token: "variable.local", foreground: localVar },
      { token: "variable.global", foreground: globalVar },
      { token: "color", foreground: colorCode.replace("#", "") },
      { token: "operator", foreground: colors.muted.replace("#", "") },
      { token: "delimiter", foreground: colors.muted.replace("#", "") },
      { token: "identifier", foreground: colors.text.replace("#", "") }
    ],
    // Monaco 는 hex 표기만 읽습니다. rgba 를 그대로 넣으면 전부 빨강이 되므로 monacoColor 로 통일합니다.
    colors: {
      "editor.background": monacoColor(colors.editorBackground),
      "editor.foreground": monacoColor(colors.text),
      "editorLineNumber.foreground": monacoColor(mix(colors.muted, colors.editorBackground, 0.35)),
      "editorLineNumber.activeForeground": monacoColor(colors.text),
      "editorCursor.foreground": monacoColor(colors.accent),
      "editor.selectionBackground": monacoColor(selection.background),
      "editor.inactiveSelectionBackground": monacoColor(selection.inactive),
      "editor.selectionHighlightBackground": monacoColor(selection.highlight),
      "editor.selectionHighlightBorder": "#00000000",
      "editor.inactiveSelectionHighlightBackground": monacoColor(selection.inactive),
      "editor.inactiveSelectionHighlightBorder": "#00000000",
      "editor.selectionForeground": "#00000000",
      "editor.inactiveSelectionForeground": "#00000000",
      "editor.wordHighlightBackground": monacoColor(selection.word),
      "editor.wordHighlightBorder": "#00000000",
      "editor.wordHighlightStrongBackground": monacoColor(selection.wordStrong),
      "editor.wordHighlightStrongBorder": "#00000000",
      "editor.findMatchBackground": monacoColor(selection.find),
      "editor.findMatchHighlightBackground": monacoColor(hex8(mix(colors.accent, colors.text, 0.5), 0.16)),
      "editor.findMatchHighlightBorder": "#00000000",
      "editor.findRangeHighlightBackground": monacoColor(selection.highlight),
      "editor.rangeHighlightBackground": monacoColor(selection.highlight),
      "editor.rangeHighlightBorder": "#00000000",
      // Monaco 기본값이 빨강(#ff00004d)이라 선택 시 눈에 거슬렸습니다.
      "editor.linkedEditingBackground": monacoColor(hex8(colors.accent, 0.12)),
      "editor.lineHighlightBackground": monacoColor(lineHighlight),
      "editor.lineHighlightBorder": "#00000000",
      "editorIndentGuide.background1": monacoColor(guide),
      "editorIndentGuide.activeBackground1": monacoColor(mix(colors.border, colors.text, 0.25)),
      "editorWhitespace.foreground": monacoColor(mix(colors.border, colors.text, 0.18)),
      "editorWidget.background": monacoColor(colors.surface),
      "editorWidget.border": monacoColor(colors.border),
      "editorWidget.foreground": monacoColor(colors.text),
      "editorSuggestWidget.background": monacoColor(colors.surface),
      "editorSuggestWidget.border": monacoColor(colors.border),
      "editorSuggestWidget.selectedBackground": monacoColor(hex8(colors.accent, 0.18)),
      "editorSuggestWidget.highlightForeground": monacoColor(colors.accent),
      "editorHoverWidget.background": monacoColor(colors.surface),
      "editorHoverWidget.border": monacoColor(colors.border),
      "editorBracketMatch.background": monacoColor(hex8(colors.accent, 0.16)),
      "editorBracketMatch.border": monacoColor(hex8(colors.accent, 0.5)),
      "editorError.foreground": "#f87171",
      "editorWarning.foreground": "#fbbf24",
      "editorInfo.foreground": "#7dd3fc",
      "scrollbarSlider.background": monacoColor(hex8(colors.muted, 0.24)),
      "scrollbarSlider.hoverBackground": monacoColor(hex8(colors.muted, 0.36)),
      "scrollbarSlider.activeBackground": monacoColor(hex8(colors.muted, 0.45)),
      "editorGutter.background": monacoColor(colors.editorBackground),
      "editorOverviewRuler.border": "#00000000"
    }
  };
}

export function applyMonacoTheme(monaco: Monaco, theme: ThemeDefinition) {
  const safe = sanitizeTheme(theme);
  const themeId = monacoThemeId(safe);
  monaco.editor.defineTheme(themeId, buildMonacoTheme(safe));
  monaco.editor.setTheme(themeId);
  return themeId;
}
