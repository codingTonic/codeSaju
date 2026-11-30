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
        // "  - 불: 계절의 온도·타고난 틀이 반겨요. 힘의 균형으로 보면 짐이 되니 덜어 낼 쪽이에요."
        const stance = /^ {2}- (나무|불|흙|쇠|물): (.+)$/u.exec(line);
        if (stance) {
          const [, word = "", rest = ""] = stance;
          const welcomed = /^([가-힣 ·]+?)(?:이|가) 반겨요\./u.exec(rest);
          for (const lensWord of welcomed?.[1]?.split("·") ?? [])
            expect(wants(reading, lensWord, word), `${id} ${line}`).toBe(true);
          expect(rest.includes("힘의 균형으로 보면 짐이 되니 덜어 낼 쪽"), `${id} ${line}`).toBe(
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
          new RegExp(`- ${elementWord(facts.primary)}: [^\\n]*힘의 균형으로 보면 짐이 되니 덜어 낼 쪽`, "u"),
        );
        expect(text, id).toContain("- 언제 어느 쪽인지");
        expect(text, id).toMatch(/\(힘의 균형\) → /u);
      }
    }
    expect(conflicts).toBeGreaterThan(100);
  });

  it("never sends '위 글자·아래 글자'·'겉기운·속기운', seats or 형·파·해, and names life areas instead (P21)", () => {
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
          expect(material, where).not.toMatch(/겉기운|속기운/u);
          // 얽힘은 뜻 하나로(자리·형·파·해 없음)
          expect(material, where).not.toMatch(/얽힘:|긴장하는|서운함이 쌓이는|어긋나는/u);
          expect(material, where).not.toMatch(/태어난 (?:해|달|날|시)(?:과|와) (?:묶이는|부딪히는)/u);
          expect(material, where).not.toMatch(/모여 [목화토금수] 기운/u);
          // 고전 책 이름·별 이름은 재료에 없다(근거 칸 몫)
          expect(material, where).not.toMatch(
            /연해자평|삼명통회|적천수|자평진전|궁통보감|문창귀인|천을귀인|역마|화개|도화|괴강|백호/u,
          );
          // 운 기둥이 있으면 흐름 줄과 함께 생활 영역(받쳐 주는 쪽·짐이 되는 쪽) 가운데 하나가 오거나, 둘 다 상관없는 기둥이다
          if (material.includes("흐름: "))
            expect(material, where).toMatch(/받쳐 주는 쪽: |짐이 되는 쪽: |세 가지로 읽기: /u);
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
    // P21: 좋은 기운은 1장(고민 답)에서만 풀고, 같은 묶음의 다른 장은 꼬리표만 받는다
    expect(combined).toMatch(/보태면 좋은 기운\(앞 장에서 풀었어요[^\n]* — months·theme 장에서 써요/u);
    expect(combined).not.toContain("세 가지 보는 법(처음 말할 때");
    expect(question).toContain("세 가지 보는 법(처음 말할 때 이 뜻으로 한 번 풀어요)");
    expect(question).toMatch(/- 이 사주에서 (?:나무|불|흙|쇠|물)(?:은|는) '[^']+' 자리예요/u);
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

describe("material fixes after the external editorial review (P21)", () => {
  const callOf = (reading: FullReading, concern: Concern, id: string) => {
    const plan = buildBookPlan(reading, concern);
    const call = plan.calls.find((c) => c.chapters.includes(id as never));
    if (!call) throw new Error(id);
    return { plan, call };
  };
  const only = (reading: FullReading, concern: Concern, id: string) => {
    const { plan, call } = callOf(reading, concern, id);
    return bookMaterial({ reading, plan, call, chapters: [id as never], concernText: "남는 돈이 없어요." });
  };

  it("gives the intro the surface counts the evidence panel shows, and calls only the largest 'many'", () => {
    for (const reading of readings.filter((_, i) => i % 25 === 0)) {
      const intro = only(reading, null, "intro");
      const id = reading.story.id;
      expect(intro, id).not.toContain("겉으로 많이 드러난 차례");
      const counts = reading.chart.elementCounts;
      for (const [e, word] of [
        ["목", "나무"],
        ["화", "불"],
        ["토", "흙"],
        ["금", "쇠"],
        ["수", "물"],
      ] as const) {
        const ko = ["없음", "하나", "둘", "셋", "넷", "다섯", "여섯", "일곱", "여덟"][counts[e]];
        expect(intro, id).toContain(`${word} ${ko}`);
      }
      const max = Math.max(...Object.values(counts));
      const line = intro.split("\n").find((l) => l.startsWith("- 가장 많은 것: ")) ?? "";
      for (const word of /: ([가-힣·]+) —/u.exec(line)?.[1]?.split("·") ?? []) {
        expect(counts[ELEMENT_BY_WORD[word] ?? "목"], `${id} ${word}`).toBe(max);
      }
      expect(intro, id).toMatch(/풀이\(처음 쓸 때 괄호 안에 이 말 그대로\): /u);
    }
  });

  it("gives the ritual chapter one 'when' line per lens with the life meaning, and bans irreversible acts", () => {
    for (const reading of readings.filter((_, i) => i % 25 === 0)) {
      const ritual = only(reading, null, "ritual");
      const id = reading.story.id;
      const whens = ritual
        .split("\n")
        .filter((l) => /^- .+\((힘의 균형|계절의 온도|타고난 틀)\) → /u.test(l));
      expect(whens.length, id).toBeGreaterThanOrEqual(1);
      for (const line of whens) {
        const [, lensWord = "", word = ""] =
          /\((힘의 균형|계절의 온도|타고난 틀)\) → ([가-힣]+):/u.exec(line) ?? [];
        expect(wants(reading, lensWord, word), `${id} ${line}`).toBe(true);
        expect(line, id).toMatch(/자리예요$/u);
      }
      expect(ritual, id).toContain("되돌릴 수 없는 행동");
      if (whens.length < 3) expect(ritual, id).toContain("줄이 셋보다 적으면");
    }
  });

  it("tells the years chapter when the decade around a year reads differently from the year", () => {
    let split = 0;
    for (const reading of readings.filter((_, i) => i % 10 === 0)) {
      const years = only(reading, null, "years");
      if (years.includes("10년 흐름:")) {
        split += 1;
        expect(years).toContain("섞지 말고 '10년 전체는 ~, 그해 한 해는 ~'처럼 나눠 말해요");
      }
    }
    expect(split).toBeGreaterThan(0);
  });

  it("feeds chapter 6 the current decade when a compared decade is a past childhood", () => {
    let seen = 0;
    for (const reading of readings) {
      const plan = buildBookPlan(reading, null);
      const { hardship, peace, current, mode } = plan.contrast;
      const childhood = [hardship, peace].some((d) => d?.lifeStage === "childhood" && d.when !== "now");
      if (mode !== "both" || !childhood || !current) continue;
      if ([hardship, peace].some((d) => d?.startYear === current.startYear)) continue;
      const text = only(reading, null, "contrast-times");
      expect(text, reading.story.id).toContain("지금의 큰 흐름(대비용)");
      seen += 1;
      if (seen > 20) break;
    }
    expect(seen).toBeGreaterThan(0);
  });
});

describe("new checks after the external editorial review (P21)", () => {
  const body: CheckContext = {
    mode: "body",
    allowedNumbers: [2026],
    concernKind: null,
    concernText: null,
    glossedTerms: [],
    computed: { structureName: "건록격", climatePrimary: "병화" },
    priorActions: [],
  };
  const codes = (text: string, context: CheckContext = body) =>
    checkText(text, context).violations.map((v) => [v.rule, v.severity, v.code]);

  it("hard-flags irreversible acts but passes the advice not to do them", () => {
    expect(codes("오래된 문자메시지를 말끔하게 삭제해 보세요.")).toContainEqual([
      "W06",
      "hard",
      "irreversible",
    ]);
    expect(codes("휴대폰 사진첩의 사진을 지워 보세요.")).toContainEqual(["W06", "hard", "irreversible"]);
    expect(codes("쓰지 않는 구독은 해지해 보세요.")).toContainEqual(["W06", "hard", "irreversible"]);
    expect(codes("서운한 사람과는 연락을 끊어 보세요.")).toContainEqual(["W06", "hard", "irreversible"]);
    expect(codes("중요한 기록은 지우지 말고 한곳에 모아 두세요.")).toEqual([]);
    expect(codes("마음이 따뜻해지는 시간을 가져 보세요.")).toEqual([]);
    expect(
      codes("오래된 메시지를 삭제해 보세요.", { ...body, mode: "caption", allowedNumbers: [] }),
    ).toContainEqual(["W06", "hard", "irreversible"]);
  });

  it("notes 겉기운·속기운, star and classic names, and childhood guesses without rewriting", () => {
    expect(codes("겉기운은 짐이 되고 속기운은 보탬이 돼요.")).toEqual([["W10", "soft", "plain-jargon"]]);
    expect(codes("문창귀인과 화개가 함께 있어요.")).toEqual([["W10", "soft", "star-names"]]);
    expect(codes("궁통보감으로 보면 물이 필요해요.")).toEqual([["W10", "soft", "classic-names"]]);
    expect(codes("도화지에 그림을 그려 보세요.")).toEqual([]);
    expect(codes("어린 시절에는 주변 어른들의 눈치를 살폈을 수 있어요.")).toEqual([
      ["W15", "soft", "childhood-guess"],
    ]);
    expect(codes("어린 시절의 그 시기는 계산에서 짐이 되는 쪽이 컸어요.")).toEqual([]);
  });

  it("tells the book prompt to lead with the conclusion, use 'for example' scenes and name the period", () => {
    expect(BODY_SYSTEM).toContain("결론을 먼저 말하고 이유와 생활 장면으로 풀어요");
    expect(BODY_SYSTEM).toContain("'예를 들어 ~라면'으로 한 번 이상 써요");
    expect(BODY_SYSTEM).toContain("어느 시기(그 달·그해·그 10년)의 흐름인지 늘 밝혀요");
    expect(BODY_SYSTEM).toContain("'겉기운'·'속기운'");
    expect(BODY_SYSTEM).toContain("별 이름(문창귀인");
    expect(BODY_SYSTEM).not.toContain("일상 비유로 풀어 써요");
  });
});

describe("childhood decades and lived-experience wording (P22)", () => {
  it("gives a past childhood decade only the weight of the flow, not adult life areas", () => {
    let seen = 0;
    for (const reading of readings) {
      const plan = buildBookPlan(reading, null);
      const h = plan.contrast.hardship;
      if (h?.when !== "past" || h.lifeStage !== "childhood") continue;
      const call = plan.calls.find((c) => c.chapters.includes("contrast-times"));
      if (!call) continue;
      const text = bookMaterial({ reading, plan, call, chapters: ["contrast-times"], concernText: null });
      const block = text.split("- 고단할 수 있는 시절: ")[1]?.split(/\n- /u)[0] ?? "";
      expect(block, reading.story.id).toContain("흐름: ");
      expect(block, reading.story.id).not.toMatch(/받쳐 주는 쪽: |짐이 되는 쪽: |눈여겨볼 점: /u);
      expect(block, reading.story.id).toContain("어린 시절이라 돈·일·책임 같은 생활 영역으로 풀지 않고");
      seen += 1;
      if (seen >= 15) break;
    }
    expect(seen).toBeGreaterThan(0);
  });

  it("notes a computed flow told as something the reader lived through", () => {
    const body: CheckContext = {
      mode: "body",
      allowedNumbers: [],
      concernKind: null,
      concernText: null,
      glossedTerms: [],
      computed: { structureName: "건록격", climatePrimary: "병화" },
      priorActions: [],
    };
    const codes = (text: string) => checkText(text, body).violations.map((v) => [v.rule, v.severity, v.code]);
    // P24: 지어낸 과거 경험은 hard(문장 하나만 고친다)
    expect(codes("이전 시기에 겪었던 엇갈림이 잦아들어요.")).toEqual([["W15", "hard", "past-experience"]]);
    expect(codes("예전처럼 밤을 새우며 혼자 버티지 마세요.")).toContainEqual([
      "W15",
      "hard",
      "past-experience",
    ]);
    expect(codes("계산에서는 엇갈리는 흐름이었어요.")).toEqual([]);
    expect(BODY_SYSTEM).toContain("계산의 흐름을 독자가 실제로 겪은 일처럼 쓰지 않아요");
  });
});

describe("narrative confident style (P24)", () => {
  const body: CheckContext = {
    mode: "body",
    allowedNumbers: [10, 2027, 2028, 2031, 2034],
    concernKind: null,
    concernText: null,
    glossedTerms: [],
    computed: { structureName: "건록격", climatePrimary: "병화" },
    priorActions: [],
  };
  const codes = (text: string) => checkText(text, body).violations.map((v) => [v.rule, v.severity, v.code]);

  it("lets period flows be told with confidence", () => {
    expect(codes("2027년, 새로운 10년의 막이 올라요.")).toEqual([]);
    expect(codes("2028년, 오랫동안 갈고닦은 재능이 마침내 세상에 모습을 드러내요.")).toEqual([]);
    expect(codes("2031년, 관계와 인연의 의미가 한층 깊어지는 해예요.")).toEqual([]);
    expect(codes("2034년, 순탄하던 길에 거센 바람이 불어와요.")).toEqual([]);
  });

  it("rewrites concrete events stated as facts, but not hypotheticals, negations or worries", () => {
    expect(codes("2031년에 결혼해요.")).toContainEqual(["W05", "hard", "event-claim"]);
    expect(codes("2028년에는 승진하게 돼요.")).toContainEqual(["W05", "hard", "event-claim"]);
    expect(codes("이 해에 창업에 성공해요.")).toContainEqual(["W05", "hard", "event-claim"]);
    expect(codes("예를 들어 이직을 고민한다면 범위를 먼저 정해 보세요.")).toEqual([]);
    expect(codes("마음이 급하다고 퇴사하지 마세요.")).toEqual([]);
    expect(codes("결혼을 준비하는 해라면 서두르지 않아요.")).toEqual([]);
  });

  it("notes paragraphs with several very long sentences", () => {
    const long = `${"가".repeat(95)}요. ${"나".repeat(95)}요.`;
    expect(codes(long)).toContainEqual(["W20", "soft", "long-sentences"]);
    expect(codes(`${"가".repeat(95)}요. 짧아요.`)).not.toContainEqual(["W20", "soft", "long-sentences"]);
  });

  it("notes repeated disclaimers and paragraphs full of hedges", () => {
    expect(codes("실제로 일어날지는 알 수 없어요.")).toContainEqual(["W19", "soft", "disclaimer"]);
    expect(codes("이것은 예측이 아니라 참고용이에요.")).toContainEqual(["W19", "soft", "disclaimer"]);
    expect(codes("도움이 될 수 있어요. 바뀔 수 있어요. 가능성이 보여요. 나아질 수 있어요.")).toContainEqual([
      "W19",
      "soft",
      "hedge-dense",
    ]);
  });

  it("tells the book prompt to narrate flows and never state events or invent the past", () => {
    expect(BODY_SYSTEM).toContain("서사적 확정형은 쓰고, 사실 확정형은 쓰지 않아요");
    expect(BODY_SYSTEM).toContain("2027년, 새로운 10년의 막이 올라요.");
    expect(BODY_SYSTEM).toContain("면책 문장은 본문에 쓰지 않아요");
    expect(BODY_SYSTEM).toContain("재미를 위해 흐름을 바꾸지 않아요");
    expect(BODY_SYSTEM).toContain("그 시기를 여는 첫 문장은 연도·시기로 시작하는 이야기 문장으로 써요");
    expect(BODY_SYSTEM).toContain("비유만 늘어놓고 뜻을 비워 두지 않아요");
    expect(BODY_SYSTEM).toContain("결말을 정해 주지 않아요");
    expect(BODY_SYSTEM).not.toContain("'~하게 될 거예요' 대신 '~한다면', '~할 수 있어요'로 써요");
  });
});

describe("decade segments list each year's side (P24)", () => {
  it("names every year of the new decade with its own side and marks years that differ from the segment", () => {
    let differing = 0;
    for (const reading of readings.filter((_, i) => i % 50 === 0)) {
      const plan = buildBookPlan(reading, null);
      const call = plan.calls.find((c) => c.chapters.includes("new-decade"));
      if (!call) continue;
      const text = bookMaterial({ reading, plan, call, chapters: ["new-decade"], concernText: null });
      for (const year of plan.newDecade.years)
        expect(text, reading.story.id).toMatch(new RegExp(`${year}년 (보탬|짐|엇갈림)`, "u"));
      differing += (text.match(/구간과 달라요/gu) ?? []).length;
      for (const run of text.match(/\p{Nd}+/gu) ?? [])
        expect(call.allowedNumbers, `${reading.story.id} ${run}`).toContain(Number(run));
    }
    expect(differing).toBeGreaterThan(0);
  });
});
