// 모든 장면이 10개 캐릭터 × 고민 상태(5종 + 없음)에서 그려지는지: Remotion 문맥 없이 정적 마크업으로 그린다.
import { buildStoryboard, type ConcernKind, computeReading, DECADE_GLOSS } from "@paseo/content";
import { readGolden, readInputs } from "@paseo/golden";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CHARACTERS, Character, EXPRESSIONS } from "../../src/composition/characters/index.tsx";
import {
  calmerNextLabel,
  DECADE_LABELS,
  decadeTitleLabel,
  doorDateLabel,
  elementCountLabel,
  SERVICE_LABELS,
} from "../../src/composition/labels.ts";
import { eyeOpen } from "../../src/composition/motion.ts";
import { allSampleProps } from "../../src/composition/sample-props.ts";
import { SCENE_COMPONENTS } from "../../src/composition/scenes/index.tsx";
import { DOOR } from "../../src/composition/scenes/journey.tsx";
import { ELEMENT_WORDS } from "../../src/composition/theme.ts";
import { middleFrame, sceneTimeline, visibleFrom } from "../../src/composition/timeline.ts";
import { VideoFrame } from "../../src/composition/VideoFrame.tsx";
import { buildVideoProps, VIDEO_FPS, type VideoProps } from "../../src/props.ts";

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
      ["burden", "concern", "decade", "hook", "meeting", "months", "nature", "ritual"].sort(),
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
          if (scene.id === "months") {
            // 문 위에는 날짜를 크게("11월 7일"), 그 아래 그 달에 할 일, 맨 아래 절기 이름을 작게
            for (const door of props.doors) {
              const date = html.indexOf(`>${doorDateLabel(door.startDate)}<`);
              expect(date).toBeGreaterThan(-1);
              expect(html).toContain(`>${door.action}<`);
              expect(html).toContain(`>${door.name}<`);
              expect(date).toBeLessThan(html.indexOf(`>${door.action}<`, date));
              expect(html.indexOf(`>${door.action}<`, date)).toBeLessThan(
                html.indexOf(`>${door.name}<`, date),
              );
            }
          }
          // 기운 장면에는 기운 이름 아래 생활의 뜻을 그린다(P15)
          // 이 사주만의 사실(6단계 리뷰 C2): 기운 이름 옆 겉 글자 수, 힘의 균형 판정, 힘의 균형으로 본 짐 기운
          if (scene.id === "nature") {
            for (const m of props.meanings.companions) expect(html).toContain(`>${m}<`);
            expect(html).toContain(`>${props.meanings.verdict}<`);
            props.companions.forEach((element, i) => {
              const word = ELEMENT_WORDS[element];
              expect(html).toContain(
                `>${elementCountLabel(word, props.meanings.counts.companions[i] ?? -1)}<`,
              );
            });
          }
          if (scene.id === "burden") {
            expect(html).toContain(`>${props.meanings.burden}<`);
            expect(html).toContain(`>${props.meanings.burdenNote}<`);
            expect(html).toContain(
              `>${elementCountLabel(ELEMENT_WORDS[props.burden], props.meanings.counts.burden)}<`,
            );
          }
          if (scene.id === "meeting") {
            expect(html).toContain(`>${props.meanings.meeting}<`);
            // 도움 카드는 있으면 늘 그린다
            if (props.helpCard) {
              for (const year of props.helpCard.years) expect(html).toContain(String(year));
              expect(html).toContain(props.helpCard.months);
              expect(html).toContain(props.helpCard.zodiac.join(" · "));
            }
          }
          // 대운 연도와 풀이는 지금의 대운 장면에만
          expect(html.includes(DECADE_LABELS.gloss), scene.id).toBe(scene.id === "decade");
          // 맺음 카드: 눌리지 않는 버튼 대신 서비스 이름과 AI 자막 표시(6단계 리뷰 V1)
          if (scene.id === "ritual") {
            expect(html).toContain(`>${SERVICE_LABELS.name}<`);
            expect(html).toContain(`>${SERVICE_LABELS.aiNote}<`);
            expect(html).not.toContain("카드 보기");
          }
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

  it("shows the hook title, the character and its name fully at frame 0 (the shared thumbnail)", () => {
    for (const props of Object.values(samples)) {
      const html = renderToStaticMarkup(<VideoFrame video={props} frame={0} />);
      const hook = props.scenes[0];
      if (!hook) throw new Error("hook");
      for (const word of hook.lines.join(" ").split(" ")) expect(html).toContain(word);
      expect(html).toContain(`${props.seasonLabel}의 ${props.character.name}`);
      // 제목 줄·이름표·캐릭터에 투명도 0이 없다(전에는 0프레임에 모두 투명했다)
      for (const m of html.matchAll(/<div style="([^"]*)">([^<]+)<\/div>/g)) {
        if (hook.lines.join(" ").includes(m[2] ?? "\u0000")) expect(m[1]).not.toMatch(/opacity:0(?:[;.]|$)/u);
      }
      expect(html).not.toMatch(/<g opacity="0(?:\.0+)?"[^>]*><g transform="translate\(540/u);
    }
  });

  it("turns the burden sack into a pedestal only when the burden is the helping element", () => {
    const SACK = "M -96 0 C -116 -60 -84 -130 -34 -142";
    for (const props of Object.values(samples)) {
      const windows = sceneTimeline(props);
      const meeting = windows.find((w) => w.scene.id === "meeting");
      const burden = windows.find((w) => w.scene.id === "burden");
      if (!meeting || !burden) throw new Error("scenes");
      const meetingHtml = renderToStaticMarkup(<VideoFrame video={props} frame={middleFrame(meeting)} />);
      const burdenHtml = renderToStaticMarkup(<VideoFrame video={props} frame={middleFrame(burden)} />);
      expect(burdenHtml).toContain(SACK);
      expect(meetingHtml.includes(SACK)).toBe(props.meanings.burdenIsMeeting);
      expect(props.meanings.burdenIsMeeting).toBe(props.burden === props.meeting);
    }
    expect(Object.values(samples).some((p) => p.meanings.burdenIsMeeting)).toBe(true);
  });

  it("handles no help card, fewer doors and zero doors", () => {
    const noCard = { ...fewDoors, helpCard: null };
    const windows = sceneTimeline(noCard);
    for (const window of windows) {
      expectClean(renderToStaticMarkup(<VideoFrame video={noCard} frame={middleFrame(window)} />));
    }
    const doors = windows.find((w) => w.scene.id === "months");
    if (!doors) throw new Error("months");
    const zero = { ...noCard, doors: [] };
    const html = renderToStaticMarkup(<VideoFrame video={zero} frame={middleFrame(doors)} />);
    expectClean(html);
    // 문 아치가 하나도 없다(문 위의 날짜·절기 이름도 없다).
    expect(html).not.toContain(` A ${DOOR.width / 2} ${DOOR.width / 2} `);
  });

  it("draws the decade years, gloss and a calmer next decade only in the decade scene", () => {
    expect(DECADE_LABELS.gloss).toBe(DECADE_GLOSS);
    const seen = { calmer: 0, plain: 0 };
    for (const [key, props] of Object.entries(samples)) {
      const windows = sceneTimeline(props);
      const decade = windows.find((w) => w.scene.id === "decade");
      if (!decade) throw new Error(key);
      const html = renderToStaticMarkup(
        <VideoFrame video={props} frame={middleFrame(decade)} windows={windows} />,
      );
      const years = props.decade.years;
      if (!years) throw new Error(key);
      expect(decadeTitleLabel(props.decade)).toBe(`지금의 대운 · ${years[0]}~${years[0] + 9}년`);
      expect(html, key).toContain(`>${decadeTitleLabel(props.decade)}<`);
      expect(html, key).toContain(`>${DECADE_LABELS.gloss}<`);
      const calmer = calmerNextLabel(props.decade);
      if (calmer) {
        seen.calmer += 1;
        expect(calmer).toBe(`다음 대운 · ${props.decade.calmerNextYear}년부터 · 더 편안한 흐름`);
        expect(html, key).toContain(`>${calmer}<`);
      } else {
        seen.plain += 1;
        expect(html, key).not.toContain(DECADE_LABELS.next);
      }
      // 자막은 '대운'을 말하고 연도는 쓰지 않는다
      expect(decade.scene.lines.join(" "), key).toContain("대운");
      expect(decade.scene.lines.join(" "), key).not.toMatch(/\p{Nd}/u);
    }
    expect(seen.calmer).toBeGreaterThan(0);
    expect(seen.plain).toBeGreaterThan(0);
  });

  it("draws the help card (when present), meanings and decade years for every golden input", () => {
    const rejected = new Set(
      readGolden<{ id: string; error?: string }>("story")
        .filter((r) => r.error)
        .map((r) => r.id),
    );
    let cards = 0;
    for (const input of readInputs().filter((i) => !rejected.has(i.id))) {
      const reading = computeReading(input, "2026-11-28", input.id);
      const board = buildStoryboard(reading, null);
      if (!board) continue;
      const script = { scenes: board.scenes.map((s) => ({ id: s.id, lines: [`${s.name} 자막이에요`] })) };
      const props = buildVideoProps(reading, null, board, script);
      const windows = sceneTimeline(props);
      for (const id of ["meeting", "decade"] as const) {
        const window = windows.find((w) => w.scene.id === id);
        if (!window) throw new Error(`${input.id}/${id}`);
        const Scene = SCENE_COMPONENTS[id];
        const html = renderToStaticMarkup(
          <Scene
            video={props}
            scene={window.scene}
            frame={middleFrame(window) - window.from}
            sceneFrames={window.to - window.from}
            intro={window.intro}
            fps={VIDEO_FPS}
          />,
        );
        if (id === "meeting") {
          expect(html, input.id).toContain(`>${props.meanings.meeting}<`);
          if (props.helpCard) {
            cards += 1;
            expect(html, input.id).toContain(props.helpCard.months);
          }
        } else {
          expect(html, input.id).toContain(`>${decadeTitleLabel(props.decade)}<`);
        }
      }
    }
    expect(cards).toBeGreaterThan(0);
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
