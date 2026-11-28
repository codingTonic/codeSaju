// 정답 데이터가 덮지 못하는 규칙과 경계값. docs/rules/02-interpretation.md가 "단위 테스트로 확인"이라 적은 것들.
import { describe, expect, it } from "vitest";
import {
  attachParticle,
  buildCrossing,
  buildLuck,
  buildStory,
  buildSynthesis,
  type Category,
  forceVerdict,
  lensValues,
  luckLens,
  luckLensValues,
  natalOf,
  objectParticle,
  pickDecades,
  pickParticle,
  pickUseful,
  plainTies,
  rolesFor,
  STRUCTURE_RULES,
  summaryEvidence,
  summaryPick,
  supportRatio,
  TONE_STEMS,
  TONES,
  toneGroupOfKey,
  toneGroupOfPhrase,
  toneKeyOf,
  toneKeyOfPhrase,
  weigh,
  whenOf,
} from "../src/interpretation/index.ts";
import type { Decade, Element } from "../src/types.ts";
import { build, goldenCases, REFERENCE_DATE } from "./interpretation.helpers.ts";

const ELEMENTS: Element[] = ["목", "화", "토", "금", "수"];

function caseOf(id: string) {
  const found = goldenCases().find((item) => item.input.id === id);
  if (!found?.chart) throw new Error(`no golden chart for ${id}`);
  return { input: found.input, chart: found.chart, ...build(found.input, found.chart) };
}

describe("강약 비율의 부동소수 경계 (결정 T5)", () => {
  it("r1273: 산술상 0.5지만 문서 순서대로 더하면 0.49999999999999994 → 신약", () => {
    const { chart, story } = caseOf("r1273");
    const ratio = supportRatio(weigh(natalOf(chart)).byCategory);
    expect(ratio).toBe(0.49999999999999994);
    expect(ratio).toBeLessThan(0.5);
    expect(story.force.ratio).toBe(ratio);
    expect(story.force.side).toBe("신약");
    expect(story.force.verdict).toBe("중화에 가까운 신약");
    expect(story.force.lean).toBe(-0.3);
  });

  it.each(["r0092", "r0202", "r1115", "r1509"])("%s: 정확히 0.5 → 신강", (id) => {
    const { story } = caseOf(id);
    expect(story.force.ratio).toBe(0.5);
    expect(story.force.side).toBe("신강");
    expect(story.force.verdict).toBe("중화에 가까운 신강");
    expect(story.force.lean).toBe(0.3);
  });

  it("경계값은 ≥ 로 비교한다", () => {
    expect(forceVerdict(0.75)).toBe("매우 강한 신강");
    expect(forceVerdict(0.55)).toBe("신강");
    expect(forceVerdict(0.5)).toBe("중화에 가까운 신강");
    expect(forceVerdict(0.49999999999999994)).toBe("중화에 가까운 신약");
    expect(forceVerdict(0.45)).toBe("중화에 가까운 신약");
    expect(forceVerdict(0.25)).toBe("신약");
    expect(forceVerdict(0.24999)).toBe("매우 약한 신약");
  });
});

describe("억부 용신 고르기", () => {
  const weights = (values: Partial<Record<Category, number>>): Record<Category, number> => ({
    비겁: 0,
    식상: 0,
    재성: 0,
    관성: 0,
    인성: 0,
    ...values,
  });

  it("신강: 인성이 비겁보다 클 때만 인성이 까닭(같으면 비겁)", () => {
    expect(pickUseful(weights({ 비겁: 2, 인성: 2, 관성: 1 }), true)).toEqual({
      cause: "비겁",
      useful: "관성",
    });
    expect(pickUseful(weights({ 비겁: 2, 인성: 3, 재성: 0.5 }), true)).toEqual({
      cause: "인성",
      useful: "재성",
    });
  });

  it("신약: 까닭의 동점은 관성 → 식상 → 재성 순서에서 앞선 것", () => {
    expect(pickUseful(weights({ 관성: 2, 식상: 2, 재성: 2, 인성: 1 }), false).cause).toBe("관성");
    expect(pickUseful(weights({ 관성: 1, 식상: 2, 재성: 2, 인성: 1 }), false).cause).toBe("식상");
    expect(pickUseful(weights({ 재성: 2, 비겁: 1 }), false)).toEqual({ cause: "재성", useful: "비겁" });
  });

  it("후보는 무게 0.5 이상 → 0 초과 → 첫째 순서로 고른다", () => {
    expect(pickUseful(weights({ 비겁: 3, 관성: 0.3, 식상: 0.5 }), true).useful).toBe("식상");
    expect(pickUseful(weights({ 비겁: 3, 재성: 0.1 }), true).useful).toBe("재성");
    expect(pickUseful(weights({ 비겁: 3 }), true).useful).toBe("관성");
  });

  it("다섯 역할의 오행은 서로 다르다", () => {
    for (const day of ELEMENTS) {
      for (const useful of ELEMENTS) {
        const roles = rolesFor(day, useful);
        expect(new Set(Object.values(roles).map((role) => role.element)).size).toBe(5);
      }
    }
  });
});

describe("crossing", () => {
  const roles = rolesFor("목", "화"); // 용신 화, 희신 목, 기신 수, 구신 금, 한신 토

  it("세 렌즈가 겹치지 않고 충돌도 없으면 apart (정답 데이터에 없음, 결정 T8)", () => {
    const crossing = buildCrossing(
      { roles },
      { primaryElement: "토" },
      {
        wanted: { "적천수 억부": ["화", "목"], "궁통보감 조후": ["토"], "자평진전 격국": [] },
        agree: {},
        allThree: [],
      },
    );
    expect(crossing).toEqual({ kind: "apart", agree: [], conflict: null });
  });

  it("agree여도 conflict를 싣는다", () => {
    // 격국이 화·수를 찾는다: 화는 억부·조후와 겹쳐 셋 일치, 수는 기신이라 충돌
    const synthesis = buildSynthesis(
      "목",
      { roles },
      { primaryElement: "화" },
      {
        helpers: [
          { target: "식상", visible: true, presence: "" },
          { target: "인성", visible: true, presence: "" },
        ],
      },
    );
    expect(synthesis.allThree).toEqual(["화"]);
    expect(buildCrossing({ roles }, { primaryElement: "화" }, synthesis)).toEqual({
      kind: "agree",
      agree: ["화"],
      conflict: { lens: "격국", element: "수" },
    });
  });

  it("조후 1순위가 기신·구신이면 조후 충돌이 격국보다 먼저다", () => {
    const synthesis = buildSynthesis(
      "목",
      { roles },
      { primaryElement: "수" },
      {
        helpers: [{ target: "관성", visible: false, presence: "" }],
      },
    );
    expect(buildCrossing({ roles }, { primaryElement: "수" }, synthesis)).toMatchObject({
      kind: "conflict",
      conflict: { lens: "조후", element: "수" },
    });
  });

  it("두 렌즈만 겹치면 partial, agree는 목화토금수 순서", () => {
    const synthesis = buildSynthesis(
      "목",
      { roles },
      { primaryElement: "토" },
      {
        helpers: [
          { target: "재성", visible: true, presence: "" },
          { target: "식상", visible: true, presence: "" },
        ],
      },
    );
    expect(buildCrossing({ roles }, { primaryElement: "토" }, synthesis)).toEqual({
      kind: "partial",
      agree: ["화", "토"],
      conflict: null,
    });
  });

  it("실제 격 규칙으로는 apart가 나올 수 없다(돕는 글자가 늘 하나 이상이라서)", () => {
    const kinds = new Set<string>();
    for (const day of ELEMENTS) {
      for (const useful of ELEMENTS) {
        for (const primaryElement of ELEMENTS) {
          for (const rule of Object.values(STRUCTURE_RULES)) {
            const force = { roles: rolesFor(day, useful) };
            const helpers = rule.helpers.map((target) => ({ target, visible: true, presence: "" }));
            const synthesis = buildSynthesis(day, force, { primaryElement }, { helpers });
            kinds.add(buildCrossing(force, { primaryElement }, synthesis).kind);
          }
        }
      }
    }
    expect([...kinds].sort()).toEqual(["agree", "conflict", "partial"]);
  });
});

describe("toneKey와 평가 문구", () => {
  it("도움 개수 − 부담 개수로 정한다", () => {
    expect(toneKeyOf(["도움", "도움", "도움"])).toBe("support");
    expect(toneKeyOf(["도움", "도움", "중립"])).toBe("support");
    expect(toneKeyOf(["도움", "도움", "부담"])).toBe("lean_support");
    expect(toneKeyOf(["도움", "엇갈림", "중립"])).toBe("lean_support");
    expect(toneKeyOf(["부담", "엇갈림", "중립"])).toBe("lean_burden");
    expect(toneKeyOf(["부담", "부담", "엇갈림"])).toBe("burden");
    expect(toneKeyOf(["도움", "부담", "중립"])).toBe("mixed");
    expect(toneKeyOf(["엇갈림", "중립", "중립"])).toBe("mixed");
    expect(toneKeyOf(["중립", "중립", "중립"])).toBe("even");
  });

  it("키 ↔ 문구 ↔ 핵심 어구가 짝을 이룬다", () => {
    expect(TONES).toEqual({
      support: "도움이 겹치는 구간",
      lean_support: "도움 쪽으로 기운 구간",
      burden: "부담이 겹치는 구간",
      lean_burden: "부담 쪽으로 기운 구간",
      mixed: "평가가 엇갈리는 구간",
      even: "쏠림이 적은 구간",
    });
    for (const [key, phrase] of Object.entries(TONES)) {
      expect(toneKeyOfPhrase(phrase)).toBe(key);
      expect(phrase.startsWith(TONE_STEMS[key as keyof typeof TONES])).toBe(true);
    }
    expect(toneKeyOfPhrase("모르는 문구")).toBeNull();
  });
});

describe("plain_tie: 운의 합·충을 쉬운 말로 (정답 데이터 없음)", () => {
  it("같은 자리의 천간·지지 관계는 한 줄로 합친다", () => {
    expect(
      plainTies([
        { name: "병신합", with: "month" },
        { name: "자오충", with: "month" },
      ]),
    ).toEqual(["태어난 달의 글자와 묶이는·부딪히는 관계"]);
  });

  it("겸한 종류를 모두 읽고, 처음 나온 자리 순서를 지키며, 종류는 중복 없이 합친다", () => {
    expect(
      plainTies([
        { name: "자오충(형 겸함)", with: "day" },
        { name: "갑기합", with: "year" },
        { name: "인사형(해 겸함)", with: "day" },
        { name: "미술형(파 겸함)", with: "time" },
      ]),
    ).toEqual([
      "태어난 날의 글자와 부딪히는·긴장하는·서운함이 쌓이는 관계",
      "태어난 해의 글자와 묶이는 관계",
      "태어난 시의 글자와 긴장하는·어긋나는 관계",
    ]);
  });

  it("이름의 셋째 글자부터 본다: 해해형의 '해'는 지지 읽기라 종류가 아니다", () => {
    expect(plainTies([{ name: "해해형", with: "month" }])).toEqual(["태어난 달의 글자와 긴장하는 관계"]);
    expect(plainTies([{ name: "신해해", with: "month" }])).toEqual([
      "태어난 달의 글자와 서운함이 쌓이는 관계",
    ]);
  });

  it("삼합·방합 완성은 label 끝 괄호의 오행으로 쓴다", () => {
    const { chart, story } = caseOf("r0000");
    const relations = luckLens(natalOf(chart), story, "丙午").relations;
    expect(relations.at(-1)).toEqual({
      name: "인오술 삼합",
      with: "chart",
      label: "원국의 인·술과 인오술 삼합(화) 완성",
    });
    expect(plainTies(relations)).toEqual([
      "태어난 해의 글자와 부딪히는 관계",
      "태어난 달의 글자와 묶이는 관계",
      "태어난 날의 글자와 부딪히는 관계",
      "타고난 사주의 두 글자와 모여 화 기운을 이루는 관계",
    ]);
  });

  it("모르는 자리는 '타고난 사주', 종류 글자가 없으면 '얽히는'", () => {
    expect(plainTies([{ name: "갑을", with: "elsewhere" as "year" }])).toEqual([
      "타고난 사주의 글자와 얽히는 관계",
    ]);
    expect(plainTies([])).toEqual([]);
  });
});

describe("조사", () => {
  it("으로/로: 받침이 없거나 ㄹ받침이면 로 (정답 데이터 없음)", () => {
    expect(attachParticle("물", "으로", "로")).toBe("물로");
    expect(attachParticle("불", "으로", "로")).toBe("불로");
    expect(attachParticle("책임", "으로", "로")).toBe("책임으로");
    expect(attachParticle("나무", "으로", "로")).toBe("나무로");
  });

  it("다른 조사는 받침 유무만 본다(끝 공백은 떼고)", () => {
    expect(attachParticle("물", "을", "를")).toBe("물을");
    expect(attachParticle("쇠", "을", "를")).toBe("쇠를");
    expect(attachParticle("불", "이", "가")).toBe("불이");
    expect(attachParticle("나무", "과", "와")).toBe("나무와");
    expect(attachParticle("흙 ", "은", "는")).toBe("흙 은");
  });

  it("한글이 아닌 끝 글자와 빈 문자열은 받침 없음", () => {
    expect(pickParticle("", "을", "를")).toBe("를");
    expect(pickParticle("ABC", "을", "를")).toBe("를");
    expect(pickParticle("2026", "이", "가")).toBe("가");
  });

  it("목적격 조사는 괄호 풀이를 떼고 고른다", () => {
    expect(objectParticle("신강")).toBe("을");
    expect(objectParticle("사화(巳火)")).toBe("를");
    expect(objectParticle("정관 (正官)")).toBe("을");
    expect(objectParticle("금(金·水)")).toBe("을");
    // 한글 괄호는 풀이가 아니다
    expect(objectParticle("관성(나무)")).toBe("를");
  });
});

describe("무료 요약 선택 (11b절)", () => {
  it("toneGroup: 도움 쪽 → support, 부담 쪽 → burden, 그 밖 → mixed", () => {
    expect(toneGroupOfKey("support")).toBe("support");
    expect(toneGroupOfKey("lean_support")).toBe("support");
    expect(toneGroupOfKey("burden")).toBe("burden");
    expect(toneGroupOfKey("lean_burden")).toBe("burden");
    expect(toneGroupOfKey("mixed")).toBe("mixed");
    expect(toneGroupOfKey("even")).toBe("mixed");
    expect(toneGroupOfKey(null)).toBe("mixed");
    expect(toneGroupOfPhrase("도움 쪽으로 기운 구간")).toBe("support");
    expect(toneGroupOfPhrase("부담이 겹치는 구간")).toBe("burden");
    expect(toneGroupOfPhrase("모르는 문구")).toBe("mixed");
    expect(toneGroupOfPhrase(undefined)).toBe("mixed");
  });

  it("strong: side가 신약이 아니면(없어도) true", () => {
    expect(summaryPick("신강", "burden")).toEqual({ strong: true, toneGroup: "burden" });
    expect(summaryPick("신약", null)).toEqual({ strong: false, toneGroup: "mixed" });
    expect(summaryPick(undefined, "even")).toEqual({ strong: true, toneGroup: "mixed" });
  });

  it("근거 문장을 순서대로 조립한다", () => {
    const { story, luck, chart } = caseOf("r0000");
    const month = {
      branch: chart.pillars.month.zhi,
      branchKo: chart.pillars.month.zhiKo,
      element: chart.pillars.month.zhiElement,
    };
    const current = chart.luck.decades.find((d) => d.ganzhi === luck.currentDecade?.ganZhi);
    if (!current || !luck.currentDecade) throw new Error("r0000 has a current decade");
    expect(
      summaryEvidence({
        dayMaster: story.dayMaster,
        verdict: story.force.verdict,
        month,
        currentDecade: { ...luck.currentDecade, ganZhiKo: current.ganzhiKo },
      }),
    ).toBe(
      "일간 경금(庚金), 적천수 기준 신약, 태어난 달 해수(亥水)를 바탕으로 기질을 골랐고, " +
        "지금 대운 을묘(乙卯) 2021~2031년이 평가가 엇갈리는 구간이라 고민을 볼 방향을 골랐어요.",
    );
    expect(summaryEvidence({ dayMaster: story.dayMaster, month, currentDecade: null })).toBe(
      "일간 경금(庚金), 태어난 달 해수(亥水)를 바탕으로 기질을 골랐고, " +
        "지금 대운이 계산되지 않아 평가가 엇갈리는 흐름으로 보고 방향을 골랐어요.",
    );
  });

  it("받침 있는 월지 오행이면 '을'", () => {
    expect(
      summaryEvidence({
        dayMaster: { stem: "甲", stemKo: "갑", element: "목" },
        month: { branch: "申", branchKo: "신", element: "금" },
        currentDecade: null,
      }),
    ).toContain("태어난 달 신금(申金)을 바탕으로");
  });
});

describe("지금·다음·새 대운 (01 문서 13.4절)", () => {
  const decade = (startDate: string, endDate: string, ganzhi: string): Decade => ({
    ganzhi,
    ganzhiKo: "",
    ganTenGod: "비견",
    zhiTenGod: "비견",
    startYear: Number(startDate.slice(0, 4)),
    endYear: Number(startDate.slice(0, 4)) + 9,
    startAge: 1,
    endAge: 10,
    startDate,
    endDate,
  });
  const decades = [
    decade("2014-12-01", "2024-11-30", "甲子"),
    decade("2024-12-01", "2034-11-30", "乙丑"),
    decade("2034-12-01", "2044-11-30", "丙寅"),
  ];

  it("시작 뒤 730일 안이면 지금 대운이 새 대운이다", () => {
    // 2024-12-01 + 729일 = 2026-11-30
    const picks = pickDecades(decades, "2026-11-30");
    expect(picks.current?.ganzhi).toBe("乙丑");
    expect(picks.fresh?.ganzhi).toBe("乙丑");
    expect(picks.freshYears).toEqual([2024, 2025, 2026, 2027, 2028, 2029, 2030, 2031, 2032, 2033]);
  });

  it("730일째부터는 다음 대운이 새 대운이다", () => {
    const picks = pickDecades(decades, "2026-12-01");
    expect(picks.current?.ganzhi).toBe("乙丑");
    expect(picks.next?.ganzhi).toBe("丙寅");
    expect(picks.fresh?.ganzhi).toBe("丙寅");
    expect(picks.freshYears[0]).toBe(2034);
  });

  it("다음 대운이 없으면 지금 대운, 둘 다 없으면 없음", () => {
    expect(pickDecades(decades, "2040-01-01").fresh?.ganzhi).toBe("丙寅");
    expect(pickDecades(decades, "2050-01-01")).toEqual({
      current: null,
      next: null,
      fresh: null,
      freshYears: [],
    });
    const before = pickDecades(decades, "2010-01-01");
    expect(before.current).toBeNull();
    expect(before.fresh?.ganzhi).toBe("甲子");
  });

  it("when은 날짜 경계를 포함한다", () => {
    const [first] = decades;
    if (!first) throw new Error("unreachable");
    expect(whenOf(first, "2014-11-30")).toBe("later");
    expect(whenOf(first, "2014-12-01")).toBe("now");
    expect(whenOf(first, "2024-11-30")).toBe("now");
    expect(whenOf(first, "2024-12-01")).toBe("past");
  });
});

describe("lens_values 계산 대조표 (정답 데이터 없음, 원본 파이썬 출력과 대조한 값)", () => {
  it("r0000: 값이 '없음'인 칸은 빠지고 대운은 무리마다 앞 3개", () => {
    const { chart, story } = caseOf("r0000");
    expect(lensValues(chart, story)).toEqual({
      center: { label: "경금 일간", gan_element: "경금" },
      year: { gan_zhi_ko: "임술", stem_ten_god: "식신", branch_main_ten_god: "편인" },
      month: { gan_zhi_ko: "신해", stem_ten_god: "겁재", branch_main_ten_god: "식신" },
      day: { gan_zhi_ko: "경자", stem_ten_god: "일간", branch_main_ten_god: "상관" },
      time: { gan_zhi_ko: "무인", stem_ten_god: "편인", branch_main_ten_god: "편재" },
      skeleton: {
        day_master: "경금",
        month_ten_god: "식신",
        stem_ten_gods: "식신·겁재·편인",
        main_ten_gods: "편인·식신·상관·편재",
        hidden_only: "편관·정관",
        missing: "비견·정재·정인",
        spouse_star: "재성",
        spouse_palace_ten_god: "상관",
        stage_year: "쇠",
        stage_month: "병",
        stage_day: "사",
        stage_time: "절",
      },
      structure: { name: "식신격", mode: "순용", verdict: "성격과 파격 요소가 함께 있는 편" },
      season: { season: "초겨울", primary: "정화", supporting: "병화" },
      force: {
        verdict: "신약",
        side: "신약",
        deukryeong: "실령",
        deukji: "실지",
        deukse: "득세",
        용신: "인성",
        희신: "관성",
        기신: "재성",
        구신: "식상",
        한신: "비겁",
        용신_오행: "토",
        희신_오행: "화",
        기신_오행: "목",
        구신_오행: "수",
        한신_오행: "금",
      },
      encyclopedia: {
        stars: "문창귀인·역마",
        void: "진·사",
        nayin_year: "대해수",
        nayin_month: "차천금",
        nayin_day: "벽상토",
        nayin_time: "성두토",
      },
      relations: { names: "인해합(파 겸함)" },
      // all_three는 "없음"이라 빠졌다
      synthesis: { agree: "화", agree_화: "억부·조후" },
      // 지난 대운과 90세 뒤 대운은 빠지고, 부담 쪽 대운이 없어 burden_* 칸이 없다
      decade_map: {
        support_1: "2031~2041년 병진 대운",
        support_2: "2041~2051년 정사 대운",
        support_3: "2051~2061년 무오 대운",
      },
    });
  });

  it("시간 모름이면 시주 칸이 없다", () => {
    const { chart, story } = caseOf("r0030");
    const values = lensValues(chart, story);
    expect(values.time).toBeUndefined();
    expect(Object.keys(values.skeleton ?? {})).not.toContain("stage_time");
    expect(Object.keys(values.encyclopedia ?? {})).not.toContain("nayin_time");
  });

  it("운 항목: 관계가 있을 때만 lens.relations", () => {
    const { chart, story } = caseOf("r0000");
    const natal = natalOf(chart);
    expect(luckLensValues(luckLens(natal, story, "丙午"))).toEqual({
      "lens.force": "도움",
      "lens.season": "도움",
      "lens.structure": "중립",
      "lens.tone": "도움이 겹치는 구간",
      "lens.relations": "병임충·병신합·자오충·인오술 삼합",
    });
    expect(luckLensValues(luckLens(natal, story, "庚戌"))).toEqual({
      "lens.force": "도움",
      "lens.season": "중립",
      "lens.structure": "부담",
      "lens.tone": "평가가 엇갈리는 구간",
    });
  });
});

describe("순수 함수", () => {
  it("같은 입력이면 같은 결과이고 기준일은 인자로만 받는다", () => {
    const { input, chart, story, luck } = caseOf("r0000");
    const options = { gender: input.gender, referenceDate: REFERENCE_DATE };
    expect(buildStory(chart, options)).toEqual(story);
    expect(buildLuck(chart, story)).toEqual(luck);
    const later = buildStory(chart, { ...options, referenceDate: "2031-02-02" });
    expect(later.decades.find((d) => d.when === "now")?.ganZhi).toBe("丙辰");
    expect((later.specialDates[0]?.date ?? "") >= "2031-02-06").toBe(true);
  });
});
