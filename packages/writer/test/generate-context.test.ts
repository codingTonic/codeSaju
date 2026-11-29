// 개인정보(T16·P02·P11)와 호출별 검사 맥락(허용 숫자·W03·W08)을 정답 입력으로 확인한다.
import { buildBookPlan, buildStoryboard, type FullReading, ganzhiKo, windowFacts } from "@paseo/content";
import type { GoldenInput } from "@paseo/golden";
import { describe, expect, it } from "vitest";
import { DECADE_WORD, SOLAR_TERM } from "../src/check/patterns.ts";
import {
  bookCheckContext,
  bookMaterial,
  CallBudget,
  type ConcernInput,
  cardLines,
  computedValues,
  FakeProvider,
  type GenerateJsonRequest,
  resolveConcern,
  videoCheckContext,
  videoMaterial,
  videoPrompt,
  writeBookBasic,
  writeBookDeep,
  writeVideoScript,
} from "../src/generate/index.ts";
import { autoReply, type CheckCall, fakeCheck, goldenReading, videoReply } from "./generate-helpers.ts";

const CONCERN_TEXT = "올해 3월부터 모은 돈을 어디에 쓸지 고민이에요. 친구가 투자를 권하는데 망설여져요.";
const CONCERNS: (ConcernInput | null)[] = [
  null,
  { kind: "money", text: CONCERN_TEXT },
  { kind: "people" },
  { kind: "other", text: CONCERN_TEXT },
];
/** 정답 입력 몇 개: 시각 앎·모름, 음력, 오래된 출생(대운이 끝난 경우 포함) */
const SAMPLES = [0, 3, 5, 17, 42, 101, 640, 1500];

const pad = (n: number) => String(n).padStart(2, "0");

/** 생년월일·시각이 글로 새는 모양들 */
function birthStrings(input: GoldenInput): string[] {
  const { year, month, day, hour, minute } = input;
  const strings = [
    `${year}-${pad(month)}-${pad(day)}`,
    `${year}.${pad(month)}.${pad(day)}`,
    `${year}년 ${month}월 ${day}일`,
    `${year}/${month}/${day}`,
  ];
  if (hour !== null && minute !== null) strings.push(`${pad(hour)}:${pad(minute)}`, `${hour}시 ${minute}분`);
  return strings;
}

async function runAll(reading: FullReading, concern: ConcernInput | null) {
  const board = buildStoryboard(reading, resolveConcern(concern).concern);
  if (!board) throw new Error("no storyboard");
  const calls: CheckCall[] = [];
  const provider = new FakeProvider([videoReply(board), ...Array.from({ length: 4 }, () => autoReply())]);
  const deps = { provider, check: fakeCheck(calls), budget: new CallBudget(10) };
  const video = await writeVideoScript(reading, concern, deps);
  const basic = await writeBookBasic(reading, concern, deps, { nickname: "하루" });
  const deep = await writeBookDeep(reading, concern, deps, basic, { video });
  return { provider, calls, video, basic, deep };
}

const text = (r: GenerateJsonRequest) => `${r.system}\n${r.prompt}`;

describe("privacy: what is sent to the AI", () => {
  it.each(SAMPLES)("never sends the birth date or time (golden input %i)", async (index) => {
    const { input, reading } = goldenReading(index);
    for (const concern of CONCERNS) {
      const { provider, video, basic, deep } = await runAll(reading, concern);
      expect([video.status, basic.status, deep.status]).toEqual(["done", "complete", "complete"]);
      for (const request of provider.requests) {
        for (const leak of birthStrings(input))
          expect(text(request), `${input.id} ${leak}`).not.toContain(leak);
        expect(text(request)).not.toMatch(/생년월일|태어난 시각:|양력|음력/u);
      }
    }
  });

  it("sends the concern text to basic calls only — never to the video or the deep part", async () => {
    const { reading } = goldenReading(17);
    const { provider, basic } = await runAll(reading, { kind: "money", text: CONCERN_TEXT });
    const basicCalls = basic.calls.length;
    const [videoRequest, ...rest] = provider.requests;
    const basicRequests = rest.slice(0, basicCalls);
    const deepRequests = rest.slice(basicCalls);
    expect(videoRequest?.prompt).not.toContain(CONCERN_TEXT);
    expect(videoRequest?.prompt).not.toContain("투자를 권하는데");
    expect(basicRequests.length).toBe(2);
    for (const request of basicRequests) expect(request.prompt).toContain(CONCERN_TEXT);
    expect(deepRequests.length).toBe(2);
    for (const request of deepRequests) expect(request.prompt).not.toContain(CONCERN_TEXT);
    // 별명은 책에만
    expect(videoRequest?.prompt).not.toContain("하루");
    for (const request of basicRequests) expect(request.prompt).toContain("'하루' 님");
  });

  it("keeps material free of hanja and chart labels", () => {
    for (const index of SAMPLES) {
      const { reading } = goldenReading(index);
      for (const concern of CONCERNS) {
        const { concern: state, text: concernText } = resolveConcern(concern);
        const plan = buildBookPlan(reading, state);
        for (const call of plan.calls) {
          const material = bookMaterial({ reading, plan, call, chapters: call.chapters, concernText });
          expect(material).not.toMatch(/\p{Script=Han}/u);
          expect(material).not.toMatch(/원국|용신|희신|기신|구신|한신|억부|조후|지장간|신강|신약|십신/u);
          expect(material).not.toMatch(/_/u);
        }
        const board = buildStoryboard(reading, state);
        if (board) expect(videoMaterial(board)).not.toMatch(/\p{Script=Han}/u);
      }
    }
  });
});

describe("plain words for a general reader (5단계 피드백)", () => {
  it("never sends '열 해' in material, and keeps solar term names out of the whole caption prompt", () => {
    for (const index of SAMPLES) {
      const { reading } = goldenReading(index);
      for (const concern of CONCERNS) {
        const { concern: state, text: concernText } = resolveConcern(concern);
        const plan = buildBookPlan(reading, state);
        for (const call of plan.calls) {
          const material = bookMaterial({ reading, plan, call, chapters: call.chapters, concernText });
          expect(material).not.toMatch(DECADE_WORD);
          // 절기 구간은 날짜를 먼저 쓰고 이름은 '무렵' 괄호 보조로만
          for (const w of windowFacts(reading)) {
            for (const line of material.split("\n").filter((l) => l.includes(w.name))) {
              expect(line).toMatch(/^- \d{1,2}월 \d{1,2}일부터 한 달\(/u);
            }
          }
        }
        const board = buildStoryboard(reading, state);
        if (!board) continue;
        // 자막 호출이 받는 글(재료·이미 보여 준 카드 문장)에는 '열 해'도 절기 이름도 없다. 지시문의 금지 안내는 빼고 본다.
        const material = videoMaterial(board);
        const shown = cardLines(reading, state);
        for (const text of [material, ...shown]) {
          expect(text).not.toMatch(DECADE_WORD);
          expect(text).not.toMatch(SOLAR_TERM);
        }
        const prompt = videoPrompt({ board, concern: state, material, shown, feedback: [] });
        for (const w of windowFacts(reading)) expect(prompt).not.toContain(w.name);
        // 지금의 대운 장면(P15): 재료에 '대운', 장면 계획 줄에 꼭 넣을 낱말 '대운'. 자막 재료에는 숫자가 없다.
        const decade = board.scenes.find((s) => s.id === "decade");
        if (!decade) throw new Error("decade scene");
        expect(material).toContain(`[${decade.id}]`);
        expect(decade.material.join(" ")).toContain("대운");
        expect(prompt).toMatch(/- decade\(.*꼭 넣을 낱말: 대운/u);
        expect(material).not.toMatch(/\p{Nd}/u);
        expect(prompt).toContain("자막에는 아라비아 숫자를 하나도 쓰지 않아요");
      }
    }
  });
});

describe("check context per call", () => {
  it.each(SAMPLES)(
    "builds allowed numbers from the plan and keeps material numbers inside them (golden input %i)",
    (index) => {
      const { reading } = goldenReading(index);
      for (const concern of CONCERNS) {
        const { concern: state, text: concernText } = resolveConcern(concern);
        const plan = buildBookPlan(reading, state);
        const concernNumbers = (concernText?.match(/\p{Nd}+/gu) ?? []).map(Number);
        for (const call of plan.calls) {
          const context = bookCheckContext({
            reading,
            concern: state,
            call,
            concernText,
            carry: { glossedTerms: ["정관"], actions: ["하루 한 번 산책해요"] },
            shown: ["카드 문장이에요."],
          });
          expect(context.mode).toBe("body");
          expect(context.allowedNumbers).toEqual(call.allowedNumbers);
          expect(context.concernKind).toBe(state?.kind ?? null);
          expect(context.concernText).toBe(call.sendsConcernText ? concernText : null);
          expect(context.glossedTerms).toEqual(["정관"]);
          expect(context.priorActions).toEqual(["카드 문장이에요.", "하루 한 번 산책해요"]);
          // 재료의 아라비아 숫자는 이 호출의 허용 숫자(+보낸 고민 글의 숫자)뿐이다(W07)
          const material = bookMaterial({ reading, plan, call, chapters: call.chapters, concernText });
          const allowed = new Set([...call.allowedNumbers, ...(call.sendsConcernText ? concernNumbers : [])]);
          for (const run of material.match(/\p{Nd}+/gu) ?? []) {
            expect(allowed.has(Number(run)), `${reading.story.id} call ${call.call}: ${run}`).toBe(true);
          }
        }
        const board = buildStoryboard(reading, state);
        if (!board) continue;
        const video = videoCheckContext(reading, state, board);
        expect(video).toMatchObject({
          mode: "caption",
          allowedNumbers: [],
          concernText: null,
        });
        expect(video.glossedTerms).toEqual([]);
      }
    },
  );

  it("includes the current decade, this and next year and the three window dates in every body call", () => {
    const { reading } = goldenReading(3);
    const plan = buildBookPlan(reading, null);
    const { luck } = reading;
    for (const call of plan.calls) {
      expect(call.allowedNumbers).toEqual(expect.arrayContaining([10, luck.annualYear, luck.annualYear + 1]));
      if (luck.currentDecade) {
        expect(call.allowedNumbers).toContain(Number(luck.currentDecade.transitionDate.slice(0, 4)));
        expect(call.allowedNumbers).toContain(luck.currentDecade.startAge);
      }
    }
    const deep2 = plan.calls.at(-1);
    for (const year of plan.newDecade.years) expect(deep2?.allowedNumbers).toContain(year);
  });

  it("passes the computed structure and climate values for W08", () => {
    const { reading } = goldenReading(5);
    const values = computedValues(reading);
    expect(values.structureName).toBe(reading.story.structure.name);
    expect(values.climatePrimary).toBe(
      `${ganzhiKo(reading.story.season.primaryStem)}${reading.story.season.primaryElement}`,
    );
    expect(values.climatePrimary).toMatch(/^[가-힣]{2}$/u);
  });

  it("carries glossed terms and actions from call to call in the order the chapters were written", async () => {
    const { reading } = goldenReading(3);
    const calls: CheckCall[] = [];
    const reply = autoReply((path, value) => {
      const where = path.join(".");
      if (where === "intro.paragraphs.0") return `편인(偏印)은 남다르게 궁리하는 힘이에요. ${value}`;
      if (where === "months.paragraphs.0")
        return `정관(正官)은 바른 규칙이에요. 편인(偏印)도 다시 나와요. ${value}`;
      return value;
    });
    const provider = new FakeProvider([reply, autoReply()]);
    const basic = await writeBookBasic(
      reading,
      { kind: "work" },
      { provider, check: fakeCheck(calls), budget: new CallBudget(5) },
    );
    expect(basic.carry.glossedTerms).toEqual(["편인", "정관"]);
    const monthsFirst = calls.find((c) => c.text.startsWith("정관(正官)"));
    expect(monthsFirst?.context.glossedTerms).toEqual(["편인"]);
    const secondCall = calls.find((c) => c.text.startsWith("years 장"));
    expect(secondCall?.context.glossedTerms).toEqual(["편인", "정관"]);
    expect(provider.requests[1]?.prompt).toContain("- 편인\n- 정관");
  });
});
