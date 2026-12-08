// 모든 장면이 10개 캐릭터 × 고민 상태(5종 + 없음)에서 그려지는지: Remotion 문맥 없이 정적 마크업으로 그린다.
import {
  buildStoryboard,
  type ConcernKind,
  computeReading,
  DECADE_GLOSS,
  RITUAL_FREEZE_SECONDS as PLAN_FREEZE_SECONDS,
} from "@paseo/content";
import { readGolden, readInputs } from "@paseo/golden";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CHARACTERS, Character, EXPRESSIONS } from "../../src/composition/characters/index.tsx";
import {
  burdenPlateLabel,
  DECADE_LABELS,
  decadeYearsLabel,
  doorDateLabel,
  natureRowNote,
  nextDecadeLabel,
  RITUAL_LABELS,
  ritualMonthLabel,
  SERVICE_LABELS,
  STATIC_LABELS,
} from "../../src/composition/labels.ts";
import { splitTitle } from "../../src/composition/layout.ts";
import { eyeOpen } from "../../src/composition/motion.ts";
import { allSampleProps } from "../../src/composition/sample-props.ts";
import { SCENE_COMPONENTS } from "../../src/composition/scenes/index.tsx";
import { DOOR } from "../../src/composition/scenes/journey.tsx";
import { HELP_CARD_FONT } from "../../src/composition/scenes/meeting.tsx";
import { RITUAL_FREEZE_SECONDS, ritualFreezeFrame } from "../../src/composition/scenes/ritual.tsx";
import {
  STORY_CLOSING_FREEZE_SECONDS,
  StoryFrame,
  storyClosingFreezeFrame,
} from "../../src/composition/story/BookStory.tsx";
import { storyClosingSummary } from "../../src/composition/story/text.tsx";
import { storyTimeline } from "../../src/composition/story/timeline.ts";
import { pickCaptionEmphasis, TITLE_COLUMN, TITLE_SIZE } from "../../src/composition/text.tsx";
import { CAPTION_EMPHASIS_COLORS, ELEMENT_WORDS } from "../../src/composition/theme.ts";
import { middleFrame, sceneTimeline, visibleFrom } from "../../src/composition/timeline.ts";
import { VideoFrame } from "../../src/composition/VideoFrame.tsx";
import { buildVideoProps, storySampleProps, VIDEO_FPS, type VideoProps } from "../../src/index.ts";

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

/** 첫 장면 큰 글은 두 줄까지 나뉘어 그려진다. */
function plateRows(plate: string): string[] {
  return splitTitle(plate, TITLE_COLUMN.width, TITLE_SIZE);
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
          const plain = html.replace(/<[^>]+>/gu, "");
          for (const line of scene.lines) expect(plain, `${scene.id}`).toContain(line);
          if (scene.id === "hook") {
            // 큰 글 = 날씨+계절+캐릭터, 고민 종류는 작은 칩(P20)
            for (const row of plateRows(props.plateName)) expect(html).toContain(`>${row}<`);
            if (kind) expect(html).toContain(`>${props.concernLabel}<`);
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
            // 배경 달(셋째 문 날짜와 겹쳤다)을 그리지 않는다(P20)
            expect(html).not.toContain('r="74"');
          }
          // 타고난 모습(P20): 판정, 사회에서 쓰이는 방식, 다섯 기운 줄(겉 글자 수만큼 정령, 없으면 점선 빈 자리)과 줄 끝 생활의 뜻
          if (scene.id === "nature") {
            expect(html).toContain(`>${props.nature.verdict}<`);
            expect(html).toContain(`>${props.nature.useLine}<`);
            for (const row of props.nature.rows) {
              expect(html).toContain(`>${ELEMENT_WORDS[row.element]}<`);
              if (row.meaning) expect(html).toContain(`>${natureRowNote(row.count, row.meaning)}<`);
            }
            const empty = props.nature.rows.filter((r) => r.count === 0).length;
            expect(html.match(/stroke-dasharray="7 8"/g)?.length ?? 0).toBe(empty);
          }
          if (scene.id === "burden") {
            expect(html).toContain(
              `>${burdenPlateLabel(ELEMENT_WORDS[props.burden], props.meanings.burdenCount, props.meanings.burden)}<`,
            );
          }
          if (scene.id === "concern" && props.concernBadge) {
            expect(html).toContain(`>${props.concernBadge.label}<`);
            expect(html).toContain(`>${props.concernBadge.text}<`);
          }
          if (scene.id === "meeting") {
            expect(html).toContain(`>${props.meanings.meeting}<`);
            // 도움 카드는 있으면 늘 그린다. 태어난 해 줄은 없다(P20).
            if (props.helpCard) {
              expect(html).toContain(props.helpCard.person);
              expect(html).toContain(props.helpCard.months);
              if (props.helpCard.zodiac.length > 0) expect(html).toContain(props.helpCard.zodiac.join(" · "));
            }
            expect(html).not.toContain("태어난 사람");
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

  it("shows the plate name (weather + season + character) and the character fully at frame 0 (the shared thumbnail)", () => {
    for (const props of Object.values(samples)) {
      const html = renderToStaticMarkup(<VideoFrame video={props} frame={0} />);
      for (const row of plateRows(props.plateName)) expect(html).toContain(`>${row}<`);
      // 큰 글 줄·고민 칩·캐릭터에 투명도 0이 없다(전에는 0프레임에 모두 투명했다)
      for (const m of html.matchAll(/<div style="([^"]*)">([^<]+)<\/div>/g)) {
        if (props.plateName.includes(m[2] ?? "\u0000")) expect(m[1]).not.toMatch(/opacity:0(?:[;.]|$)/u);
      }
      if (props.concernLabel) {
        const chip = html.match(new RegExp(`<div style="([^"]*)">${props.concernLabel}</div>`, "u"));
        expect(chip?.[1]).not.toMatch(/opacity:0(?:[;.]|$)/u);
      }
      expect(html).not.toMatch(/<g opacity="0(?:\.0+)?"[^>]*><g transform="translate\(540/u);
      expect(html).toMatch(/<g transform="translate\(540 /u);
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

  it("draws the decade cells (past dimmed without a year, now with its years, next only when calmer) only in the decade scene", () => {
    expect(DECADE_LABELS.gloss).toBe(DECADE_GLOSS);
    const seen = { three: 0, two: 0 };
    for (const [key, props] of Object.entries(samples)) {
      const windows = sceneTimeline(props);
      const decade = windows.find((w) => w.scene.id === "decade");
      if (!decade) throw new Error(key);
      const html = renderToStaticMarkup(
        <VideoFrame video={props} frame={middleFrame(decade)} windows={windows} />,
      );
      const years = props.decade.years;
      if (!years) throw new Error(key);
      expect(decadeYearsLabel(props.decade)).toBe(`${years[0]}~${years[0] + 9}년`);
      expect(html, key).toContain(`>${decadeYearsLabel(props.decade)}<`);
      expect(html, key).toContain(`>${DECADE_LABELS.gloss}<`);
      const roles = props.decade.cells.map((c) => c.role);
      expect(html.includes(`>${DECADE_LABELS.past}<`), key).toBe(roles.includes("past"));
      expect(html.includes(`>${DECADE_LABELS.next}<`), key).toBe(roles.includes("next"));
      // 다음 칸은 더 편안한 다음 대운일 때만 — 시작 연도만
      if (props.decade.calmerNextYear !== null) {
        seen.three += 1;
        expect(html, key).toContain(`>${nextDecadeLabel(props.decade.calmerNextYear)}<`);
      } else {
        seen.two += 1;
        expect(roles, key).not.toContain("next");
      }
      // 칸 수만큼 칸 판, 숫자는 지금 칸의 연도와 다음 칸의 시작 연도뿐(나이·높이 숫자 없음)
      expect(html.match(/<clipPath id="decade-cell-/g)?.length ?? 0, key).toBe(roles.length);
      const digits = [...html.matchAll(/>([^<]*\p{Nd}[^<]*)</gu)]
        .map((m) => m[1])
        .filter((text) => text !== DECADE_LABELS.gloss);
      expect(digits, key).toEqual([
        decadeYearsLabel(props.decade),
        ...(props.decade.calmerNextYear ? [nextDecadeLabel(props.decade.calmerNextYear)] : []),
      ]);
      // 자막은 '대운'을 말하고 연도는 쓰지 않는다
      expect(decade.scene.lines.join(" "), key).toContain("대운");
      expect(decade.scene.lines.join(" "), key).not.toMatch(/\p{Nd}/u);
    }
    expect(seen.three).toBeGreaterThan(0);
    expect(seen.two).toBeGreaterThan(0);
  });

  it("hides the zodiac row on the help card for a love concern and never draws birth years", () => {
    const love = samples["lantern-love"] as VideoProps;
    const other = samples["tree-none"] as VideoProps;
    const render = (props: VideoProps) => {
      const windows = sceneTimeline(props);
      const meeting = windows.find((w) => w.scene.id === "meeting");
      if (!meeting) throw new Error("meeting");
      return renderToStaticMarkup(
        <VideoFrame video={props} frame={middleFrame(meeting)} windows={windows} />,
      );
    };
    expect(love.concernKind).toBe("love");
    expect(love.helpCard?.zodiac).toEqual([]);
    const loveHtml = render(love);
    expect(loveHtml).not.toContain(STATIC_LABELS.zodiac);
    expect(loveHtml).toContain(STATIC_LABELS.person);
    expect(loveHtml).toContain(STATIC_LABELS.months);
    const otherHtml = render(other);
    expect(other.helpCard?.zodiac.length).toBeGreaterThan(0);
    expect(otherHtml).toContain(STATIC_LABELS.zodiac);
    expect(otherHtml).toContain(other.helpCard?.zodiac.join(" · ") ?? "-");
    // 값 글씨는 40px 이상
    expect(HELP_CARD_FONT.value).toBeGreaterThanOrEqual(40);
    expect(otherHtml).toContain(`font-size:${HELP_CARD_FONT.value}px`);
    for (const props of Object.values(samples)) {
      expect(props.helpCard).not.toHaveProperty("years");
      // 도움 카드에 네 자리 수(태어난 해)가 없다
      expect(JSON.stringify(props.helpCard)).not.toMatch(/\d{4}/u);
    }
  });

  it("draws exactly the thin capture card on the ritual scene and freezes its last seconds", () => {
    expect(RITUAL_FREEZE_SECONDS).toBe(PLAN_FREEZE_SECONDS);
    for (const [key, props] of Object.entries(samples)) {
      const windows = sceneTimeline(props);
      const ritual = windows.at(-1);
      if (ritual?.scene.id !== "ritual") throw new Error(key);
      const frames = ritual.to - ritual.from;
      expect(ritualFreezeFrame(frames, VIDEO_FPS), key).toBe(frames - RITUAL_FREEZE_SECONDS * VIDEO_FPS);
      const at = (offset: number) =>
        renderToStaticMarkup(<VideoFrame video={props} frame={ritual.from + offset} windows={windows} />);
      // 마지막 3초는 같은 그림(캡처용 정지 화면)
      const frozen = at(ritualFreezeFrame(frames, VIDEO_FPS));
      for (const offset of [ritualFreezeFrame(frames, VIDEO_FPS) + 17, frames - 1])
        expect(at(offset), key).toBe(frozen);
      expect(at(ritualFreezeFrame(frames, VIDEO_FPS) - 20), key).not.toBe(frozen);
      // 카드의 글: 머리말 · 이름표 · 핵심 3요약(나의 결 · 채울 기운 · 이번 달) · 자막 · 서비스 이름 · AI 표시
      const texts = [...frozen.matchAll(/>([^<>]+)</gu)].map((m) => m[1]?.trim() ?? "").filter(Boolean);
      const door = props.doors[0];
      expect(texts, key).toEqual([
        RITUAL_LABELS.heading,
        props.plateName,
        RITUAL_LABELS.balance,
        props.nature.verdict,
        RITUAL_LABELS.helping,
        `${ELEMENT_WORDS[props.meeting]} · ${props.meanings.meeting}`,
        ...(door ? [RITUAL_LABELS.month, ritualMonthLabel(door)] : []),
        ...ritual.scene.lines,
        SERVICE_LABELS.name,
        SERVICE_LABELS.aiNote,
      ]);
    }
  });

  it("draws the help card (when present), meanings and decade cells for every golden input", () => {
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
          const years = decadeYearsLabel(props.decade);
          if (years) expect(html, input.id).toContain(`>${years}<`);
          expect(html.match(/<clipPath id="decade-cell-/g)?.length ?? 0, input.id).toBe(
            props.decade.cells.length,
          );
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

describe("video polish (caption emphasis, progress bar, story closing freeze)", () => {
  it("picks meaningful keywords for Video A caption emphasis and renders them in element accent color", () => {
    expect(pickCaptionEmphasis(["지금 대운은 차분히 쌓아 가는 흐름이에요"], ["대운"])).toBe("대운");
    expect(pickCaptionEmphasis(["이번 달엔 작은 일부터 정리해 봐요"], ["이번 달"])).toBe("이번 달");
    const windows = sceneTimeline(withConcern);
    const decade = windows.find((w) => w.scene.id === "decade");
    if (!decade) throw new Error("decade");
    const html = renderToStaticMarkup(
      <VideoFrame video={withConcern} frame={middleFrame(decade)} windows={windows} />,
    );
    expect(html).toContain(CAPTION_EMPHASIS_COLORS[withConcern.character.element]);
  });

  it("renders the summary chip on Video B closing card and freezes its last 2.5 seconds", () => {
    const windows = storyTimeline(storySampleProps);
    const closing = windows.at(-1);
    if (closing?.scene.role !== "closing") throw new Error("closing");
    const frames = closing.to - closing.from;
    const freeze = storyClosingFreezeFrame(frames, VIDEO_FPS);
    expect(freeze).toBe(frames - Math.round(STORY_CLOSING_FREEZE_SECONDS * VIDEO_FPS));
    const at = (offset: number) =>
      renderToStaticMarkup(
        <StoryFrame video={storySampleProps} frame={closing.from + offset} windows={windows} />,
      );
    const frozen = at(freeze);
    expect(frozen).toContain(storyClosingSummary(storySampleProps));
    expect(at(frames - 1)).toBe(frozen);
    expect(at(Math.max(0, freeze - 20))).not.toBe(frozen);
  });
});
