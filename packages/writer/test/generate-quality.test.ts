// 4단계 실측(claudedocs/phase4-live-run.md 7·8장) 뒤 더한 생성 쪽 장치: 장 분량 상한(W20), 장마다 다른 초점과
// '이미 다룬 해석', 장 사이 비슷한 문장(W11 확장 soft), 10년 표기('열 해' 없음), 생애 단계(어린 시절·노년), 프롬프트 보강.
import {
  buildBookPlan,
  CHAPTER_FOCUS,
  computeReading,
  type FullReading,
  monthDay,
  windowFacts,
} from "@paseo/content";
import { readGolden, readInputs } from "@paseo/golden";
import { describe, expect, it } from "vitest";
import { checkSimilarSentences } from "../src/check/index.ts";
import type { CheckText } from "../src/check/types.ts";
import {
  BODY_SYSTEM,
  bookMaterial,
  CAPTION_SYSTEM,
  CallBudget,
  coveredLines,
  FakeProvider,
  type FakeReply,
  READING_BUDGET,
  type WrittenChapter,
  writeBookBasic,
  writeBookDeep,
} from "../src/generate/index.ts";
import {
  autoReply,
  type CheckCall,
  fakeCheck,
  goldenReading,
  paragraph,
  REFERENCE_DATE,
  requestedChapters,
} from "./generate-helpers.ts";

const { reading } = goldenReading(3);

function deps(replies: FakeReply[], check: CheckText = fakeCheck(), budget = 20) {
  const provider = new FakeProvider(replies);
  return { provider, deps: { provider, check, budget: new CallBudget(budget) } };
}

const rejected = new Set(
  readGolden<{ id: string; error?: string }>("story")
    .filter((row) => row.error)
    .map((row) => row.id),
);
const allReadings = (): FullReading[] =>
  readInputs()
    .filter((input) => !rejected.has(input.id))
    .map((input) => computeReading(input, REFERENCE_DATE, input.id));

/** 정답 입력 가운데 조건에 맞는 첫 풀이(앞에서부터 계산). */
function findReading(test: (reading: FullReading) => boolean): FullReading {
  for (const input of readInputs()) {
    if (rejected.has(input.id)) continue;
    const candidate = computeReading(input, REFERENCE_DATE, input.id);
    if (test(candidate)) return candidate;
  }
  throw new Error("no golden reading matches");
}

describe("장 분량 상한 (W20)", () => {
  it("rewrites a chapter longer than 1.3 × the recommended maximum", async () => {
    const plan = buildBookPlan(reading, null);
    const months = plan.chapters.find((c) => c.id === "months");
    const max = months?.length[1] ?? 0;
    const long = autoReply((path, value) =>
      path.join(".") === "months.paragraphs" ? Array.from({ length: 4 }, () => paragraph(450)) : value,
    );
    const { provider, deps: d } = deps([long, autoReply()]);
    const basic = await writeBookBasic(reading, null, d);
    expect(basic.status).toBe("complete");
    expect(provider.requests.map(requestedChapters)).toEqual([["intro", "months", "years"], ["months"]]);
    const retry = provider.requests[1]?.prompt ?? "";
    expect(retry).toContain(
      `권장 최대 ${max}자를 크게 넘어요(${Math.round(max * 1.3)}자를 넘으면 다시 써요)`,
    );
    expect(basic.calls[0]?.attempts.map((a) => a.mode)).toEqual(["write", "write"]);
  });

  it("only notes a chapter between 1.15× and 1.3× the maximum (soft)", async () => {
    // months 최대 1,200 → 1.15배 1,380 < 문단 합계 ≈ 1,400~1,500 < 1.3배 1,560
    const longish = autoReply((path, value) =>
      path.join(".") === "months.paragraphs" ? Array.from({ length: 4 }, () => paragraph(350)) : value,
    );
    const { provider, deps: d } = deps([longish]);
    const basic = await writeBookBasic(reading, null, d);
    expect(basic.status).toBe("complete");
    expect(provider.requests).toHaveLength(1);
    expect(basic.calls[0]?.notes.some((n) => n.startsWith("months: W20 권장 최대의 1.15배 초과"))).toBe(true);
  });

  it("states the ceiling in the chapter length guide", async () => {
    const { provider, deps: d } = deps([autoReply()]);
    await writeBookBasic(reading, null, d);
    expect(provider.requests[0]?.prompt).toContain(
      "공백 포함 250자보다 짧거나 650자보다 길면 다시 써야 해요",
    );
  });
});

describe("같은 10년을 받는 장: 초점과 이미 다룬 해석", () => {
  // 평안한(또는 고단한) 시절 = 지금 = 막 시작된 10년인 풀이
  const shared = findReading((r) => {
    const plan = buildBookPlan(r, null);
    return (
      plan.chapters.find((c) => c.id === "new-decade")?.focus === CHAPTER_FOCUS["new-decade"] &&
      plan.chapters.find((c) => c.id === "contrast-times")?.focus === CHAPTER_FOCUS["contrast-times"]
    );
  });

  it("gives each chapter its focus in the prompt and lists the earlier chapters' gist to the later calls", async () => {
    const concern = {
      kind: "money" as const,
      text: "월급이 들어와도 남는 돈이 없어 저축이 늘 흐지부지돼요.",
    };
    const basicRun = deps([autoReply(), autoReply()]);
    const basic = await writeBookBasic(shared, concern, basicRun.deps);
    expect(basic.status).toBe("complete");
    const deepRun = deps([autoReply(), autoReply()]);
    const deep = await writeBookDeep(shared, concern, deepRun.deps, basic);
    expect(deep.status).toBe("complete");
    const [deep1 = "", deep2 = ""] = deepRun.provider.requests.map((r) => r.prompt);
    expect(basicRun.provider.requests[0]?.prompt).toContain(`- 이 장의 초점: ${CHAPTER_FOCUS.question}`);
    expect(deep1).toContain(`- 이 장의 초점: ${CHAPTER_FOCUS["contrast-times"]}`);
    expect(deep2).toContain(`- 이 장의 초점: ${CHAPTER_FOCUS["new-decade"]}`);
    // 둘째 심화편 호출은 첫 심화편 호출(대조 장)의 요지를 받는다
    const contrast = deep.chapters.find((c) => c.id === "contrast-times")?.content;
    expect(contrast).toBeTruthy();
    const topic = `${contrast?.title}: ${contrast?.paragraphs[1]?.split(/(?<=[.!?])\s+/u)[0]}`;
    expect(deep2).toContain(topic);
    expect(deep1).not.toContain(topic);
    // 고민 글을 보내지 않는 심화편에는 고민 장(1·4장)의 요지 한 줄만
    const question = basic.chapters.find((c) => c.id === "question")?.content;
    expect(deep1).toContain(`${question?.title}: ${question?.gist}`);
    expect(deep1).not.toContain(`${question?.title}: ${question?.paragraphs[1]?.split(/(?<=[.!?])\s+/u)[0]}`);
    expect(deep1).not.toContain(concern.text);
  });

  it("coveredLines: up to three paragraph openers per chapter, glosses removed, the concern chapters as one gist", () => {
    const chapter = (id: WrittenChapter["id"], paragraphs: string[]): WrittenChapter => ({
      id,
      title: `${id} 제목`,
      paragraphs,
      evidenceIds: [],
      fields: {},
      length: 0,
      gist: paragraphs[0]?.split(/(?<=[.!?])\s+/u)[0] ?? "",
      actions: [],
      newGlossedTerms: [],
    });
    const chapters = [
      chapter("question", ["고민 첫 문장이에요. 둘째.", "고민 둘째 문단이에요.", "셋째 문단이에요."]),
      chapter("contrast-times", [
        "정관(正官)은 규칙이에요. 뒤.",
        "둘째 문단 첫 문장이에요.",
        "셋째예요.",
        "넷째예요.",
      ]),
    ];
    expect(coveredLines(chapters, false)).toEqual([
      "question 제목: 고민 첫 문장이에요.",
      "contrast-times 제목: 정관은 규칙이에요.",
      "contrast-times 제목: 둘째 문단 첫 문장이에요.",
      "contrast-times 제목: 셋째예요.",
    ]);
    expect(coveredLines(chapters, true).slice(0, 3)).toEqual([
      "question 제목: 고민 첫 문장이에요.",
      "question 제목: 고민 둘째 문단이에요.",
      "question 제목: 셋째 문단이에요.",
    ]);
  });

  it("passes the earlier chapters' paragraphs to the checker and notes near-identical sentences (W11 soft)", async () => {
    const calls: CheckCall[] = [];
    const base = fakeCheck(calls);
    const check: CheckText = (text, context) => {
      const result = base(text, context);
      return {
        ...result,
        violations: [...result.violations, ...checkSimilarSentences(text, context.priorSentences ?? [])],
      };
    };
    const same = "이 10년은 겉기운이 하루 님을 돕고 속기운이 짐이 되는 흐름이에요.";
    const reply = autoReply((path, value) =>
      path.join(".") === "intro.paragraphs.0" || path.join(".") === "years.paragraphs.0"
        ? `${same} ${String(value)}`
        : value,
    );
    const { deps: d } = deps([reply], check);
    const basic = await writeBookBasic(reading, null, d);
    expect(basic.status).toBe("complete");
    const intro = calls.find((c) => c.text.startsWith(same) && c.context.priorSentences?.length === 0);
    expect(intro).toBeTruthy();
    const years = calls.find((c) => c.text.startsWith(same) && (c.context.priorSentences?.length ?? 0) > 0);
    expect(years?.context.priorSentences).toEqual(
      expect.arrayContaining(basic.chapters.find((c) => c.id === "intro")?.content?.paragraphs ?? ["?"]),
    );
    expect(basic.calls[0]?.notes).toContain("years: W11 similar-sentence");
    expect(basic.calls[0]?.attempts).toHaveLength(1);
  });
});

describe("10년 표기와 생애 단계 (책 재료)", () => {
  it("never shows a decade with its end year in book material (segments of years may keep ranges)", () => {
    for (const index of [0, 3, 5, 17, 42, 101, 640, 1500]) {
      const { reading: r } = goldenReading(index);
      const plan = buildBookPlan(r, { kind: "work", hasText: true });
      for (const call of plan.calls) {
        const material = bookMaterial({ reading: r, plan, call, chapters: call.chapters, concernText: null });
        expect(material).not.toMatch(/\d+~\d+세|년부터\s*\d{4}년까지/u);
        // 5단계 독자 피드백: '열 해'·'세는나이' 대신 '10년'·'한국식 나이', 절기 구간은 날짜 먼저
        expect(material).not.toMatch(/열 해|세는나이/u);
        for (const w of windowFacts(r)) {
          if (material.includes(`${w.name} 무렵`)) {
            expect(material).toContain(`${monthDay(w.startDate)}부터 한 달(${w.name} 무렵)`);
          }
        }
        for (const line of material.split("\n").filter((l) => /\d{4}~\d{4}년/u.test(l))) {
          expect(line).toMatch(/^- (?:초반|중반|후반)\(/u);
        }
        for (const line of material
          .split("\n")
          .filter((l) => /^- (?:10년 흐름|고단할|평안할|지금의 큰 흐름)/u.test(l))) {
          expect(line).toMatch(/\d{4}년부터 10년, 한국식 나이 \d+세부터/u);
        }
      }
    }
  });

  it("tags past childhood and elder decades in chapter 6 material and sends the plan's life-stage guide", () => {
    const seen = new Set<string>();
    for (const r of allReadings()) {
      const plan = buildBookPlan(r, null);
      const call = plan.calls.find((c) => c.chapters.includes("contrast-times"));
      if (!call) continue;
      const material = bookMaterial({
        reading: r,
        plan,
        call,
        chapters: ["contrast-times"],
        concernText: null,
      });
      for (const [label, decade] of [
        ["고단할 수 있는 시절", plan.contrast.hardship],
        ["평안할 수 있는 시절", plan.contrast.peace],
      ] as const) {
        if (!decade) continue;
        const line = material.split("\n").find((l) => l.startsWith(`- ${label}:`)) ?? "";
        const past = decade.when !== "now";
        expect(line.includes(", 어린 시절)"), r.story.id).toBe(past && decade.lifeStage === "childhood");
        expect(line.includes(", 노년)"), r.story.id).toBe(past && decade.lifeStage === "elder");
        // 재료는 겪어 낸 일로 단정하지 않는다
        expect(line, r.story.id).not.toMatch(/버텼|견뎠|이겨 냈/u);
        if (past && decade.lifeStage !== "adult") seen.add(decade.lifeStage);
      }
    }
    expect([...seen].sort()).toEqual(["childhood", "elder"]);
  }, 60_000);
});

describe("프롬프트 보강과 예산 기본값", () => {
  it("tells both systems about general laws, repeated words, abstract words, decade wording and life stages", () => {
    for (const system of [BODY_SYSTEM, CAPTION_SYSTEM]) {
      expect(system).toContain("'많은 분이'");
      expect(system).toContain("'누구에게나 찾아와요'");
      expect(system).toContain("같은 낱말·구절을 바로 이어 두 번 쓰지 않아요");
      expect(system).toContain("'에너지'");
      expect(system).toContain("'열 해'라는 말은 쓰지 않아요");
      expect(system).toContain("끝 연도를 붙이면 열한 해로 읽혀요");
      expect(system).toContain("그때의 가정·어른·마음을 짐작하지 않아요");
      expect(system).toContain("되돌릴 수 없는 행동은 권하지 않아요");
    }
  });

  it("tells captions to say '대운' only in the decade scene and relative months, and the book to say '10년' and lead with dates", () => {
    expect(CAPTION_SYSTEM).toContain("'지금의 대운' 장면(id decade)에서만 말하고, 늘 '대운'이라고 불러요");
    expect(CAPTION_SYSTEM).toContain("'십 년'·'열 해'·'10년'은 자막에 쓰지 않아요");
    expect(CAPTION_SYSTEM).toContain("아라비아 숫자는 하나도 쓰지 않아요");
    expect(CAPTION_SYSTEM).toContain("'생활에서는' 뜻");
    expect(CAPTION_SYSTEM).not.toContain("'십 년'으로 써요");
    expect(CAPTION_SYSTEM).toContain("'절기'라는 말은 자막에 쓰지 않아요");
    expect(CAPTION_SYSTEM).toContain("'이번 달'·'다음 달'·'새해 첫 달'");
    expect(BODY_SYSTEM).toContain("'대운(10년마다 바뀌는 큰 흐름)'");
    expect(BODY_SYSTEM).toContain("날짜를 먼저 써요");
    expect(BODY_SYSTEM).toContain("'절기(계절이 바뀌는 마디)'");
  });

  it("uses ten requests per reading as the default budget (T14)", () => {
    expect(READING_BUDGET).toBe(10);
  });
});
