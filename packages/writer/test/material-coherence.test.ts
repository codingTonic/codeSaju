// 6단계 리뷰 뒤 재료 점검(2026-11-29): '좋은 기운'의 렌즈 귀속이 계산값과 맞는가(C1), 기준일 시제(C4), 쉬운 말(B1),
// 장마다 다른 재료(C6), 새 검사(W21 past-as-coming · W10 plain-jargon·gi-dense · W18 two-sided).
import {
  buildBookPlan,
  type Concern,
  computeReading,
  daysBetween,
  elementWord,
  type FullReading,
  goodFacts,
  LENS_SHORT,
  referenceFacts,
  windowFacts,
  windowSpan,
  yearsTitle,
} from "@paseo/content";
import { readGolden, readInputs } from "@paseo/golden";
import { pickParticle } from "@paseo/saju-core";
import { describe, expect, it } from "vitest";
import { checkText } from "../src/check/check-text.ts";
import { checkComingYear } from "../src/check/reader-words.ts";
import type { CheckContext } from "../src/check/types.ts";
import { bookCheckContext, bookMaterial, goodSection } from "../src/generate/material.ts";
import { BODY_SYSTEM } from "../src/generate/prompts.ts";
import { REFERENCE_DATE } from "./generate-helpers.ts";

const rejected = new Set(
  readGolden<{ id: string; error?: string }>("story")
    .filter((row) => row.error)
    .map((row) => row.id),
);
const inputs = readInputs().filter((input) => !rejected.has(input.id));
const readings: FullReading[] = inputs.map((input) => computeReading(input, REFERENCE_DATE, input.id));

const LENS_BY_WORD = Object.fromEntries(
  Object.entries(LENS_SHORT).map(([key, word]) => [word, key]),
) as Record<string, "force" | "season" | "structure">;
const WANTED = { force: "적천수 억부", season: "궁통보감 조후", structure: "자평진전 격국" } as const;
const ELEMENT_BY_WORD: Record<string, "목" | "화" | "토" | "금" | "수"> = {
  나무: "목",
  불: "화",
  흙: "토",
  쇠: "금",
  물: "수",
};

function wants(reading: FullReading, lensWord: string, word: string): boolean {
  const lens = LENS_BY_WORD[lensWord];
  const element = ELEMENT_BY_WORD[word];
  if (!lens || !element) throw new Error(`unknown ${lensWord}/${word}`);
  return reading.story.synthesis.wanted[WANTED[lens]].includes(element);
}

function avoidedByForce(reading: FullReading, word: string): boolean {
  const { roles } = reading.story.force;
  const element = ELEMENT_BY_WORD[word];
  return roles.기신.element === element || roles.구신.element === element;
}

/** '으로/로'가 앞 글자 받침과 맞지 않는 곳(예: '온도으로'). 받침 없음·ㄹ 받침 뒤는 '로'. */
function particleRoProblems(text: string): string[] {
  const problems: string[] = [];
  for (const m of text.matchAll(/([가-힣])(으로|로)(?![가-힣])/gu)) {
    const char = m[1] ?? "";
    const code = (char.codePointAt(0) ?? 0) - 0xac00;
    const final = code % 28;
    const wantsEuro = pickParticle(char, "closed", "open") === "closed" && final !== 8; // 8 = ㄹ
    if ((m[2] === "으로") !== wantsEuro) problems.push(m[0]);
  }
  return problems;
}

describe("good element material states lens facts exactly as computed (C1)", () => {
  it("every '반겨요'·'덜어 낼'·'언제' claim matches synthesis and roles, over every golden input", () => {
    let conflicts = 0;
    for (const reading of readings) {
      const id = reading.story.id;
      const lines = goodSection(reading);
      const text = lines.join("\n");
      const facts = goodFacts(reading);
      expect(text, id).not.toContain("부딪히는 쪽");
      expect(particleRoProblems(text), id).toEqual([]);
      // 좋은 기운은 선정 규칙(cast.meeting) 그대로
      expect(lines[1], id).toContain(`좋은 기운(카드·영상과 같은 값): ${elementWord(facts.primary)} — `);
      expect(facts.primary, id).toBe(reading.cast?.meeting);

      for (const line of lines) {
        // "  - 불: 계절의 온도·타고난 틀이 반겨요. 힘의 균형으로 보면 덜어 낼 쪽이에요."
        const stance = /^ {2}- (나무|불|흙|쇠|물): (.+)$/u.exec(line);
        if (stance) {
          const [, word = "", rest = ""] = stance;
          const welcomed = /^([가-힣 ·]+?)(?:이|가) 반겨요\./u.exec(rest);
          for (const lensWord of welcomed?.[1]?.split("·") ?? [])
            expect(wants(reading, lensWord, word), `${id} ${line}`).toBe(true);
          expect(rest.includes("힘의 균형으로 보면 덜어 낼 쪽"), `${id} ${line}`).toBe(
            avoidedByForce(reading, word),
          );
          // 반기는 렌즈를 빠짐없이 적었다
          for (const lensWord of Object.values(LENS_SHORT))
            if (wants(reading, lensWord, word))
              expect(welcomed?.[1]?.split("·") ?? [], `${id} ${line}`).toContain(lensWord);
        }
        // "  - 마음이 가라앉고 생기가 떨어질 때(계절의 온도) → 불"
        const when =
          /^ {2}- .+\((힘의 균형|계절의 온도|타고난 틀)\) → ([가-힣·]+?)(?:, 이때 ([가-힣·]+?)(?:은|는) 덜어 내요)?$/u.exec(
            line,
          );
        if (when) {
          const [, lensWord = "", wanted = "", reduced] = when;
          for (const word of wanted.split("·"))
            expect(wants(reading, lensWord, word), `${id} ${line}`).toBe(true);
          if (reduced) {
            expect(lensWord, `${id} ${line}`).toBe("힘의 균형");
            for (const word of reduced.split("·"))
              expect(avoidedByForce(reading, word), `${id} ${line}`).toBe(true);
          }
        }
      }
      // 좋은 기운을 힘의 균형이 덜어 낼 때는 조건으로만: 그 사실과 '언제'가 함께 있다
      if (facts.primaryAvoided) {
        conflicts += 1;
        expect(text, id).toContain(`  - ${elementWord(facts.primary)}: `);
        expect(text, id).toMatch(
          new RegExp(`- ${elementWord(facts.primary)}: [^\\n]*힘의 균형으로 보면 덜어 낼 쪽`, "u"),
        );
        expect(text, id).toContain("- 언제 어느 쪽인지");
        expect(text, id).toMatch(/\(힘의 균형\) → /u);
      }
    }
    expect(conflicts).toBeGreaterThan(100);
  });

  it("never sends '위 글자·아래 글자' and explains 겉기운·속기운 once per call", () => {
    const concerns: Concern[] = [null, { kind: "money", hasText: true }, { kind: "love", hasText: false }];
    for (const reading of readings.filter((_, i) => i % 40 === 0)) {
      for (const concern of concerns) {
        const plan = buildBookPlan(reading, concern);
        for (const call of plan.calls) {
          const material = bookMaterial({
            reading,
            plan,
            call,
            chapters: call.chapters,
            concernText: "남는 돈이 없어요.",
          });
          const where = `${reading.story.id} call ${call.call}`;
          expect(material, where).not.toMatch(/위\s?글자|아래\s?글자|위아래/u);
          expect(material, where).not.toContain("두 글자의 쓰임");
          expect(particleRoProblems(material), where).toEqual([]);
          const explained = material.match(/겉기운\(그 시기에 겉으로 드러나는 쪽\)/gu) ?? [];
          expect(explained.length, where).toBe(material.includes("겉기운") ? 1 : 0);
          // 처음 풀이가 짧은 꼴보다 먼저
          if (material.includes("겉기운은"))
            expect(material.indexOf("겉기운(그 시기"), where).toBeLessThan(material.indexOf("겉기운은"));
          expect(material, where).not.toMatch(/모여 [목화토금수] 기운/u);
        }
      }
    }
  });

  it("gives chapters 1, 3 and 4 different material and names which chapter uses each block (C6)", () => {
    const reading = readings[17] as FullReading;
    const plan = buildBookPlan(reading, { kind: "money", hasText: true });
    const material = (chapters: Parameters<typeof bookMaterial>[0]["chapters"]) => {
      const call = plan.calls.find((c) => chapters.every((id) => c.chapters.includes(id)));
      if (!call) throw new Error("call");
      return bookMaterial({ reading, plan, call, chapters, concernText: "남는 돈이 없어요." });
    };
    const question = material(["question"]);
    const years = material(["years"]);
    const theme = material(["theme"]);
    expect(question).toContain("지금의 10년 흐름");
    expect(question).not.toContain("올해와 다음 해");
    expect(years).toContain("올해와 다음 해");
    expect(years).not.toContain("지금의 10년 흐름");
    expect(theme).toContain("타고난 힘의 짜임(돈 고민에서 드러나는 모양)");
    expect(theme).not.toContain("지금의 10년 흐름");
    expect(theme).not.toContain("올해와 다음 해");
    const call2 = plan.calls[1];
    if (!call2) throw new Error("call 2");
    const combined = bookMaterial({
      reading,
      plan,
      call: call2,
      chapters: call2.chapters,
      concernText: null,
    });
    expect(combined).toMatch(/올해와 다음 해[^\n]* — years 장에서 써요/u);
    expect(combined).toMatch(/보태면 좋은 기운 — months·theme 장에서 써요/u);
  });
});

describe("reference date tense (C4)", () => {
  const birth = {
    calendar: "solar" as const,
    year: 1995,
    month: 3,
    day: 15,
    isLeapMonth: false,
    hour: 10,
    minute: 30,
    gender: "female" as const,
  };
  const yearsMaterial = (reading: FullReading) => {
    const plan = buildBookPlan(reading, null);
    const call = plan.calls.find((c) => c.chapters.includes("years"));
    if (!call) throw new Error("years call");
    return {
      plan,
      text: bookMaterial({ reading, plan, call, chapters: ["years", "months"], concernText: null }),
    };
  };

  it.each([
    [
      "2027-01-10",
      "2026년(달력으로는 지난해예요",
      "2027년(올해 — 이제 막 시작됐어요)",
      "2026년과 2027년",
      false,
    ],
    ["2026-06-15", "2026년(올해 — 남은 기간은 여섯 달 남짓)", "2027년(내년)", "올해와 내년", false],
    [
      "2026-11-28",
      "2026년(올해 — 남은 기간은 한 달 남짓뿐이에요. '다가오는 해'로 쓰지 말고 '올해 남은 한 달 남짓'처럼 써요)",
      "2027년(내년 — 곧 시작돼요)",
      "2027년, 그리고 남은 올해",
      true,
    ],
    [
      "2026-12-28",
      "2026년(올해 — 남은 기간은 며칠뿐이에요. '다가오는 해'로 쓰지 말고 '올해 남은 며칠'처럼 써요)",
      "2027년(내년 — 곧 시작돼요)",
      "2027년, 그리고 남은 올해",
      true,
    ],
  ] as const)("on %s the years and windows read from today", (date, thisYear, nextYear, title, late) => {
    const reading = computeReading(birth, date);
    const { plan, text } = yearsMaterial(reading);
    const ref = referenceFacts(reading);
    expect(text).toContain(`- ${thisYear}`);
    expect(text).toContain(`- ${nextYear}`);
    expect(text.includes("다음 해 이야기에 더 무게를 둬요")).toBe(late);
    expect(yearsTitle(reading, true)).toBe(title);
    expect(plan.chapters.find((c) => c.id === "years")?.title).toBe(`${title}: 내게 크게 걸리는 일`);
    // 오늘(기준일) 줄: 날짜 숫자 없이 초·중순·말
    const part = ref.day <= 10 ? "초" : ref.day <= 20 ? "중순" : "말";
    expect(text).toContain(`- ${ref.year}년 ${ref.month}월 ${part} — 시제는 이 날을 기준으로`);
    expect(text).not.toMatch(new RegExp(`다가오는 ${ref.year}년|다가오는 ${ref.year - 1}년`, "u"));
    // 첫 구간은 오늘이 든 구간: 남은 날에 맞는 말
    const [first, second, third] = windowFacts(reading);
    if (!first || !second || !third) throw new Error("windows");
    const left = daysBetween(ref.date, first.endDate);
    const firstLine = text.split("\n").find((l) => l.startsWith(`- ${windowSpan(first)}`)) ?? "";
    expect(firstLine).toContain(left <= 10 ? "거의 끝나 가요" : "지금 지나는 구간");
    expect(text).toContain(`- ${windowSpan(second)}`);
    expect(text.split("\n").find((l) => l.startsWith(`- ${windowSpan(second)}`))).toContain("· 다음 구간");
    expect(text.split("\n").find((l) => l.startsWith(`- ${windowSpan(third)}`))).toContain("· 그다음 구간");
    // 숫자는 허용 숫자 안에서만(W07)
    const call = plan.calls.find((c) => c.chapters.includes("years"));
    for (const run of text.match(/\p{Nd}+/gu) ?? []) expect(call?.allowedNumbers, run).toContain(Number(run));
  });

  it("crosses December into January: the window after the year end is the new year's month", () => {
    const reading = computeReading(birth, "2026-12-28");
    const windows = windowFacts(reading);
    expect(windows.map((w) => w.relative)).toEqual(
      ["이번 달", "새해 첫 달", "그다음 달"].slice(0, windows.length),
    );
  });

  it("passes the reference year to the body check, which catches a started year called 'coming'", () => {
    const reading = computeReading(birth, "2026-11-28");
    const plan = buildBookPlan(reading, null);
    const call = plan.calls[0];
    if (!call) throw new Error("call");
    const context = bookCheckContext({
      reading,
      concern: null,
      call,
      concernText: null,
      carry: { glossedTerms: [], actions: [] },
      shown: [],
    });
    expect(context.referenceYear).toBe(2026);
    const codes = (text: string) => checkText(text, context).violations.map((v) => `${v.rule} ${v.code}`);
    expect(codes("다가오는 2026년은 조금 보탬이 되는 흐름이에요.")).toContain("W21 past-as-coming");
    expect(codes("다가오는 2027년은 보탬이 되는 흐름이에요.")).not.toContain("W21 past-as-coming");
    expect(codes("올해 남은 한 달은 정리하는 때예요.")).not.toContain("W21 past-as-coming");
    expect(checkComingYear("다가올 2026년에는 쉬어 가요.", undefined)).toEqual([]);
    expect(checkComingYear("다가올 2025년에는 쉬어 가요.", 2026)[0]?.severity).toBe("hard");
  });
});

describe("soft notes for plain words (W10·W18 추가)", () => {
  const body: CheckContext = {
    mode: "body",
    allowedNumbers: [2026],
    concernKind: null,
    concernText: null,
    glossedTerms: [],
    computed: { structureName: "건록격", climatePrimary: "병화" },
    priorActions: [],
  };
  const codes = (text: string) => checkText(text, body).violations.map((v) => [v.rule, v.severity, v.code]);

  it("notes unexplained 위 글자·아래 글자, dense 기운 and two-sided temperament sentences without rewriting", () => {
    expect(codes("위 글자의 강한 보탬 덕분에 씀씀이를 정리하기 좋아요.")).toEqual([
      ["W10", "soft", "plain-jargon"],
    ]);
    expect(codes("위아래의 기운이 서로 엇갈려요.")).toContainEqual(["W10", "soft", "plain-jargon"]);
    expect(codes("나무 기운과 불 기운, 흙 기운이 쇠 기운을 만나요.")).toContainEqual([
      "W10",
      "soft",
      "gi-dense",
    ]);
    expect(codes("나무 기운과 불 기운이 함께 있어요.")).toEqual([]);
    expect(
      codes("봄날의 풀꽃처럼 유연하게 환경에 적응하면서도, 내면에는 자신만의 주관을 지키려는 힘이 있어요."),
    ).toEqual([["W18", "soft", "two-sided"]]);
    expect(codes("마음이 가라앉을 때는 불, 속도가 앞설 때는 쇠가 맞아요.")).toEqual([]);
  });

  it("tells the book prompt to keep actions in fields, read tense from today and keep lens pairs", () => {
    expect(BODY_SYSTEM).toContain("할 일·하지 말 일은 따로 채울 칸에만 써요");
    expect(BODY_SYSTEM).toContain("시제는 자료의 '오늘'을 기준으로 맞춰요");
    expect(BODY_SYSTEM).toContain("'위 글자'·'아래 글자'·'위아래 기운'이라는 말은 쓰지 않아요");
    expect(BODY_SYSTEM).toContain("보는 법과 기운을 바꿔 붙이거나");
    expect(BODY_SYSTEM).toContain("한 문장에 반대 성격을 나란히 놓아");
  });
});
