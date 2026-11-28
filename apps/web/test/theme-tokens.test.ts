import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { contrast } from "@/lib/contrast";
import { THEME_TOKENS } from "@/lib/theme-tokens";

const css = readFileSync(resolve(import.meta.dirname, "../app/globals.css"), "utf8");
const VARS = {
  bg: "--bg",
  surface: "--surface",
  line: "--line",
  text: "--text",
  textMuted: "--text-muted",
  accent: "--accent",
  onAccent: "--on-accent",
} as const;

function block(selector: string): string {
  const start = css.indexOf(selector);
  if (start < 0) throw new Error(`selector not found: ${selector}`);
  return css.slice(start, css.indexOf("}", start));
}

describe("theme tokens", () => {
  it.each([
    ["light", ':root,\n[data-theme="light"] {'],
    ["dark", '[data-theme="dark"] {'],
  ] as const)("%s values in globals.css match THEME_TOKENS", (mode, selector) => {
    const body = block(selector);
    for (const [key, name] of Object.entries(VARS)) {
      const value = THEME_TOKENS[mode][key as keyof typeof VARS];
      expect(body, `${mode} ${name}`).toContain(`${name}: ${value};`);
    }
  });

  it.each(["light", "dark"] as const)("%s body text and button text reach WCAG AA (4.5:1)", (mode) => {
    const t = THEME_TOKENS[mode];
    expect(contrast(t.text, t.bg)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(t.text, t.surface)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(t.textMuted, t.surface)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(t.onAccent, t.accent)).toBeGreaterThanOrEqual(4.5);
  });
});
