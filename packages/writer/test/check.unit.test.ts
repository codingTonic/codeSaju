// 사례 파일 밖의 단위 테스트: 입력 전처리(T13), 새 자막 한도(design 4장), SequenceMatcher, 형·해 이름(T10), checkText 연결,
// 4단계 실측 뒤 추가한 W18~W20·W11 확장.
import { CAPTION_LINE_CHARS, CAPTION_SCENE_MAX_CHARS, type CaptionRule } from "@paseo/content";
import { describe, expect, it } from "vitest";
import {
  type CheckContext,
  checkCaptionLines,
  checkSimilarSentences,
  checkText,
  comparableSentences,
  hardViolations,
  MESSAGES,
  preprocess,
  SIMILAR_RATIO,
  sequenceRatio,
  tieNamesIn,
} from "../src/check/index.ts";

const body: CheckContext = {
  mode: "body",
  allowedNumbers: [10, 2026, 2027],
  concernKind: null,
  concernText: null,
  glossedTerms: [],
  computed: { structureName: "", climatePrimary: "" },
  priorActions: [],
};
const caption: CheckContext = { ...body, mode: "caption", allowedNumbers: [2026] };
const codes = (text: string, context: CheckContext = body) =>
  checkText(text, context).violations.map((v) => v.code);

describe("입력 전처리 (T13)", () => {
  it("U+FEFF를 지우고 U+0085를 줄바꿈으로 바꾼 뒤 앞뒤 공백을 자른다", () => {
    expect(preprocess("\uFEFF 정관이에요.\u0085")).toBe("정관이에요.");
    expect(preprocess("가\uFEFF나")).toBe("가나");
    expect(preprocess("가\u0085나")).toBe("가\n나");
  });

  it("NFC: 호환 한자는 통합 한자로, 풀어 쓴 한글은 모아 쓴 한글로", () => {
    expect(preprocess("\uF90A")).toBe("金");
    expect(preprocess("반드시".normalize("NFD"))).toBe("반드시");
  });

  it("checkText가 전처리한 글로 검사하고 돌려준다", () => {
    const result = checkText("\uFEFF정관(正官)은 규칙을 지키는 힘이에요.\u0085", body);
    expect(result.violations).toEqual([]);
    expect(result.text).toBe("정관(正官)은 규칙을 지키는 힘이에요.");
    expect(result.newGlossedTerms).toEqual(["정관"]);
  });

  it("괄호 밖 호환 한자와 풀어 쓴 한글 단정어도 잡는다", () => {
    expect(codes("\uF90A 기운이 든든해요.")).toEqual(["hanja"]);
    expect(codes("반드시 해 보세요.".normalize("NFD"))).toEqual(["certain-word"]);
    expect(codes("금(\uF90A) 기운이 든든해요.")).toEqual([]);
  });

  it("BOM만 있거나 공백뿐인 글은 빈 글(W13)", () => {
    expect(checkText("\uFEFF \u0085 ", body).violations.map((v) => [v.rule, v.code])).toEqual([
      ["W13", "empty-field"],
    ]);
  });
});

describe("자막 한도 (docs/content/design.md 4장)", () => {
  const scene = (
    seconds: number,
    lines: [number, number],
    mustInclude: string[] = [],
    decade: CaptionRule["decade"] = "forbidden",
  ): CaptionRule => ({
    lines,
    maxChars: Math.min(CAPTION_SCENE_MAX_CHARS, Math.floor(seconds * 6.3)),
    lineChars: CAPTION_LINE_CHARS,
    mustInclude,
    decade,
  });
  const seven = { id: "nature", caption: scene(7, [1, 2]) };
  const hook = { id: "hook", caption: { ...scene(3, [1, 1]), maxChars: CAPTION_LINE_CHARS[1] } };
  const ritual = { id: "ritual", caption: scene(5, [1, 2]) };
  const line = (n: number) => `${"가".repeat(n - 1)}요`;
  const check = (lines: string[], plan: { id: string; caption: CaptionRule }) =>
    checkCaptionLines(lines, plan).map((v) => v.code);

  it("한도 값: 줄당 12~22자, 7초 장면 44자, 맺음 31자, 첫 장면 22자", () => {
    expect(CAPTION_LINE_CHARS).toEqual([12, 22]);
    expect(seven.caption.maxChars).toBe(44);
    expect(ritual.caption.maxChars).toBe(31);
    expect(hook.caption.maxChars).toBe(22);
  });

  it("줄당 글자 수: 11·23자는 위반, 12·22자는 통과", () => {
    expect(check([line(12)], seven)).toEqual([]);
    expect(check([line(22)], seven)).toEqual([]);
    expect(check([line(11)], seven)).toEqual(["length"]);
    expect(check([line(23)], seven)).toEqual(["length"]);
  });

  it("장면 합계: 22+22=44자는 통과, 맺음 16+16=32자는 31자를 넘어 위반", () => {
    expect(check([line(22), line(22)], seven)).toEqual([]);
    expect(check([line(16), line(15)], ritual)).toEqual([]);
    expect(check([line(16), line(16)], ritual)).toEqual(["length"]);
  });

  it("줄 수: 7초 장면 3줄, 첫 장면 2줄은 위반", () => {
    expect(check([line(12), line(12), line(12)], seven)).toContain("line-count");
    expect(check([line(12), line(12)], hook)).toEqual(["line-count", "length"]);
  });

  it("앞뒤 공백을 자르고 코드포인트로 센다, 빈 줄은 버린다", () => {
    expect(check([`  ${line(12)}  `, "   "], seven)).toEqual([]);
    expect(check(["𠀀".repeat(12)], seven)).toEqual([]);
    expect(check(["", " "], seven)).toEqual(["empty-field"]);
  });

  it("꼭 들어갈 낱말(나를 돕는 기운의 낱말, 달마다 할 일의 '이번 달')", () => {
    const months = { id: "months", caption: scene(7, [1, 2], ["이번 달", "다음 달"]) };
    expect(check(["이번 달엔 천천히 걸어가요"], months)).toEqual(["must-include"]);
    expect(check(["이번 달과 다음 달엔 걸어가요"], months)).toEqual([]);
  });

  it("W21 decade-scene(P15): '대운'은 지금의 대운 장면에만, 그 장면에는 꼭", () => {
    const decade = { id: "decade", caption: scene(8, [1, 2], [], "required") };
    expect(check(["지금 대운은 보탬이 되는 흐름이에요"], decade)).toEqual([]);
    expect(check(["지금은 보탬이 되는 흐름이에요"], decade)).toEqual(["decade-missing"]);
    expect(check(["이 대운엔 짐이 무겁게 느껴져요"], seven)).toEqual(["decade-scene"]);
    const [missing] = checkCaptionLines(["지금은 보탬이 되는 흐름이에요"], decade);
    expect(missing?.rule).toBe("W21");
    expect(missing?.message).toContain("decade 장면(지금의 대운) 자막에 ‘대운’ 낱말을 넣으세요");
  });
  it("문구에 장면 id와 새 한도가 들어간다", () => {
    const [problem] = checkCaptionLines([line(23)], seven);
    expect(problem?.message).toBe("nature 장면 1번째 줄이 23자입니다. 줄마다 공백 포함 12~22자로 쓰세요.");
    expect(problem?.rule).toBe("W12");
    expect(problem?.severity).toBe("hard");
  });
});

describe("W21 자막의 대운 표기 (결정 P15)", () => {
  const noYears: CheckContext = { ...body, mode: "caption", allowedNumbers: [] };
  const w21 = (text: string, decade?: "required" | "forbidden") =>
    checkText(text, decade ? { ...noYears, decade } : noYears)
      .violations.filter((v) => v.rule === "W21")
      .map((v) => v.code);

  it("자막의 '십 년'은 장면과 관계없이 위반, '수십 년'은 넘긴다", () => {
    expect(w21("지금의 십 년은 고른 흐름이에요", "required")).toEqual(["decade-word"]);
    expect(w21("이어지는 십년 동안 천천히 가요")).toEqual(["decade-word"]);
    expect(w21("수십 년 묵은 나무처럼 단단해요")).toEqual([]);
    expect(checkText("지금의 십 년은 고른 흐름이에요", body).violations.map((v) => v.code)).not.toContain(
      "decade-word",
    );
  });

  it("'대운'은 forbidden 장면 줄에서만 위반(장면을 모르는 낱줄은 보지 않는다)", () => {
    expect(w21("지금 대운은 고른 흐름이에요", "forbidden")).toEqual(["decade-scene"]);
    expect(w21("지금 대운은 고른 흐름이에요", "required")).toEqual([]);
    expect(w21("지금 대운은 고른 흐름이에요")).toEqual([]);
  });

  it("자막의 숫자는 허용 연도가 없어 모두 W07", () => {
    expect(checkText("2025년부터 고른 흐름이에요", noYears).violations.map((v) => v.rule)).toContain("W07");
  });
});

describe("SequenceMatcher 비율 (Python difflib 값)", () => {
  it.each([
    ["# 일 안에 판단표를 완성합니다.", "# 일 안에 판단표를 완성합니다.", 1],
    ["저녁마다 산책을 이십 분 해 봅니다.", "아침마다 물을 한 잔 천천히 마십니다.", 0.43902439024390244],
    ["abcd", "bcde", 0.75],
    ["qabxcd", "abycdf", 0.6666666666666666],
    ["", "", 1],
    ["abc", "", 0],
    [
      "하루 한 번 창문을 열고 바람을 쐬어 보세요",
      "하루 한 번 창문을 열어 바람을 쐬어 봐요",
      0.8936170212765957,
    ],
    ["#일 안에 판단표를 완성합니다.", "# 일 안에 판단표를 완성합니다.", 0.9714285714285714],
    // b가 200자 이상이면 흔한 글자를 시작점 후보에서 뺀다(autojunk)
    ["가나다라마".repeat(50), "가나다라마바".repeat(40), 0.02040816326530612],
    [`나${"가".repeat(10)}`, `${"가".repeat(199)}나`, 0.009478672985781991],
    [`${"가".repeat(10)}나`, `나${"가".repeat(199)}나다`, 0.009389671361502348],
  ])("%s / %s", (a, b, ratio) => {
    expect(sequenceRatio(a, b)).toBe(ratio);
  });
});

describe("형·해 이름 (T10)", () => {
  it("형·해 이름을 합·충·파와 함께 나온 순서로 모은다", () => {
    expect(tieNamesIn("인사형과 자묘형, 자미해가 있고 자오충도 있어요.")).toEqual([
      "인사형",
      "자묘형",
      "자미해",
      "자오충",
    ]);
    expect(tieNamesIn("인사해(寅巳害)와 축오해는 서운함이 쌓이는 기운이에요.")).toEqual(["인사해", "축오해"]);
    expect(tieNamesIn("올해는 인사해가 들어와요.")).toEqual(["인사해"]);
  });

  it("일상어는 이름으로 보지 않는다", () => {
    for (const text of [
      "먼저 인사해 보세요.",
      "반갑게 인사해요.",
      "인사해도 괜찮아요.",
      "둘이 유사해도 달라요.",
      "기사형 글이에요.",
    ]) {
      expect(tieNamesIn(text), text).toEqual([]);
    }
  });

  it("checkText: W09 hard, 사전 문구에 이름 목록", () => {
    const [problem] = checkText("자미해가 있는 해예요.", body).violations;
    expect(problem).toMatchObject({ rule: "W09", severity: "hard", code: "pair-name" });
    expect(problem?.message).toContain(": 자미해.");
  });
});

describe("checkText 연결", () => {
  it("문구는 사전 문구 그대로, 장소가 있으면 괄호에 넣는다", () => {
    const [noPlace] = checkText("이 흐름은 오래 이어집니다.", body).violations;
    expect(noPlace?.message).toBe(
      "해요체로 끝내세요. ‘~합니다’·‘~습니다’ 대신 ‘~어요’·‘~지요’로 씁니다. 고칠 곳: ‘이 흐름은 오래 이어집니다’.",
    );
    const [withPlace] = checkText("이 흐름은 오래 이어집니다.", { ...body, place: "2장" }).violations;
    expect(withPlace?.message.startsWith("해요체로 끝내세요(2장).")).toBe(true);
    const [certain] = checkText("반드시 해 보세요.", body).violations;
    expect(certain?.message).toBe(MESSAGES.certain.replace("{quotes}", "‘반드시 해 보세요’"));
  });

  it("W03 auto: 앞에서 붙인 풀이는 지우고 고친 글을 돌려준다(재요청 없음)", () => {
    const result = checkText("정관(正官)이 중심이고 편관(偏官)도 있어요.", {
      ...body,
      glossedTerms: ["정관"],
    });
    expect(result.text).toBe("정관이 중심이고 편관(偏官)도 있어요.");
    expect(result.violations.map((v) => [v.rule, v.severity])).toEqual([["W03", "auto"]]);
    expect(hardViolations(result)).toEqual([]);
    expect(result.newGlossedTerms).toEqual(["편관"]);
  });

  it("W02 auto: 고전 이름의 풀이를 지운다, W16 auto: 이름표 밑줄을 공백으로", () => {
    const result = checkText("자평진전(子平眞詮)과 사주_요약을 함께 봐요.", body);
    expect(result.text).toBe("자평진전과 사주 요약을 함께 봐요.");
    expect(result.violations.map((v) => [v.rule, v.code, v.severity])).toEqual([
      ["W16", "spaced-label", "auto"],
      ["W02", "classic-gloss", "auto"],
      // P21: 본문의 고전 책 이름은 근거 칸 몫이라 기록만 한다
      ["W10", "classic-names", "soft"],
    ]);
  });

  it("자막 제목은 해요체 검사에서 빼고, 자막 모드는 괄호 풀이도 한자로 본다", () => {
    expect(codes("쇳덩이 하루가 꿈꿉니다", { ...caption, isTitle: true })).toEqual([]);
    expect(codes("쇳덩이 하루가 꿈꿉니다", caption)).toEqual(["formal-ending"]);
    expect(codes("정관(正官)의 마음을 지녔어요.", caption)).toEqual(["hanja"]);
  });

  it("W11: 행동 칸(isAction)과 목록 줄을 행동 줄로 모으고, 앞 줄과 0.94 이상이면 hard", () => {
    const first = checkText("14일 동안 지출을 적어 보세요.", {
      ...body,
      isAction: true,
      allowedNumbers: [14],
    });
    expect(first.actions).toEqual(["#일 동안 지출을 적어 보세요."]);
    const again = checkText("- 7일 동안 지출을 적어 보세요.\n- 저녁마다 물을 한 잔 천천히 마셔요.", {
      ...body,
      allowedNumbers: [7],
      priorActions: first.actions,
    });
    expect(again.actions).toHaveLength(2);
    expect(again.violations.map((v) => v.code)).toEqual(["repeated-action"]);
    expect(again.violations[0]?.message).toContain("‘#일 동안 지출을 적어 보세요.’");
  });

  it("W15: 금액·비율 숫자는 허용 숫자여도 위반, 입력하지 않은 증상 단정도 위반", () => {
    expect(codes("수입의 10%를 모아 보세요.")).toEqual(["finance-number"]);
    expect(codes("요즘 잠을 설치는 이유가 있어요.")).toEqual(["health-symptom"]);
  });

  it("W08: 해요체로 단정한 격국·조후가 계산과 다르면 hard", () => {
    const computed = { structureName: "편관격", climatePrimary: "병화" };
    expect(codes("격국은 정관격이에요.", { ...body, computed })).toEqual(["structure-mismatch"]);
    expect(codes("조후용신은 임수로 봐요.", { ...body, computed })).toEqual(["climate-mismatch"]);
    expect(codes("격국은 편관격이에요. 조후용신은 병화예요.", { ...body, computed })).toEqual([]);
  });
});

describe("4단계 실측 뒤 추가한 규칙 (W18~W20, W11 확장)", () => {
  const severityOf = (text: string, code: string, context: CheckContext = body) =>
    checkText(text, context).violations.find((v) => v.code === code)?.severity ?? null;

  it("W18 일반론: 실측 문장은 hard, 일상 문장은 통과", () => {
    for (const text of [
      "인생의 사계절을 살펴보면 누구에게나 한결 숨통이 트이는 고마운 시절이 찾아오기 마련이에요.",
      "많은 분이 돈을 모으지 못하는 까닭을 소득의 크기에서 찾으려 해요.",
      "연애에서 대화가 뜸해지는 시기는 누구에게나 찾아올 수 있는 흐름이에요.",
      "누구나 한 번쯤은 겪는 일이에요.",
      "대부분의 사람은 새해에 계획을 세워요.",
      "흔히들 돈은 지키기가 더 어렵다고 해요.",
      "많은 사람들이 이 무렵 지치기 쉬워요.",
    ]) {
      expect(severityOf(text, "general-law"), text).toBe("hard");
    }
    for (const text of [
      "누구와 함께할지는 하루 님이 스스로 골라요.",
      "누구나 할 수 있는 작은 일부터 해 봐요.",
      "작은 메모장을 마련해 두면 좋아요.",
      "많은 사람이 모인 자리에서는 말을 아껴 보세요.",
      "많은 분량을 한 번에 채우지 않아도 돼요.",
    ]) {
      expect(codes(text), text).not.toContain("general-law");
    }
    const message = checkText("많은 분이 그렇게 해요.", body).violations[0]?.message ?? "";
    expect(message).toContain("고칠 곳: ‘많은 분이 그렇게 해’");
  });

  it("W19 추상어는 soft(기록만)", () => {
    const result = checkText("애써 모아 온 에너지를 굳히는 절호의 기회예요.", body);
    expect(result.violations.map((v) => [v.rule, v.severity, v.code])).toEqual([
      ["W19", "soft", "abstract-word"],
    ]);
    expect(hardViolations(result)).toEqual([]);
    expect(result.violations[0]?.message).toContain(
      "고칠 곳: ‘모아 온 에너지를 굳히는’ / ‘를 굳히는 절호의 기회예요.’",
    );
    expect(codes("물 기운이 보탬이 되는 때예요.")).toEqual([]);
  });

  it("W20 겹친 공백은 auto로 하나로 줄인다(줄바꿈은 그대로, 자막 모드도)", () => {
    const result = checkText("하루  님은 물 기운이에요.\n서준　　님도 그래요.", body);
    expect(result.text).toBe("하루 님은 물 기운이에요.\n서준 님도 그래요.");
    expect(result.violations.map((v) => [v.rule, v.severity, v.code])).toEqual([
      ["W20", "auto", "double-space"],
    ]);
    expect(checkText("오늘도  흐름을 따라가요", caption).text).toBe("오늘도 흐름을 따라가요");
  });

  it("W20 붙은 낱말 중복은 hard, 첩어는 통과", () => {
    for (const text of [
      "사계절 마르지 않는 마르지 않는 샘물로 피어나요.",
      "흐름 흐름을 살펴봐요.",
      "오늘은 오늘은 쉬어 가요.",
    ]) {
      expect(severityOf(text, "repeated-phrase"), text).toBe("hard");
    }
    for (const text of [
      "천천히 천천히 걸어 보세요.",
      "한 걸음 한 걸음 나아가요.",
      "조금씩 조금씩 쌓아 가요.",
      "하루하루 조금씩 쌓아 가요.",
      "그 그림을 떠올려 봐요.",
      "마르지 않는 샘물처럼 마르지 않는 마음이에요.",
    ]) {
      expect(codes(text), text).not.toContain("repeated-phrase");
    }
    expect(checkText("마르지 않는 마르지 않는 샘물이에요.", body).violations[0]?.message).toContain(
      "고칠 곳: ‘마르지 않는 마르지 않는 샘물이에요’",
    );
  });

  it("W11 확장: 앞 장 문장과 비율 0.8 이상이면 soft, 짧은 문장·다른 문장은 보지 않는다", () => {
    const prior = comparableSentences(
      "2026년부터 이어지는 10년 흐름은 배우는 일이 돕고 돈 쓰는 일이 짐이 되는 흐름이에요. 짧은 말이에요.",
    );
    expect(prior).toEqual([
      "2026년부터 이어지는 10년 흐름은 배우는 일이 돕고 돈 쓰는 일이 짐이 되는 흐름이에요",
    ]);
    const context = { ...body, priorSentences: prior };
    const near = checkText(
      "2026년부터 이어지는 10년 흐름은 배우는 일이 돕고 돈 쓰는 일은 짐이 되는 흐름이에요.",
      context,
    );
    expect(near.violations.map((v) => [v.rule, v.severity, v.code])).toEqual([
      ["W11", "soft", "similar-sentence"],
    ]);
    expect(hardViolations(near)).toEqual([]);
    expect(codes("오늘은 가까운 공원을 천천히 걸으며 숨을 고르는 시간을 가져 보세요.", context)).toEqual([]);
    expect(codes("짧은 말이에요.", context)).toEqual([]);
    expect(
      checkSimilarSentences("오늘은 가까운 공원을 천천히 걸으며 숨을 고르는 시간을 가져 보세요.", prior),
    ).toEqual([]);
    expect(SIMILAR_RATIO).toBe(0.8);
  });
});
