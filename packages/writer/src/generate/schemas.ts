// 호출마다의 JSON 계약(zod). design.md 4장(영상), 5.1·5.2(책 장 칸), 03 P01(모든 칸 required, id는 enum).
// 길이·장면 순서·줄 수처럼 스키마로 다 못 거는 조건은 생성기가 따로 본다(structure 검사).
import {
  type BookPlan,
  type ChapterId,
  type FullReading,
  type SceneId,
  type Storyboard,
  windowFacts,
} from "@paseo/content";
import { z } from "zod";

const text = z.string().min(1);
const actionPair = { doOne: text, stopCondition: text };

// ── 숏폼 ─────────────────────────────────────────────────────

/** `{ scenes: [{ id: enum(이 영상의 장면 id), lines: string[1..2] }] }` — 장면 수만큼. */
export function videoResponseSchema(board: Storyboard) {
  const ids = board.scenes.map((s) => s.id);
  const [first, ...rest] = ids;
  if (first === undefined) throw new Error("storyboard has no scenes");
  return z.object({
    scenes: z
      .array(z.object({ id: z.enum([first, ...rest]), lines: z.array(z.string()).min(1).max(2) }))
      .length(ids.length),
  });
}

export type VideoResponse = z.infer<ReturnType<typeof videoResponseSchema>>;

/** 장면 고치기(2번째 시도): 다시 쓸 장면만 `{ scenes: [{ id: enum(그 장면들), lines }] }`, 장면 수만큼. */
export function videoRepairSchema(ids: readonly SceneId[]) {
  const [first, ...rest] = ids;
  if (first === undefined) throw new Error("video repair: no scenes");
  return z.object({
    scenes: z
      .array(z.object({ id: z.enum([first, ...rest]), lines: z.array(z.string()).min(1).max(2) }))
      .length(ids.length),
  });
}

// ── 책 ──────────────────────────────────────────────────────

function nonEmptyEnum<T extends string | number>(values: readonly T[], what: string): [T, ...T[]] {
  const [first, ...rest] = values;
  if (first === undefined) throw new Error(`book schema: no ${what}`);
  return [first, ...rest];
}

/** 장마다 문단과 따로 받는 칸. 계획(BookPlan)과 계산값으로 개수·enum을 정한다. */
function fieldShape(id: ChapterId, plan: BookPlan, reading: FullReading): Record<string, z.ZodType> {
  switch (id) {
    case "intro":
      return {};
    case "question":
      return { choice: text, doOne: text, stopCondition: text, flipCondition: text, doNot: text };
    case "months": {
      const terms = windowFacts(reading).map((w) => w.name);
      return {
        windows: z
          .array(z.object({ term: z.enum(nonEmptyEnum(terms, "window")), ...actionPair }))
          .length(terms.length),
      };
    }
    case "years": {
      const year = reading.luck.annualYear;
      return { years: z.array(z.object({ year: z.literal([year, year + 1]), ...actionPair })).length(2) };
    }
    case "theme":
      return { doOne: text, doNot: text, flipCondition: text };
    case "contrast-life":
      return { asIs: text, growing: text, doOne: text };
    case "contrast-times": {
      const { mode } = plan.contrast;
      if (mode === "neither") return { steady: z.object(actionPair) };
      return {
        ...(plan.contrast.hardship ? { hardship: z.object(actionPair) } : {}),
        ...(plan.contrast.peace ? { peace: z.object(actionPair) } : {}),
        ...(mode !== "both" ? { now: z.object({ doOne: text }) } : {}),
      };
    }
    case "new-decade": {
      const { keyYears } = plan.newDecade;
      return {
        stance: text,
        keyYears: z
          .array(z.object({ year: z.literal(nonEmptyEnum(keyYears, "key year")), doOne: text }))
          .length(keyYears.length),
        segments: z.array(z.object({ keep: text })).length(3),
      };
    }
    case "classics":
      return plan.chapters.find((c) => c.id === "classics")?.fields.includes("flipCondition")
        ? { flipCondition: text }
        : {};
    case "ritual":
      return { rituals: z.array(z.object({ when: text, doOne: text })).length(3) };
  }
}

/** 장 하나: 공통 칸(title·paragraphs·evidenceIds) + 장 칸. */
export function chapterSchema(id: ChapterId, plan: BookPlan, reading: FullReading) {
  return z.object({
    title: text,
    paragraphs: z.array(z.string()).min(2).max(10),
    evidenceIds: z
      .array(z.enum(nonEmptyEnum(plan.evidenceIds, "evidence id")))
      .min(1)
      .max(6),
    ...fieldShape(id, plan, reading),
  });
}

/** 호출 하나: `{ [장 id]: 장 }` — 이 호출(또는 다시 쓰는 장)의 장만, 모두 required. */
export function bookCallSchema(chapters: readonly ChapterId[], plan: BookPlan, reading: FullReading) {
  return z.object(Object.fromEntries(chapters.map((id) => [id, chapterSchema(id, plan, reading)])));
}
