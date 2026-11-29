// 영상 밖 캐릭터 그림(카드 1·카드 저장 그림 — 6단계 리뷰 U2): 열 캐릭터 모두 그려지고, 눈을 뜬 정지 프레임이며, Remotion을 불러오지 않는다.
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CHARACTER_VIEWBOX, CharacterArt, STILL_FRAME } from "../src/character.tsx";
import { CHARACTERS } from "../src/composition/characters/index.tsx";
import { eyeOpen } from "../src/composition/wave.ts";

const SRC = resolve(import.meta.dirname, "../src");

/** 상대 경로 import를 따라가며 모은 파일들. */
function moduleGraph(entry: string, seen = new Set<string>()): Set<string> {
  if (seen.has(entry)) return seen;
  seen.add(entry);
  const text = readFileSync(entry, "utf8");
  for (const m of text.matchAll(/from "(\.{1,2}\/[^"]+)"/g))
    moduleGraph(resolve(dirname(entry), m[1] ?? ""), seen);
  return seen;
}

describe("CharacterArt (static, frame-independent)", () => {
  it("draws all ten characters with open eyes at the still frame", () => {
    for (const c of CHARACTERS) {
      const html = renderToStaticMarkup(
        <CharacterArt stemKo={c.stemKo} element={c.element} name={c.name} size={200} />,
      );
      expect(html, c.name).toContain(
        `viewBox="${CHARACTER_VIEWBOX.x} ${CHARACTER_VIEWBOX.y} ${CHARACTER_VIEWBOX.width} ${CHARACTER_VIEWBOX.height}"`,
      );
      expect(html, c.name).toContain(`aria-label="${c.name}"`);
      expect(html, c.name).toContain('xmlns="http://www.w3.org/2000/svg"');
      expect(html, c.name).not.toMatch(/NaN|undefined|Infinity/);
      expect(eyeOpen(STILL_FRAME, c.stemKo.codePointAt(0) ?? 0), c.name).toBe(1);
      // 같은 입력은 늘 같은 그림(프레임에 기대지 않는다)
      expect(
        renderToStaticMarkup(<CharacterArt stemKo={c.stemKo} element={c.element} name={c.name} size={200} />),
      ).toBe(html);
    }
  });

  it("does not pull Remotion into the web bundle", () => {
    const files = moduleGraph(resolve(SRC, "character.tsx"));
    expect(files.size).toBeGreaterThan(4);
    for (const file of files)
      expect(readFileSync(file, "utf8"), file).not.toMatch(/from "(?:remotion|@remotion\/[^"]+)"/);
  });
});
