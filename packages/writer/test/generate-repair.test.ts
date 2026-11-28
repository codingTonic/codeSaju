// 문장 단위 고치기(2번째 시도)와 고칠 점 인용(걸린 문장 전체).
import { describe, expect, it } from "vitest";
import { type CheckContext, checkText } from "../src/check/index.ts";
import {
  type AttemptTrace,
  CallBudget,
  type ConcernInput,
  FakeProvider,
  type FakeReply,
  writeBookBasic,
} from "../src/generate/index.ts";
import {
  EXCERPT_MAX,
  fitReplacement,
  isSentenceLocal,
  locate,
  problemLine,
  sentenceExcerpt,
  sentenceSpans,
  splice,
} from "../src/generate/repair.ts";
import { autoReply, fakeCheck, goldenReading, requestedChapters } from "./generate-helpers.ts";

const { reading } = goldenReading(3);
const WORK_KIND: ConcernInput = { kind: "work" };

const body: CheckContext = {
  mode: "body",
  allowedNumbers: [2026, 2027],
  concernKind: "money",
  concernText: null,
  glossedTerms: [],
  computed: { structureName: "", climatePrimary: "" },
  priorActions: [],
};

function must<T>(value: T | undefined): T {
  if (value === undefined) throw new Error("missing value");
  return value;
}

const slices = (text: string) => sentenceSpans(text).map((s) => text.slice(s.start, s.end));

describe("sentenceSpans", () => {
  it("splits on sentence punctuation followed by space or end, and on line breaks", () => {
    expect(slices("첫 문장이에요. 둘째 문장인가요? 셋째예요!")).toEqual([
      "첫 문장이에요.",
      "둘째 문장인가요?",
      "셋째예요!",
    ]);
    expect(slices("  ‘좋아요.’ 그다음이에요…  끝\n다음 줄  ")).toEqual([
      "‘좋아요.’",
      "그다음이에요…",
      "끝",
      "다음 줄",
    ]);
    // 소수점·문장부호 없는 제목은 한 문장
    expect(slices("1.5배쯤 늘려 봐요")).toEqual(["1.5배쯤 늘려 봐요"]);
    expect(slices("   ")).toEqual([]);
  });
});

describe("고칠 점 인용(걸린 문장 전체)", () => {
  const paragraph =
    "월급날을 먼저 정리해 봐요. 이번 달부터 무조건 많이 모아야 한다는 생각은 내려놓아요. 작게 시작해요.";

  it("quotes the whole sentence, keeps the lexicon message, never cuts mid-word", () => {
    const result = checkText(paragraph, body);
    const hard = result.violations.filter((v) => v.severity === "hard");
    const located = locate(checkText, paragraph, body, hard);
    expect(located).toHaveLength(1);
    const line = problemLine("마음에 걸린 질문 장", paragraph, must(located[0]));
    // 사전 문구(앞뒤 6자 인용 포함)는 그대로
    expect(line).toContain(hard[0]?.message ?? "?");
    expect(line).toContain("고칠 곳: ‘번 달부터 무조건 많이 모아’");
    expect(line.endsWith("걸린 문장: “이번 달부터 무조건 많이 모아야 한다는 생각은 내려놓아요.”")).toBe(true);
  });

  it("trims a long sentence at word boundaries around the hit", () => {
    const words = Array.from({ length: 40 }, (_, i) => `낱말${i}`);
    words.splice(25, 0, "무조건");
    const sentence = `${words.join(" ")}이에요.`;
    const excerpt = sentenceExcerpt(sentence, "무조건");
    expect([...excerpt].length).toBeLessThanOrEqual(EXCERPT_MAX + 2);
    expect(excerpt).toContain("무조건");
    expect(excerpt.startsWith("…")).toBe(true);
    expect(excerpt.endsWith("…") || excerpt.endsWith("이에요.")).toBe(true);
    // 잘린 자리는 낱말 경계: '…' 안쪽 조각이 모두 온전한 낱말
    const inner = excerpt.replace(/^…|…$/gu, "").split(" ");
    for (const word of inner) expect(sentence.split(" ")).toContain(word);
    // 짧은 문장은 그대로(공백만 하나로)
    expect(sentenceExcerpt("짧은   문장이에요.")).toBe("짧은 문장이에요.");
  });

  it("falls back to the checker excerpt for paragraph-level problems", () => {
    const dense = "비견과 겁재가 보여요. 식신과 상관도 함께 있어요.";
    const hard = checkText(dense, body).violations.filter((v) => v.severity === "hard");
    expect(hard.map((v) => v.code)).toEqual(["jargon-dense"]);
    const [located] = locate(checkText, dense, body, hard);
    expect(located?.spans).toEqual([]);
    expect(isSentenceLocal(must(hard[0]))).toBe(false);
    expect(problemLine("1장", dense, must(located))).not.toContain("걸린 문장");
  });
});

describe("splice · fitReplacement", () => {
  it("replaces spans from the back and keeps everything else byte-for-byte", () => {
    const text = "하나예요.  둘이에요. 셋이에요.";
    const spans = sentenceSpans(text);
    const out = splice(text, [
      { span: must(spans[0]), text: "첫째예요." },
      { span: must(spans[2]), text: "셋째예요." },
    ]);
    expect(out).toBe("첫째예요.  둘이에요. 셋째예요.");
    expect(() =>
      splice(text, [
        { span: { start: 0, end: 5 }, text: "a" },
        { span: { start: 3, end: 8 }, text: "b" },
      ]),
    ).toThrow(/overlapping/);
  });

  it("flattens line breaks and restores the original ending punctuation", () => {
    expect(fitReplacement("무조건 해 봐요.", " 되도록\n해 봐요 ")).toBe("되도록 해 봐요.");
    expect(fitReplacement("무조건 읽을 장", "먼저 읽을 장")).toBe("먼저 읽을 장");
    expect(fitReplacement("무조건 해 봐요.", "되도록 해 봐요!")).toBe("되도록 해 봐요!");
  });
});

describe("writeBookBasic 문장 고치기", () => {
  const BAD = "반드시 오늘 하나만 정해 봐요.";
  // months 둘째 문단의 첫 문장 뒤에 단정어 문장 하나를 끼운다
  const withBad = autoReply((path, value) => {
    if (path.join(".") !== "months.paragraphs.1") return value;
    const text = String(value);
    const cut = text.indexOf(". ") + 2;
    return `${text.slice(0, cut)}${BAD} ${text.slice(cut)}`;
  });

  function run(replies: FakeReply[]) {
    const provider = new FakeProvider(replies);
    const traces: AttemptTrace[] = [];
    const budget = new CallBudget(10);
    const deps = { provider, check: fakeCheck(), budget, trace: (t: AttemptTrace) => traces.push(t) };
    return { provider, traces, budget, deps };
  }

  it("repairs only the offending sentence, splices it in and re-checks the chapter", async () => {
    const fixed: FakeReply = { json: { repairs: [{ id: "s1", sentence: "되도록 오늘 하나만 정해 봐요." }] } };
    const { provider, traces, budget, deps } = run([withBad, fixed, autoReply()]);
    const basic = await writeBookBasic(reading, WORK_KIND, deps);
    expect(basic.status).toBe("complete");
    expect(provider.requests.map(requestedChapters)).toEqual([
      ["intro", "months"],
      ["repairs"],
      ["years", "theme"],
    ]);
    expect(budget.spent).toBe(3);

    const repairPrompt = provider.requests[1]?.prompt ?? "";
    expect(repairPrompt).toContain(`- 고칠 문장: ${BAD}`);
    expect(repairPrompt).toContain("- 고칠 점: ‘반드시’ 같은 단정어를 빼고 다시 써 주세요.");
    expect(repairPrompt).toContain("바로 앞 문장(참고만, 고치지 않아요): months 장 1번째 문단이에요.");
    expect(repairPrompt).toContain("내기 전에 스스로 확인");
    expect(repairPrompt).not.toContain("# 자료");

    // 원래 초안(시도 1)과 비교: 걸린 문장만 바뀌고 문단 수·나머지 문장·다른 장은 그대로
    const draft = traces[0]?.draft as Record<string, { paragraphs: string[]; title: string }>;
    const original = draft.months?.paragraphs ?? [];
    const months = basic.chapters.find((c) => c.id === "months")?.content;
    expect(months?.paragraphs).toHaveLength(original.length);
    expect(months?.paragraphs[1]).toBe(original[1]?.replace(BAD, "되도록 오늘 하나만 정해 봐요."));
    for (const i of [0, 2, 3]) expect(months?.paragraphs[i]).toBe(original[i]);
    expect(months?.title).toBe(draft.months?.title);
    expect(basic.chapters.find((c) => c.id === "intro")?.content?.paragraphs).toEqual(
      draft.intro?.paragraphs,
    );

    const attempts = basic.calls[0]?.attempts ?? [];
    expect(attempts.map((a) => [a.mode, a.requested])).toEqual([
      ["write", ["intro", "months"]],
      ["repair", ["months"]],
    ]);
    // 진단 기록: 시도마다 초안·검사 결과·고친 문장
    expect(traces[0]?.violations.map((v) => [v.part, v.rule, v.sentences])).toEqual([
      ["months", "W04", [BAD]],
    ]);
    expect(traces[0]?.lengths.map((l) => [l.id, l.passed])).toEqual([
      ["intro", true],
      ["months", false],
    ]);
    expect(traces[1]?.repairs).toEqual([
      {
        id: "s1",
        part: "months",
        sentence: BAD,
        fixes: ["‘반드시’ 같은 단정어를 빼고 다시 써 주세요."],
        replacement: "되도록 오늘 하나만 정해 봐요.",
      },
    ]);
    expect(traces[1]?.lengths.map((l) => [l.id, l.passed])).toEqual([["months", true]]);
  });

  it("fails without retrying a third time when the repair answer misses a sentence id", async () => {
    const { provider, deps } = run([withBad, { json: { repairs: [] } }, autoReply()]);
    const basic = await writeBookBasic(reading, WORK_KIND, deps);
    expect(basic.status).toBe("partial");
    expect(basic.calls.map((c) => [c.status, c.failure])).toEqual([
      ["failed", "check"],
      ["pending", "blocked"],
    ]);
    expect(provider.requests).toHaveLength(2);
    expect(basic.calls[0]?.attempts[1]?.problems[0]).toContain("응답 형식");
  });
});
