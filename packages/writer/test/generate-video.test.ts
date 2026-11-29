import { buildStoryboard, type Storyboard } from "@paseo/content";
import { describe, expect, it } from "vitest";
import {
  type AttemptTrace,
  CallBudget,
  FakeProvider,
  type FakeReply,
  writeVideoScript,
} from "../src/generate/index.ts";
import { captionAim } from "../src/generate/prompts.ts";
import { type CheckCall, fakeCheck, goldenReading, videoReply } from "./generate-helpers.ts";

const { reading } = goldenReading(0);
const CONCERN_TEXT = "회사 동료 김민수와 3번 다투고 나서 마음이 무거워요. 이직을 해야 할까요?";

function setup(
  replies: (board: Storyboard) => FakeReply[],
  concern: Parameters<typeof writeVideoScript>[1] = null,
) {
  const board = buildStoryboard(reading, concern ? { kind: concern.kind, hasText: false } : null);
  if (!board) throw new Error("no storyboard");
  const provider = new FakeProvider(replies(board));
  const calls: CheckCall[] = [];
  const budget = new CallBudget(10);
  return { board, provider, calls, budget, deps: { provider, check: fakeCheck(calls), budget } };
}

describe("writeVideoScript", () => {
  it("writes captions for every planned scene in one call (no concern)", async () => {
    const { board, provider, budget, deps, calls } = setup((b) => [videoReply(b)]);
    const result = await writeVideoScript(reading, null, deps);
    expect(result.status).toBe("done");
    expect(result.script?.scenes.map((s) => s.id)).toEqual(board.scenes.map((s) => s.id));
    expect(result.script?.title).toBe(result.script?.scenes[0]?.lines[0]);
    expect(result.script?.closing).toBe(result.script?.scenes.at(-1)?.lines.join(" "));
    expect(provider.requests).toHaveLength(1);
    expect(budget.spent).toBe(1);
    // 자막 모드 검사: 줄마다 한 번, 허용 숫자 없음(P15), 장면의 '대운' 규칙을 줄마다 넘긴다
    expect(calls).toHaveLength(result.script?.scenes.reduce((n, s) => n + s.lines.length, 0) ?? -1);
    expect(calls[0]?.context.mode).toBe("caption");
    expect(calls[0]?.context.allowedNumbers).toEqual([]);
    expect(calls.map((c) => c.context.decade)).toEqual(
      board.scenes.flatMap((s) =>
        (result.script?.scenes.find((x) => x.id === s.id)?.lines ?? []).map(() => s.caption.decade),
      ),
    );
    const prompt = provider.requests[0]?.prompt ?? "";
    expect(prompt).toContain("자막에는 아라비아 숫자를 하나도 쓰지 않아요");
    expect(prompt).not.toContain("자막에 써도 되는 연도");
    expect(prompt).not.toContain("직전 응답에서 고칠 점");
    expect(provider.requests[0]?.system).toContain("한자는 한 글자도 쓰지 않아요");
    // 줄당 겨냥 분량은 두 줄을 다 채워도 장면 합계 안에 든다(한 자 여유)
    for (const scene of board.scenes) {
      const [from, to] = captionAim(scene.caption.lineChars, {
        maxChars: scene.caption.maxChars,
        lines: scene.caption.lines[1],
      });
      expect((to + 1) * scene.caption.lines[1], scene.id).toBeLessThanOrEqual(scene.caption.maxChars);
      expect(from, scene.id).toBeLessThanOrEqual(to);
      expect(prompt, scene.id).toContain(`${scene.id}(${scene.name}, ${scene.seconds}초`);
    }
    const burden = board.scenes.find((scene) => scene.id === "burden");
    // 짐 장면은 7초(자막 합계 44자) — 6초(37자)에서 실측 초과가 잦아 늘렸다(2026-11-29)
    expect(prompt).toContain(`burden(${burden?.name}, 7초, 분위기 고비): 1~2줄`);
    expect(prompt).toContain("장면 합계 44자 이하");
  });

  it("uses only the concern kind: the concern text never reaches the prompt or the check context", async () => {
    const concern = { kind: "work" as const, text: CONCERN_TEXT };
    const { board, provider, deps, calls } = setup((b) => [videoReply(b)], concern);
    const result = await writeVideoScript(reading, concern, deps);
    expect(result.status).toBe("done");
    expect(board.scenes.map((s) => s.id)).toContain("concern");
    const prompt = provider.requests[0]?.prompt ?? "";
    expect(prompt).not.toContain(CONCERN_TEXT);
    expect(prompt).not.toContain("김민수");
    expect(prompt).toContain("고민 종류: 일");
    expect(prompt).toContain("퇴사·이직·승진·합격");
    // P20: 고민 장면은 태어난 달의 힘 × 고민 종류의 모양으로 — 종류만으로 쓸 수 있는 일반 조언은 막는다
    expect(prompt).toContain("고민 종류만으로 누구에게나 쓸 수 있는 일반 조언은 쓰지 않아요");
    expect(prompt).toContain(`드러나기 쉬운 모양: ${board.concernBadge?.text}`);
    // 재료(장면별)에는 숫자가 없다 — 태어난 해·연도·날짜는 화면이 그린다
    const materialBlock = prompt.slice(prompt.indexOf("# 장면별 재료"), prompt.indexOf("# 숫자"));
    expect(materialBlock).not.toMatch(/\p{Nd}/u);
    expect(provider.requests[0]?.system).toContain(
      "위로하는 말('괜찮아요'·'~지 않아도 돼요')은 무거운 짐 장면에서만",
    );
    for (const call of calls) {
      expect(call.context.concernText).toBeNull();
      expect(call.context.concernKind).toBe("work");
    }
  });

  it("re-asks only the failing scenes on the second attempt and splices them in (scene repair)", async () => {
    const { board, provider, deps } = setup((b) => [
      videoReply(b, (id, lines) => (id === "nature" ? ["반드시 봄볕을 따라가요"] : lines)),
      { json: { scenes: [{ id: "nature", lines: ["봄볕을 따라 천천히 걸어가요"] }] } },
    ]);
    const traces: AttemptTrace[] = [];
    const result = await writeVideoScript(reading, null, { ...deps, trace: (t) => traces.push(t) });
    expect(result.status).toBe("done");
    expect(provider.requests).toHaveLength(2);
    const second = provider.requests[1]?.prompt ?? "";
    expect(second).toContain("숏폼 영상 자막에서 아래 장면만 검사에 걸렸어요");
    expect(second).toContain(
      "- 고칠 점: [타고난 모습 장면] ‘반드시’ 같은 단정어를 빼고 다시 써 주세요. 걸린 문장: “반드시 봄볕을 따라가요”",
    );
    expect(second).toContain("- 지난 자막: “반드시 봄볕을 따라가요”");
    expect(second).toContain("# 그대로 둘 장면(참고만, 고치지 않아요)");
    expect(second).not.toContain("직전 응답에서 고칠 점:");
    // 다시 쓸 장면만 enum으로 받는다
    const properties = (provider.requests[1]?.schema.properties ?? {}) as Record<string, unknown>;
    const scenesSchema = properties.scenes as { items: { properties: { id: { enum: string[] } } } };
    expect(scenesSchema.items.properties.id.enum).toEqual(["nature"]);
    // 고친 장면만 바뀌고 나머지 장면은 첫 응답 그대로
    expect(result.script?.scenes.find((s) => s.id === "nature")?.lines).toEqual([
      "봄볕을 따라 천천히 걸어가요",
    ]);
    const first = videoReply(board) as { json: { scenes: { id: string; lines: string[] }[] } };
    for (const scene of result.script?.scenes.filter((s) => s.id !== "nature") ?? []) {
      expect(scene.lines).toEqual(first.json.scenes.find((s) => s.id === scene.id)?.lines);
    }
    expect(result.call.attempts.map((a) => [a.mode, a.requested])).toEqual([
      ["write", ["video"]],
      ["repair", ["nature"]],
    ]);
    expect(traces[1]?.repairs).toEqual([
      {
        id: "nature",
        part: "nature",
        sentence: "반드시 봄볕을 따라가요",
        fixes: [
          "[타고난 모습 장면] ‘반드시’ 같은 단정어를 빼고 다시 써 주세요. 걸린 문장: “반드시 봄볕을 따라가요”",
        ],
        replacement: "봄볕을 따라 천천히 걸어가요",
      },
    ]);
  });

  it("fails after the scene repair without a third request when the repaired scene still fails", async () => {
    const { provider, deps } = setup((b) => [
      videoReply(b, (id, lines) => (id === "nature" ? ["반드시 봄볕을 따라가요"] : lines)),
      { json: { scenes: [{ id: "nature", lines: ["반드시 다시 봄볕을 따라가요"] }] } },
      videoReply(b),
    ]);
    const result = await writeVideoScript(reading, null, deps);
    expect(result.status).toBe("failed");
    expect(result.call.failure).toBe("check");
    expect(provider.requests).toHaveLength(2);
    expect(provider.remaining).toBe(1);
  });

  it("rewrites the whole script with '직전 응답에서 고칠 점:' when the scene order is wrong", async () => {
    const { provider, deps } = setup((b) => [
      {
        json: {
          scenes: [...b.scenes].reverse().map((s) => ({ id: s.id, lines: ["오늘도 흐름을 따라가요"] })),
        },
      },
      videoReply(b),
    ]);
    const result = await writeVideoScript(reading, null, deps);
    expect(result.status).toBe("done");
    const second = provider.requests[1]?.prompt ?? "";
    expect(second).toContain("직전 응답에서 고칠 점:");
    expect(second).toContain("장면은 계획 순서 그대로 한 번씩");
    expect(result.call.attempts.map((a) => a.mode)).toEqual(["write", "write"]);
  });

  it("limits thinking on caption calls (low by default, off with captionThinking: null)", async () => {
    const low = setup((b) => [videoReply(b)]);
    await writeVideoScript(reading, null, low.deps);
    expect(low.provider.requests[0]?.thinking).toBe("low");
    const off = setup((b) => [videoReply(b)]);
    await writeVideoScript(reading, null, { ...off.deps, captionThinking: null });
    expect(off.provider.requests[0]).not.toHaveProperty("thinking");
  });

  it("validates structure: scene order, line counts, line length, scene total and must-include words", async () => {
    const { board, provider, deps } = setup((b) => [
      {
        json: {
          scenes: b.scenes.map((s) => ({
            id: s.id,
            lines:
              s.id === "hook"
                ? ["첫 줄이에요 오늘도 흐름을 따라가요", "둘째 줄도 있어요 흐름을 따라가요"]
                : s.id === "meeting"
                  ? ["오늘은 다른 이야기를 해요"]
                  : s.id === "ritual"
                    ? ["짧아요"]
                    : ["오늘도 흐름을 따라가요"],
          })),
        },
      },
      // 장면 고치기 응답이 다시 쓸 장면(hook·meeting·ritual 등) 대신 다른 장면을 보냄 → 형식 오류
      {
        json: {
          scenes: ["nature", "burden", "months"].map((id) => ({ id, lines: ["오늘도 흐름을 따라가요"] })),
        },
      },
    ]);
    const result = await writeVideoScript(reading, null, deps);
    expect(result.status).toBe("failed");
    expect(result.call.failure).toBe("check");
    expect(result.script).toBeNull();
    // 지금의 대운 장면은 '대운'이 빠져 함께 걸린다(W21 decade-scene)
    const failing = new Set(["hook", "decade", "meeting", "months", "ritual"]);
    expect(result.call.attempts.map((a) => [a.mode, a.requested])).toEqual([
      ["write", ["video"]],
      ["repair", board.scenes.map((s) => s.id).filter((id) => failing.has(id))],
    ]);
    const second = provider.requests[1]?.prompt ?? "";
    const decade = board.scenes.find((s) => s.id === "decade");
    expect(second).toContain(`[${decade?.name} 장면] 자막에 ‘대운’ 낱말을 넣어 주세요.`);
    expect(second).toContain("[첫 장면] 자막은 1줄로 써 주세요(지금 2줄).");
    const meeting = board.scenes.find((s) => s.id === "meeting");
    expect(second).toContain(
      `[${meeting?.name} 장면] 자막에 ‘${meeting?.caption.mustInclude[0]}’ 낱말을 넣어 주세요.`,
    );
    expect(second).toContain("“짧아요”은 3자");
    expect(result.call.attempts[1]?.problems[0]).toContain("응답 형식");
  });

  it("fails without fake text after two attempts", async () => {
    const bad = (b: Storyboard) => videoReply(b, () => ["점수로 보면 좋은 흐름이에요"]);
    const { provider, deps } = setup((b) => [bad(b), bad(b), videoReply(b)]);
    const result = await writeVideoScript(reading, null, deps);
    expect(result.status).toBe("failed");
    expect(result.script).toBeNull();
    expect(provider.requests).toHaveLength(2);
    expect(provider.remaining).toBe(1);
  });

  it("stops when the budget is empty and does not call the provider", async () => {
    const { provider, deps } = setup((b) => [videoReply(b)]);
    const result = await writeVideoScript(reading, null, { ...deps, budget: new CallBudget(0) });
    expect(result.status).toBe("failed");
    expect(result.call.failure).toBe("budget");
    expect(provider.requests).toHaveLength(0);
  });

  it("returns unavailable without a request when the cast could not be computed", async () => {
    const { provider, deps } = setup((b) => [videoReply(b)]);
    const result = await writeVideoScript({ ...reading, cast: null }, null, deps);
    expect(result.status).toBe("unavailable");
    expect(provider.requests).toHaveLength(0);
  });

  it("treats unreadable JSON as a failed attempt and halts on quota exhaustion", async () => {
    const unreadable = setup((b) => [{ text: "죄송해요, JSON이 아니에요" }, videoReply(b)]);
    const ok = await writeVideoScript(reading, null, unreadable.deps);
    expect(ok.status).toBe("done");
    expect(unreadable.provider.requests[1]?.prompt).toContain("응답을 JSON 객체로 읽지 못했어요");
    expect(ok.call.attempts[0]?.error?.kind).toBe("bad-output");

    const exhausted = setup((b) => [{ error: "exhausted" }, videoReply(b)]);
    const halted = await writeVideoScript(reading, null, exhausted.deps);
    expect(halted.status).toBe("failed");
    expect(halted.halted).toBe(true);
    expect(halted.call.failure).toBe("provider");
    expect(exhausted.provider.requests).toHaveLength(1);
  });
});
