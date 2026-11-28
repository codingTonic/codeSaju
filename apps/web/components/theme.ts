// 테마 선택: "system"이면 data-theme 속성을 지워 시스템 설정을 따른다.
export type ThemeChoice = "system" | "light" | "dark";

export const THEME_STORAGE_KEY = "theme";

/** 첫 그림 전에 실행해 깜빡임을 막는 스크립트(레이아웃 <head>에 넣는다). */
export const THEME_INIT_SCRIPT = `(()=>{try{const t=localStorage.getItem("${THEME_STORAGE_KEY}");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch{}})()`;

export function applyTheme(choice: ThemeChoice): void {
  const root = document.documentElement;
  if (choice === "system") {
    delete root.dataset.theme;
    localStorage.removeItem(THEME_STORAGE_KEY);
  } else {
    root.dataset.theme = choice;
    localStorage.setItem(THEME_STORAGE_KEY, choice);
  }
}

export function readTheme(): ThemeChoice {
  const value = document.documentElement.dataset.theme;
  return value === "light" || value === "dark" ? value : "system";
}
