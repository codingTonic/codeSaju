// 영상 B(P23) 단위 검사: 책 문장 뽑기·해시, 자막 원문 뒷받침 검증, 겹침, 시간 맞추기, 요청 글.
import { buildBookPlan } from "@paseo/content";
import { describe, expect, it } from "vitest";
import { checkText } from "../src/check/index.ts";
import type { CheckContext } from "../src/check/types.ts";
import { CallBudget } from "../src/generate/budget.ts";
import { FakeProvider } from "../src/generate/fake-provider.ts";
import { computedValues } from "../src/generate/material.ts";
import type { GenerateJsonRequest } from "../src/generate/provider.ts";
import type { BookPartResult } from "../src/generate/types.ts";
import {
  bookFocus,
  bookSource,
  checkScene,
  duplicateOf,
  fitTiming,
  planScenes,
  refLabel,
  STORY_THINKING,
  stem,
  storyPrompt,
  storyResponseSchema,
  totalSeconds,
  writeBookStory,
} from "../src/story/index.ts";
import type { PlannedScene, SourceSentence } from "../src/story/types.ts";
import { goldenReading } from "./generate-helpers.ts";

function book(paragraphs: string[], fields: Record<string, unknown> = {}): BookPartResult {
  return {
    part: "basic",
    status: "complete",
    chapters: [
      {
        id: "question",
        status: "done",
        content: { id: "question", title: "질문", paragraphs, fields, evidenceIds: [] },
      },
      { id: "self", status: "failed", content: null },
    ],
  } as unknown as BookPartResult;
}

const source = (text: string): SourceSentence => ({
  ref: { part: "basic", chapter: "question", where: "paragraph", at: 0, sentence: 0 },
  text,
  lead: true,
  field: null,
  actionKind: null,
  year: null,
});

const { reading } = goldenReading(0);
const context: CheckContext = {
  mode: "caption",
  allowedNumbers: [],
  concernKind: null,
  concernText: null,
  glossedTerms: [],
  computed: computedValues(reading),
  priorActions: [],
};

describe("bookSource", () => {
  it("splits finished chapters into sentences and fields with locations, skipping unfinished ones", () => {
    const result = bookSource([
      {
        part: "basic",
        result: book(["첫 문장이에요. 두 번째 문장은 2028년 이야기예요."], {
          doOne: "아침마다 십 분 걷기를 해 보세요.",
          stop: "멈춤 칸은 영상에 쓰지 않아요.",
        }),
      },
    ]);
    expect(result.parts).toEqual(["basic"]);
    expect(result.chapters).toEqual(["question"]);
    expect(result.sentences.map((s) => s.text)).toEqual([
      "첫 문장이에요.",
      "두 번째 문장은 2028년 이야기예요.",
      "아침마다 십 분 걷기를 해 보세요.",
    ]);
    expect(result.sentences[0]?.lead).toBe(true);
    expect(result.sentences[1]?.year).toBe(2028);
    expect(refLabel(result.sentences[1]?.ref ?? source("x").ref)).toBe("basic/question ¶0-1");
    expect(refLabel(result.sentences[2]?.ref ?? source("x").ref)).toBe("basic/question doOne");
  });

  it("gives the same hash for the same book and a different one when the book changes", () => {
    const a = bookSource([{ part: "basic", result: book(["같은 책이에요."]) }]);
    const b = bookSource([{ part: "basic", result: book(["같은 책이에요."]) }]);
    const c = bookSource([{ part: "basic", result: book(["바뀐 책이에요."]) }]);
    expect(a.bookHash).toBe(b.bookHash);
    expect(a.bookHash).toMatch(/^[0-9a-f]{32}$/);
    expect(c.bookHash).not.toBe(a.bookHash);
  });
});

describe("checkScene", () => {
  const origin = [source("당신은 사람들 사이에서 길을 내는 힘이 있어요. 서두르지 않고 한 걸음씩 가면 돼요.")];

  it("accepts a caption made from the source's own words", () => {
    const result = checkScene(
      { id: "s1", lines: ["사람들 사이에서 길을 내요", "한 걸음씩 가면 돼요"], emphasis: "길" },
      origin,
      checkText,
      context,
    );
    expect(result.problems).toEqual([]);
    expect(result.ok).toBe(true);
    expect(result.support).toBeGreaterThanOrEqual(0.7);
  });

  it("rejects judgments, events and timing that the source does not say", () => {
    const added = checkScene(
      { id: "s1", lines: ["내년에는 승진할 기회가 와요"], emphasis: null },
      origin,
      checkText,
      context,
    );
    expect(added.ok).toBe(false);
    expect(added.unsupported).toEqual(expect.arrayContaining(["내년", "승진", "기회"]));
  });

  it("checks line count, line length, total length and the emphasis word", () => {
    const long = checkScene(
      {
        id: "s1",
        lines: ["짧아요", "사람들 사이에서 길을 내는 힘이 있어요 정말로", "셋째 줄이에요"],
        emphasis: "없는말",
      },
      origin,
      checkText,
      context,
    );
    expect(long.ok).toBe(false);
    expect(long.problems.join(" ")).toContain("1~2줄");
    expect(long.problems.join(" ")).toContain("6~20자");
    expect(long.problems.join(" ")).toContain("강조 낱말");
  });
});

describe("helpers", () => {
  it("strips particles and endings but keeps short stems", () => {
    expect(stem("사람들에게")).toBe("사람들");
    expect(stem("길을")).toBe("길을"); // 두 글자 아래로는 줄이지 않는다
    expect(stem("걸어요")).toBe("걸어");
  });

  it("flags near-duplicate captions only", () => {
    expect(duplicateOf("한 걸음씩 가면 돼요", ["한 걸음씩 가면 돼요!"])).toBe(true);
    expect(duplicateOf("한 걸음씩 가면 돼요", ["쉬는 시간도 길의 일부예요"])).toBe(false);
  });
});

describe("fitTiming", () => {
  const scene = (id: string, optional: boolean, role: PlannedScene["role"] = "focus") => ({
    id,
    role,
    visual: "path" as const,
    lines: ["사람들 사이에서 길을 내요", "한 걸음씩 가면 돼요"],
    optional,
  });

  it("fits about a minute, dropping optional scenes from the back when too long", () => {
    const scenes = [
      scene("hook", false, "hook"),
      ...Array.from({ length: 8 }, (_, i) => scene(`f${i}`, i >= 4)),
      scene("closing", false, "closing"),
    ];
    const { seconds, dropped } = fitTiming(scenes);
    const total = totalSeconds([...seconds.values()]);
    expect(total).toBeLessThanOrEqual(62);
    expect(dropped.length).toBeGreaterThan(0);
    expect(seconds.has("hook")).toBe(true);
    expect(seconds.has("closing")).toBe(true);
  });

  it("stretches viewing time when the captions are short, within each scene's limit", () => {
    const scenes = Array.from({ length: 7 }, (_, i) => scene(`s${i}`, false));
    const { seconds } = fitTiming(scenes);
    const total = totalSeconds([...seconds.values()]);
    expect(total).toBeGreaterThanOrEqual(54);
    for (const t of seconds.values()) expect(t).toBeLessThanOrEqual(10.5);
  });
});

describe("storyPrompt", () => {
  it("lists only the chosen source sentences per scene and asks for JSON in a fixed shape", () => {
    const planned = {
      id: "hook",
      role: "hook",
      visual: "intro",
      sources: [source("당신은 사람들 사이에서 길을 내는 힘이 있어요.")],
    } as unknown as PlannedScene;
    const prompt = storyPrompt([planned]);
    expect(prompt).toContain("## hook(");
    expect(prompt).toContain("- 원문: 당신은 사람들 사이에서 길을 내는 힘이 있어요.");
    const schema = storyResponseSchema(["hook"]);
    expect(schema.safeParse({ scenes: [{ id: "hook", lines: ["한 줄"], emphasis: "" }] }).success).toBe(true);
    expect(schema.safeParse({ scenes: [{ id: "other", lines: ["한 줄"], emphasis: "" }] }).success).toBe(
      false,
    );
  });
});

describe("caption rules added after the first Gemini run (P23)", () => {
  it("asks for plain words instead of saju terms even when the source has them", () => {
    const origin = [source("새로 시작하는 대운(큰 흐름)은 배우며 도움을 받는 일에 보탬이 되는 시절이에요.")];
    const result = checkScene(
      { id: "s1", lines: ["새로 시작하는 대운은", "배우며 도움을 받아요"], emphasis: null },
      origin,
      checkText,
      context,
    );
    expect(result.problems.join(" ")).toContain("명리 용어(대운)");
  });

  it("treats captions repeating most of the same content words as duplicates", () => {
    // 글자 순서는 달라도 내용어(차분·배움·쌓아)가 같다
    expect(duplicateOf("배움을 차분하게 쌓아 가요", ["차분하게 배움을 쌓아 보세요"])).toBe(true);
    expect(duplicateOf("배움을 차분하게 쌓아 가요", ["쉬는 시간도 길의 일부예요"])).toBe(false);
  });

  it("prefers reflective tail sentences for closing and keeps a contextual plate when a year repeats", () => {
    const basic: BookPartResult = {
      part: "basic",
      status: "complete",
      chapters: [
        {
          id: "intro",
          status: "done",
          content: {
            id: "intro",
            title: "들어가며",
            paragraphs: [
              "타고난 성품은 차분하게 길을 열어 가는 결을 지니고 있어요.",
              "자기 중심을 지킬 때 하루가 한결 단단해져요.",
            ],
            fields: {},
            evidenceIds: [],
          },
        },
        {
          id: "years",
          status: "done",
          content: {
            id: "years",
            title: "해의 흐름",
            paragraphs: [
              "지금 2026년은 먼저 숨을 고르며 일의 자리를 다지는 때예요.",
              "2026년 새로운 10년의 큰 흐름이 천천히 막을 올려요.",
            ],
            fields: { years: [{ year: 2026, doOne: "아침마다 작은 일정 하나를 적어 보세요." }] },
            evidenceIds: [],
          },
        },
        {
          id: "ritual",
          status: "done",
          content: {
            id: "ritual",
            title: "작은 의식",
            paragraphs: [
              "매일 아침 하루 걸음을 천천히 적어 보세요.",
              "스스로 지켜 낸 오늘의 중심이 앞으로의 빛이 돼요.",
            ],
            fields: {},
            evidenceIds: [],
          },
        },
      ],
    } as unknown as BookPartResult;
    const src = bookSource([{ part: "basic", result: basic }]);
    const focus = bookFocus(src, null);
    const plan = buildBookPlan(reading, null);
    const { scenes } = planScenes(reading, plan, src, focus);
    const closing = scenes.find((s) => s.role === "closing");
    expect(closing?.sources[0]?.text).toBe("스스로 지켜 낸 오늘의 중심이 앞으로의 빛이 돼요.");
    const change = scenes.find((s) => s.role === "change");
    expect(change?.plate).toBe("2026년 · 새 흐름");
  });

  it("uses low thinking on the first attempt and medium thinking on repair", async () => {
    const basic: BookPartResult = {
      part: "basic",
      status: "complete",
      chapters: [
        {
          id: "intro",
          status: "done",
          content: {
            id: "intro",
            title: "들어가며",
            paragraphs: [
              "타고난 성품은 차분하게 길을 열어 가는 결을 지니고 있어요.",
              "자기 중심을 지킬 때 하루가 한결 단단해져요.",
            ],
            fields: {},
            evidenceIds: [],
          },
        },
        {
          id: "years",
          status: "done",
          content: {
            id: "years",
            title: "해의 흐름",
            paragraphs: [
              "지금 2026년은 먼저 숨을 고르며 일의 자리를 다지는 때예요.",
              "2027년 새로운 10년의 큰 흐름이 천천히 막을 올려요.",
            ],
            fields: { years: [{ year: 2026, doOne: "아침마다 작은 일정 하나를 적어 보세요." }] },
            evidenceIds: [],
          },
        },
        {
          id: "ritual",
          status: "done",
          content: {
            id: "ritual",
            title: "작은 의식",
            paragraphs: ["스스로 지켜 낸 오늘의 중심이 앞으로의 빛이 돼요."],
            fields: {},
            evidenceIds: [],
          },
        },
      ],
    } as unknown as BookPartResult;
    const seenThinking: (GenerateJsonRequest["thinking"] | undefined)[] = [];
    const provider = new FakeProvider([
      (req) => {
        seenThinking.push(req.thinking);
        const ids = ((
          req.schema.properties as Record<string, { items?: { properties?: { id?: { enum?: string[] } } } }>
        ).scenes?.items?.properties?.id?.enum ?? []) as string[];
        // 일부러 첫 장면을 너무 짧게(4자) 보내 2차 고치기(repair)를 유발한다
        return {
          json: {
            scenes: ids.map((id) => ({ id, lines: ["짧아요"], emphasis: "" })),
          },
        };
      },
      (req) => {
        seenThinking.push(req.thinking);
        const ids = ((
          req.schema.properties as Record<string, { items?: { properties?: { id?: { enum?: string[] } } } }>
        ).scenes?.items?.properties?.id?.enum ?? []) as string[];
        return {
          json: {
            scenes: ids.map((id) => ({ id, lines: ["차분하게 길을 열어 가요"], emphasis: "" })),
          },
        };
      },
    ]);
    await writeBookStory(
      { reading, concern: null, bookId: "test-book", parts: [{ part: "basic", result: basic }] },
      { provider, check: checkText, budget: new CallBudget(4) },
    );
    expect(seenThinking).toEqual([STORY_THINKING.write, STORY_THINKING.repair]);
    expect(seenThinking).toEqual(["low", "medium"]);
  });
});
