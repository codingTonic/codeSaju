// globals.css의 토큰 값과 같은 표. 대비 점검과 문서(docs/design/theme.md)에 쓴다.
// globals.css를 바꾸면 이 표도 함께 바꾼다(test/theme-tokens.test.ts가 둘을 대조한다).
export const THEME_TOKENS = {
  light: {
    name: "따뜻한 에디토리얼",
    source: "color-guide G8",
    bg: "#e8dcc6",
    surface: "#f4ede0",
    line: "#b7a89a",
    text: "#131717",
    textMuted: "#4a4540",
    accent: "#722f37",
    onAccent: "#faf8f3",
  },
  dark: {
    name: "크리에이티브 엣지",
    source: "color-guide 04",
    bg: "#050606",
    surface: "#141616",
    line: "#2e3232",
    text: "#f5f3ef",
    textMuted: "#a9a7a2",
    accent: "#c8ff00",
    onAccent: "#050606",
  },
} as const;

export type ThemeMode = keyof typeof THEME_TOKENS;
