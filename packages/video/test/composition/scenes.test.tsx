// 모든 장면이 10개 캐릭터 × 고민 상태(5종 + 없음)에서 그려지는지: Remotion 문맥 없이 정적 마크업으로 그린다.
import { type ConcernKind, DECADE_GLOSS } from "@paseo/content";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CHARACTERS, Character, EXPRESSIONS } from "../../src/composition/characters/index.tsx";
import { DECADE_CHIP, doorDateLabel, STATIC_LABELS } from "../../src/composition/labels.ts";
import { eyeOpen } from "../../src/composition/motion.ts";
import { allSampleProps } from "../../src/composition/sample-props.ts";
import { SCENE_COMPONENTS } from "../../src/composition/scenes/index.tsx";
import { DOOR } from "../../src/composition/scenes/journey.tsx";
import { middleFrame, sceneTimeline, visibleFrom } from "../../src/composition/timeline.ts";
import { VideoFrame } from "../../src/composition/VideoFrame.tsx";
import { VIDEO_FPS, type VideoProps } from "../../src/props.ts";

const samples = allSampleProps();
const withConcern = samples["lantern-love"] as VideoProps;
const withoutConcern = samples["tree-none"] as VideoProps;
const fewDoors = samples["dew-money"] as VideoProps;
const KINDS: (ConcernKind | null)[] = [null, "love", "work", "money", "people", "other"];

function cast(base: VideoProps, index: number, kind: ConcernKind | null): VideoProps {
  const c = CHARACTERS[index];
  if (!c) throw new Error("character");
  return {
    ...base,
    character: { stem: c.stem, stemKo: c.stemKo, element: c.element, name: c.name },
    concernKind: kind,
  };
}

function expectClean(html: string) {
  expect(html).not.toMatch(/NaN|undefined|Infinity/);
}

describe("scene components", () => {
  it("has a component for every scene id", () => {
    expect(Object.keys(SCENE_COMPONENTS).sort()).toEqual(
      ["burden", "concern", "crossroads", "doors", "hook", "meadow", "meeting", "nature", "ritual"].sort(),
    );
  });

  for (const [index, c] of CHARACTERS.entries()) {
    for (const kind of KINDS) {
      it(`${c.name} × ${kind ?? "고민 없음"}: every scene renders its texts at the middle frame`, () => {
        const props = cast(kind ? withConcern : withoutConcern, index, kind);
        const windows = sceneTimeline(props);
        for (const window of windows) {
          const html = renderToStaticMarkup(
            <VideoFrame video={props} frame={middleFrame(window)} windows={windows} />,
          );
          expectClean(html);
          expect(html).toContain("<svg");
          const { scene } = window;
          if (scene.id === "hook") {
            expect(html).toContain(`${props.seasonLabel}의 ${c.name}`);
          } else {
            for (const line of scene.lines) expect(html, `${scene.id}`).toContain(line);
          }
          if (scene.id === "doors") {
            // 문 위에는 날짜를 크게("11월 7일"), 그 아래 절기 이름을 작게
            for (const door of props.doors) {
              expect(html).toContain(doorDateLabel(door.startDate));
              expect(html).toMatch(/\d{1,2}월 \d{1,2}일/u);
              expect(html).toContain(door.name);
              expect(html.indexOf(doorDateLabel(door.startDate))).toBeLessThan(html.lastIndexOf(door.name));
            }
          }
          if (scene.id === "meeting" && props.helpCard) {
            for (const year of props.helpCard.years) expect(html).toContain(String(year));
            expect(html).toContain(props.helpCard.months);
          }
          if (scene.id === "ritual") expect(html).toContain(STATIC_LABELS.cta);
        }
      });
    }
  }

  it("renders transitions (two scenes) and the very first and last frames", () => {
    const props = withConcern;
    const windows = sceneTimeline(props);
    const second = windows[1];
    if (!second) throw new Error("windows");
    const transition = renderToStaticMarkup(<VideoFrame video={props} frame={visibleFrom(second) + 5} />);
    expect(transition.match(/<svg width="1080"/g)).toHaveLength(2);
    expectClean(transition);
    const last = windows.at(-1);
    if (!last) throw new Error("windows");
    for (const frame of [0, last.to - 1]) {
      const html = renderToStaticMarkup(<VideoFrame video={props} frame={frame} />);
      expect(html.match(/<svg width="1080"/g)).toHaveLength(1);
      expectClean(html);
    }
  });

  it("handles no help card, fewer doors and zero doors", () => {
    const noCard = { ...fewDoors, helpCard: null };
    const windows = sceneTimeline(noCard);
    for (const window of windows) {
      expectClean(renderToStaticMarkup(<VideoFrame video={noCard} frame={middleFrame(window)} />));
    }
    const doors = windows.find((w) => w.scene.id === "doors");
    if (!doors) throw new Error("doors");
    const zero = { ...noCard, doors: [] };
    const html = renderToStaticMarkup(<VideoFrame video={zero} frame={middleFrame(doors)} />);
    expectClean(html);
    // 문 아치가 하나도 없다(문 위의 날짜·절기 이름도 없다).
    expect(html).not.toContain(` A ${DOOR.width / 2} ${DOOR.width / 2} `);
  });

  it("draws the 대운 chip exactly in the first decade-mentioning scene of every sample", () => {
    expect(DECADE_CHIP.gloss).toBe(DECADE_GLOSS);
    const seen = new Set<string>();
    for (const [key, props] of Object.entries(samples)) {
      expect(props.decadeScene, key).not.toBeNull();
      seen.add(props.decadeScene ?? "");
      const windows = sceneTimeline(props);
      const first = windows.find((w) => /십 년|대운/u.test(w.scene.lines.join(" ")));
      expect(first?.scene.id, key).toBe(props.decadeScene);
      for (const window of windows) {
        const html = renderToStaticMarkup(
          <VideoFrame video={props} frame={middleFrame(window)} windows={windows} />,
        );
        const has = html.includes(DECADE_CHIP.gloss);
        expect(has, `${key}/${window.scene.id}`).toBe(window.scene.id === props.decadeScene);
        if (has) {
          expect(html).toContain(`>${DECADE_CHIP.term}<`);
          // 첫 언급 장면의 자막은 '대운'을 말한다
          expect(window.scene.lines.join(" "), key).toContain(DECADE_CHIP.term);
        }
      }
    }
    // 짐 장면이 먼저인 견본과 갈림길이 먼저인 견본이 모두 있다
    expect(seen).toEqual(new Set(["burden", "crossroads"]));
  });

  it("renders every frame of one full video without errors", () => {
    const props = withoutConcern;
    const windows = sceneTimeline(props);
    const end = windows.at(-1)?.to ?? 0;
    for (let frame = 0; frame < end; frame += VIDEO_FPS / 3) {
      expectClean(renderToStaticMarkup(<VideoFrame video={props} frame={frame} windows={windows} />));
    }
  });
});

describe("character expressions", () => {
  const markup = (stemKo: string, element: VideoProps["character"]["element"], extra: object, frame = 40) =>
    renderToStaticMarkup(
      <svg aria-hidden="true">
        <Character stemKo={stemKo} element={element} frame={frame} x={540} y={1200} scale={1.8} {...extra} />
      </svg>,
    );

  for (const c of CHARACTERS) {
    it(`${c.name}: every expression renders, and 'strained' adds brows, a wobbly mouth and a sweat drop`, () => {
      for (const expression of EXPRESSIONS) expectClean(markup(c.stemKo, c.element, { expression }));
      const smile = markup(c.stemKo, c.element, {});
      const strained = markup(c.stemKo, c.element, { expression: "strained" });
      expect(smile).not.toContain("#D6EEFF");
      expect(strained).toContain("#D6EEFF");
      expect(strained).toMatch(/q 2\.5 -4 5 0/u);
      // 몸도 살짝 눌리고 기운다(땅에 닿은 점 기준)
      expect(strained).toContain("translate(0 100) rotate(");
      expect(smile).not.toContain("translate(0 100) rotate(");
      // 표정이 들기 전(intensity 0)에는 웃는 얼굴과 같다
      expect(markup(c.stemKo, c.element, { expression: "strained", intensity: 0 })).toBe(smile);
    });
  }

  it("keeps blinking while strained", () => {
    const c = CHARACTERS[0];
    if (!c) throw new Error("character");
    const seed = c.stemKo.codePointAt(0) ?? 0;
    const blink = Array.from({ length: 200 }, (_, f) => f).find((f) => eyeOpen(f, seed) < 0.2);
    if (blink === undefined) throw new Error("no blink");
    const closed = markup(c.stemKo, c.element, { expression: "strained" }, blink);
    const open = markup(c.stemKo, c.element, { expression: "strained" }, blink + 10);
    const eyeHeights = (html: string) =>
      [...html.matchAll(/rx="6\.5" ry="([\d.]+)"/gu)].map((m) => Number(m[1]));
    expect(Math.max(...eyeHeights(closed))).toBeLessThan(2);
    expect(Math.min(...eyeHeights(open))).toBeGreaterThan(4);
  });
});
