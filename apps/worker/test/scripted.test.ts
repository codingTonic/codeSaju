// WRITER_PROVIDER=fake 대본 공급자: 여러 정답 입력 × 고민 종류에서 영상 자막·책 기본편·심화편이 실제 글쓰기 검사를
// 첫 시도에 통과하는지, 같은 풀이면 같은 글이 나오는지, 풀이 예산(10) 안에서 끝나는지 본다.
import { computeReading } from "@paseo/content";
import { readGolden, readInputs } from "@paseo/golden";
import {
  CallBudget,
  type ConcernInput,
  checkText,
  READING_BUDGET,
  writeBookBasic,
  writeBookDeep,
  writeVideoScript,
} from "@paseo/writer";
import { describe, expect, it } from "vitest";
import { providerFactoryFromEnv } from "../src/ai/provider.ts";
import { sceneCaption, scriptedProvider, sentence } from "../src/ai/scripted.ts";

const rejected = new Set(
  readGolden<{ id: string; error?: string }>("story")
    .filter((row) => row.error)
    .map((row) => row.id),
);
const inputs = readInputs().filter((input) => !rejected.has(input.id));
const CONCERNS: (ConcernInput | null)[] = [
  null,
  { kind: "love", text: "요즘 연락이 뜸해져서 마음이 쓰여요" },
  { kind: "money" },
  { kind: "work", text: "이직을 할지 말지 고민이 많아요" },
  { kind: "people" },
  { kind: "other", text: "앞으로 무엇을 하면 좋을지 모르겠어요" },
];

async function writeAll(index: number, concern: ConcernInput | null) {
  const input = inputs[index % inputs.length];
  if (!input) throw new Error("no input");
  const reading = computeReading(input, "2026-11-29", input.id);
  const budget = new CallBudget(READING_BUDGET);
  const deps = () => ({ provider: scriptedProvider(reading, concern), check: checkText, budget });
  const video = await writeVideoScript(reading, concern, deps());
  const basic = await writeBookBasic(reading, concern, deps(), { nickname: "하루" });
  const deep =
    basic.status === "complete"
      ? await writeBookDeep(reading, concern, deps(), basic, { nickname: "하루", video })
      : null;
  return { video, basic, deep, budget };
}

describe("scripted provider (WRITER_PROVIDER=fake)", () => {
  it("passes the real writing check on the first attempt for many readings and concerns", async () => {
    for (let k = 0; k < 24; k++) {
      const { video, basic, deep, budget } = await writeAll(k * 97, CONCERNS[k % CONCERNS.length] ?? null);
      expect(video.status === "done" || video.status === "unavailable").toBe(true);
      if (video.status === "done") expect(video.call.attempts).toHaveLength(1);
      expect(basic.status).toBe("complete");
      expect(deep?.status).toBe("complete");
      for (const call of [...basic.calls, ...(deep?.calls ?? [])])
        expect(call.attempts.length).toBeLessThanOrEqual(1);
      expect(budget.spent).toBeLessThanOrEqual(READING_BUDGET);
    }
  }, 120_000);

  it("is deterministic", async () => {
    const a = await writeAll(5, CONCERNS[1] ?? null);
    const b = await writeAll(5, CONCERNS[1] ?? null);
    expect(b.video.script).toEqual(a.video.script);
    expect(b.basic.chapters).toEqual(a.basic.chapters);
  });

  it("never repeats a sentence within the first 900", () => {
    const all = Array.from({ length: 900 }, (_, i) => sentence(i));
    expect(new Set(all).size).toBe(900);
  });

  it("puts every required word into the caption and keeps line limits", async () => {
    const { video } = await writeAll(11, CONCERNS[3] ?? null);
    for (const scene of video.storyboard?.scenes ?? []) {
      const lines = sceneCaption(scene);
      const joined = lines.join(" ");
      for (const word of scene.caption.mustInclude) expect(joined).toContain(word);
      for (const line of lines) {
        expect([...line].length).toBeGreaterThanOrEqual(scene.caption.lineChars[0]);
        expect([...line].length).toBeLessThanOrEqual(scene.caption.lineChars[1]);
      }
    }
  });

  it("is chosen only by WRITER_PROVIDER=fake; Gemini needs a key", () => {
    const reading = computeReading(inputs[0] ?? (undefined as never), "2026-11-29", "x");
    expect(providerFactoryFromEnv({ WRITER_PROVIDER: "fake" })(reading, null)?.name).toBe("fake");
    expect(providerFactoryFromEnv({})(reading, null)).toBeNull();
    expect(providerFactoryFromEnv({ GEMINI_API_KEY: "test-key" })(reading, null)?.name).toBe("gemini");
  });
});
