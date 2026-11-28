// 공급자 층: Gemini 오류 분류·기다림·대체 모델(가짜 클라이언트 — 네트워크 없음), 스키마 변환, 가짜 공급자.

import { ApiError, type GenerateContentParameters, GenerateContentResponse } from "@google/genai";
import { buildBookPlan, buildStoryboard } from "@paseo/content";
import { describe, expect, it } from "vitest";
import {
  bookCallSchema,
  FakeProvider,
  type GeminiClient,
  GeminiProvider,
  geminiProviderFromEnv,
  ProviderError,
  parseJsonText,
  toProviderSchema,
  videoResponseSchema,
} from "../src/generate/index.ts";
import { goldenReading } from "./generate-helpers.ts";

function response(text: string, finishReason = "STOP"): GenerateContentResponse {
  const r = new GenerateContentResponse();
  r.candidates = [{ content: { parts: [{ text }], role: "model" }, finishReason: finishReason as never }];
  r.usageMetadata = { promptTokenCount: 11, candidatesTokenCount: 7, thoughtsTokenCount: 3 };
  return r;
}

type Step = GenerateContentResponse | Error;

function client(steps: Step[]) {
  const seen: GenerateContentParameters[] = [];
  const fake: GeminiClient = {
    models: {
      async generateContent(params) {
        seen.push(params);
        const step = steps.shift();
        if (!step) throw new Error("no step");
        if (step instanceof Error) throw step;
        return step;
      },
    },
  };
  return { fake, seen };
}

const api = (status: number, body: unknown = { error: { code: status } }) =>
  new ApiError({ status, message: JSON.stringify(body) });

const REQUEST = { system: "시스템", prompt: "요청", schema: { type: "object" } };

function provider(steps: Step[], fallbackModels: string[] = []) {
  const { fake, seen } = client(steps);
  const waits: number[] = [];
  const p = new GeminiProvider({
    apiKey: "test-key",
    model: "main-model",
    fallbackModels,
    client: fake,
    sleep: async (ms) => {
      waits.push(ms);
    },
  });
  return { p, seen, waits };
}

describe("GeminiProvider", () => {
  it("asks for JSON with the response schema, the system instruction and store: false", async () => {
    const { p, seen } = provider([response('{"ok": true}')]);
    const result = await p.generateJson(REQUEST);
    expect(result).toEqual({
      json: { ok: true },
      model: "main-model",
      usage: { inputTokens: 11, outputTokens: 7, thinkingTokens: 3 },
    });
    const config = seen[0]?.config;
    expect(seen[0]?.model).toBe("main-model");
    expect(seen[0]?.contents).toBe("요청");
    expect(config?.systemInstruction).toBe("시스템");
    expect(config?.responseMimeType).toBe("application/json");
    expect(config?.responseJsonSchema).toEqual({ type: "object" });
    expect(config?.store).toBe(false);
    expect(config?.maxOutputTokens).toBe(14_000);
    expect(config?.thinkingConfig).toBeUndefined();
  });

  it("limits thinking with thinkingConfig.thinkingLevel only when the request asks for it", async () => {
    const { p, seen } = provider([response('{"ok": true}'), response('{"ok": true}')]);
    await p.generateJson({ ...REQUEST, thinking: "low" });
    await p.generateJson({ ...REQUEST, thinking: "minimal" });
    expect(seen[0]?.config?.thinkingConfig).toEqual({ thinkingLevel: "LOW" });
    expect(seen[1]?.config?.thinkingConfig).toEqual({ thinkingLevel: "MINIMAL" });
  });

  it("waits for the RetryInfo delay (clamped to 2~60 s) on 429 and retries the last model up to three times", async () => {
    const limited = api(429, { error: { details: [{ retryDelay: "17s" }] } });
    const { p, waits } = provider([
      limited,
      api(503),
      api(429, { error: { details: [{ retryDelay: "600s" }] } }),
      response("{}"),
    ]);
    await expect(p.generateJson(REQUEST)).resolves.toMatchObject({ json: {} });
    expect(waits).toEqual([17_000, 20_000, 60_000]);

    const busy = provider([api(503), api(503), api(503), api(503)]);
    const error = await busy.p.generateJson(REQUEST).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ProviderError);
    expect((error as ProviderError).kind).toBe("busy");
    expect((error as ProviderError).halts).toBe(true);
    expect(busy.waits).toHaveLength(3);
  });

  it("moves to the next model on 404 and on busy when a fallback exists", async () => {
    const { p, seen, waits } = provider([api(404), api(429), response('{"a": 1}')], ["second", "third"]);
    const result = await p.generateJson(REQUEST);
    expect(seen.map((s) => s.model)).toEqual(["main-model", "second", "third"]);
    expect(result.model).toBe("third");
    expect(waits).toEqual([]);
  });

  it("classifies daily quota as exhausted, 401/403 as refused and other 4xx as rejected", async () => {
    const kinds = async (step: Step) => {
      const { p } = provider([step], ["second"]);
      const error = (await p.generateJson(REQUEST).catch((e: unknown) => e)) as ProviderError;
      return [error.kind, error.halts];
    };
    const daily = api(429, {
      error: { details: [{ violations: [{ quotaId: "GenerateRequestsPerDayPerProject" }] }] },
    });
    expect(await kinds(daily)).toEqual(["exhausted", true]);
    expect(await kinds(api(401))).toEqual(["refused", true]);
    expect(await kinds(api(403))).toEqual(["refused", true]);
    expect(await kinds(api(400))).toEqual(["rejected", false]);
  });

  it("treats unreadable or truncated output as bad-output (that request only)", async () => {
    for (const step of [response("그냥 글이에요"), response('{"a":', "MAX_TOKENS"), response("")]) {
      const { p } = provider([step]);
      const error = (await p.generateJson(REQUEST).catch((e: unknown) => e)) as ProviderError;
      expect(error.kind).toBe("bad-output");
      expect(error.halts).toBe(false);
    }
  });

  it("waits a fixed five seconds after a transport error", async () => {
    const { p, waits } = provider([new TypeError("fetch failed"), response("{}")]);
    await p.generateJson(REQUEST);
    expect(waits).toEqual([5_000]);
  });

  it("is built from the environment only when a key is set", () => {
    expect(geminiProviderFromEnv({})).toBeNull();
    expect(geminiProviderFromEnv({ GEMINI_API_KEY: "  " })).toBeNull();
    const p = geminiProviderFromEnv({
      GEMINI_API_KEY: "k",
      GEMINI_MODEL: "model-a",
      GEMINI_FALLBACK_MODELS: "model-b, model-a ,,model-c",
    });
    expect(p?.model).toBe("model-a");
    expect(p?.fallbackModels).toEqual(["model-b", "model-c"]);
  });
});

describe("JSON handling", () => {
  it("strips a ```json fence and rejects non-JSON text", () => {
    expect(parseJsonText('```json\n{"a": 1}\n```', "m")).toEqual({ a: 1 });
    expect(() => parseJsonText("not json", "m")).toThrow(ProviderError);
  });

  it("emits only the JSON Schema keys Gemini accepts, keeping enums, required and additionalProperties", () => {
    const { reading } = goldenReading(3);
    const plan = buildBookPlan(reading, { kind: "love", hasText: true });
    const schema = toProviderSchema(bookCallSchema(["intro", "question"], plan, reading));
    const text = JSON.stringify(schema);
    expect(text).not.toContain("$schema");
    expect(text).not.toContain("minLength");
    expect(schema.required).toEqual(["intro", "question"]);
    expect(schema.additionalProperties).toBe(false);
    const question = (schema.properties as Record<string, Record<string, unknown>>).question;
    expect(question?.required).toEqual([
      "title",
      "paragraphs",
      "evidenceIds",
      "choice",
      "doOne",
      "stopCondition",
      "flipCondition",
      "doNot",
    ]);
    const evidence = (question?.properties ?? {}) as Record<string, { items: { enum: string[] } }>;
    expect(evidence.evidenceIds?.items.enum).toEqual(plan.evidenceIds);

    const board = buildStoryboard(reading, null);
    if (!board) throw new Error("no storyboard");
    const video = JSON.stringify(toProviderSchema(videoResponseSchema(board)));
    for (const scene of board.scenes) expect(video).toContain(`"${scene.id}"`);
  });

  it("FakeProvider replays scripted replies in order and records requests", async () => {
    const fake = new FakeProvider([{ json: { a: 1 } }, { text: "{}" }, { error: "busy" }]);
    await expect(fake.generateJson(REQUEST)).resolves.toMatchObject({ json: { a: 1 } });
    await expect(fake.generateJson(REQUEST)).resolves.toMatchObject({ json: {} });
    await expect(fake.generateJson(REQUEST)).rejects.toMatchObject({ kind: "busy" });
    await expect(fake.generateJson(REQUEST)).rejects.toThrow(/no scripted reply/);
    expect(fake.requests).toHaveLength(4);
  });
});
