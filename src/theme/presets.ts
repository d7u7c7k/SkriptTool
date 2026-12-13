import type { ThemeDefinition } from "./types";

export const CUSTOM_THEME_ID = "custom";

const mono = "JetBrains Mono, D2Coding, SFMono-Regular, Consolas, 'Courier New', monospace";

export const themePresets: ThemeDefinition[] = [
  {
    id: "midnight-dark",
    name: "Midnight Dark",
    description: "기본값. 눈이 편한 딥 네이비 다크 미니멀.",
    appearance: "dark",
    builtin: true,
    colors: {
      background: "#0d1015",
      surface: "#12161d",
      editorBackground: "#0a0d12",
      border: "#212833",
      text: "#e6edf3",
      muted: "#8b98a9",
      accent: "#6ea8fe",
      selection: "#3f6fb5"
    },
    editor: { fontFamily: mono, fontSize: 14, lineHeight: 23 }
  },
  {
    id: "deep-slate",
    name: "Deep Slate",
    description: "회색빛이 도는 차분한 슬레이트 다크.",
    appearance: "dark",
    builtin: true,
    colors: {
      background: "#131517",
      surface: "#1a1d20",
      editorBackground: "#101214",
      border: "#2b3035",
      text: "#e8ecef",
      muted: "#9099a2",
      accent: "#a78bfa",
      selection: "#6a5aa8"
    },
    editor: { fontFamily: mono, fontSize: 14, lineHeight: 23 }
  },
  {
    id: "forest-charcoal",
    name: "Forest Charcoal",
    description: "짙은 숲색 포인트의 저채도 다크.",
    appearance: "dark",
    builtin: true,
    colors: {
      background: "#0f1411",
      surface: "#151d17",
      editorBackground: "#0b100d",
      border: "#26322a",
      text: "#e3ece5",
      muted: "#8ba193",
      accent: "#7bd88f",
      selection: "#3f7a52"
    },
    editor: { fontFamily: mono, fontSize: 14, lineHeight: 23 }
  },
  {
    id: "clean-light",
    name: "Clean Light",
    description: "밝은 강의실에서 쓰기 좋은 화이트 테마.",
    appearance: "light",
    builtin: true,
    colors: {
      background: "#f5f6f8",
      surface: "#ffffff",
      editorBackground: "#ffffff",
      border: "#e2e6ec",
      text: "#1b2430",
      muted: "#697687",
      accent: "#2563eb",
      selection: "#9dc0f0"
    },
    editor: { fontFamily: mono, fontSize: 14, lineHeight: 23 }
  },
  {
    id: "beach-coast",
    name: "해변 (Sunlit Coast)",
    description: "연노랑 모래, 하늘색 패널, 주황 포인트의 밝고 따뜻한 테마.",
    appearance: "light",
    builtin: true,
    colors: {
      background: "#fbf6e7",
      surface: "#eaf6fb",
      editorBackground: "#fffdf6",
      border: "#e8dcc4",
      text: "#3b3327",
      muted: "#8b7f6c",
      accent: "#e07b39",
      selection: "#f0b27a"
    },
    editor: { fontFamily: mono, fontSize: 14, lineHeight: 23 }
  },
  {
    id: "night-sea",
    name: "밤바다 (Night Sea)",
    description: "짙은 파랑과 검정 위에 노란 포인트. 밤에 오래 볼 때 편한 다크 테마.",
    appearance: "dark",
    builtin: true,
    colors: {
      background: "#07111f",
      surface: "#0b1a2c",
      editorBackground: "#040a13",
      border: "#17293d",
      text: "#dbe7f3",
      muted: "#7d92a8",
      accent: "#ffd75e",
      selection: "#8a7326"
    },
    editor: { fontFamily: mono, fontSize: 14, lineHeight: 23 }
  },
  {
    id: "mountain-forest",
    name: "산속 (Mountain Forest)",
    description: "짙은 초록 배경, 연초록 글자, 갈색 포인트의 차분한 자연 테마.",
    appearance: "dark",
    builtin: true,
    colors: {
      background: "#0f1511",
      surface: "#151d17",
      editorBackground: "#0a0f0b",
      border: "#25302a",
      text: "#dcecd9",
      muted: "#8fa694",
      accent: "#c9a06a",
      selection: "#6f5a3c"
    },
    editor: { fontFamily: mono, fontSize: 14, lineHeight: 23 }
  },
  {
    id: "cherry-blossom",
    name: "벚꽃 (Cherry Blossom)",
    description: "연분홍 배경에 자두빛 포인트. 낮에 부드럽게 쓰기 좋은 라이트 테마.",
    appearance: "light",
    builtin: true,
    colors: {
      background: "#fdf4f6",
      surface: "#fff9fa",
      editorBackground: "#fffbfc",
      border: "#f0dde3",
      text: "#3c2a30",
      muted: "#8d737c",
      accent: "#d96a93",
      selection: "#e8a7bf"
    },
    editor: { fontFamily: mono, fontSize: 14, lineHeight: 23 }
  },
  {
    id: "sunset-ember",
    name: "노을 (Sunset Ember)",
    description: "어두운 자줏빛 배경에 주황·살구 포인트. 눈이 편한 저녁 테마.",
    appearance: "dark",
    builtin: true,
    colors: {
      background: "#171017",
      surface: "#221722",
      editorBackground: "#120b12",
      border: "#352435",
      text: "#f3e6e2",
      muted: "#b09299",
      accent: "#ff8a5b",
      selection: "#b4563a"
    },
    editor: { fontFamily: mono, fontSize: 14, lineHeight: 23 }
  },
  {
    id: "mono-focus",
    name: "모노크롬 (Mono Focus)",
    description: "색을 최대한 빼서 코드에만 집중하는 회색 테마.",
    appearance: "dark",
    builtin: true,
    colors: {
      background: "#101010",
      surface: "#171717",
      editorBackground: "#0b0b0b",
      border: "#2a2a2a",
      text: "#e8e8e8",
      muted: "#9a9a9a",
      accent: "#cfcfcf",
      selection: "#5a5a5a"
    },
    editor: { fontFamily: mono, fontSize: 14, lineHeight: 23 }
  }
];

export const defaultTheme = themePresets[0];

export const fontChoices = [
  { label: "JetBrains Mono (기본)", value: mono },
  { label: "D2Coding", value: "D2Coding, 'D2 coding', Consolas, monospace" },
  { label: "Consolas", value: "Consolas, 'Courier New', monospace" },
  { label: "Menlo / SF Mono", value: "Menlo, SFMono-Regular, monospace" },
  { label: "시스템 고정폭", value: "ui-monospace, monospace" }
];

export function createCustomTheme(base: ThemeDefinition = defaultTheme): ThemeDefinition {
  return {
    ...base,
    id: CUSTOM_THEME_ID,
    name: "내 테마",
    description: "직접 조정한 테마.",
    builtin: false,
    colors: { ...base.colors },
    editor: { ...base.editor }
  };
}

export function resolveTheme(activeId: string, custom: ThemeDefinition): ThemeDefinition {
  if (activeId === CUSTOM_THEME_ID) {
    return custom;
  }
  return themePresets.find((preset) => preset.id === activeId) ?? defaultTheme;
}
