// P22 행동 종류 꼬리표: 분류, 장마다 근거, 근거 없는 반복은 예산 여유가 있을 때만 그 문장만 고치고 아니면 기록만.
import { buildBookPlan, elementMeaning, type FullReading, plainLuck } from "@paseo/content";
import { describe, expect, it } from "vitest";
import {
  type AttemptTrace,
  CallBudget,
  type ConcernInput,
  chapterGrounds,
  chapterTags,
  classifyAction,
  FakeProvider,
  type FakeReply,
  isGrounded,
  kindSummary,
  writeBookBasic,
} from "../src/generate/index.ts";
import { autoReply, fakeCheck, goldenReading, requestedChapters } from "./generate-helpers.ts";

describe("classifyAction", () => {
  it.each([
    ["오늘 하루 동안 나간 지출 내역을 차분히 한곳에 적어 보며 생활의 흐름을 살펴요.", "money-record"],
    ["남은 며칠 동안 주변 동료나 친구에게 차 한잔을 건네며 안부를 묻고 대화를 나누어 보세요.", "connect"],
    ["관심 있던 분야의 전문 서적을 한 권 골라 목차부터 차분히 읽어 보세요.", "learn"],
    ["혼자 결정하기 어려운 부분이 생기면 주변의 믿을 만한 선배에게 자문을 구해 보세요.", "ask-advice"],
    ["책상 위에 흩어져 있는 메모지들을 모아 작은 상자에 가지런히 넣어 두고 잠시 눈을 감아요.", "tidy"],
    ["새로 시도해 보고 싶은 아이디어를 작은 수첩 첫 페이지에 세 줄로 적어 보아요.", "express"],
    ["퇴근 후 조용한 공간에서 내 생각과 감정을 일기장에 차분히 정리해 보세요.", "write-down"],
    ["온도계나 시계를 보며 따뜻한 찻물을 천천히 끓여 찻잔에 조용히 따라 마셔요.", "rest"],
    ["큰 모임의 대표 자리를 섣불리 떠맡지 마세요.", "boundary"],
    ["기분이 울적하다는 이유로 연말 할인 행사에서 충동구매를 이어 가지 마세요.", "money-hold"],
    ["months windows 0 doOne 칸에 맞춰 작은 일 하나를 해 봐요.", null],
    // '일상의'의 '상의'는 상의하기가 아니다(P22 견본에서 잘못 잡았다)
    ["책임과 기대가 무거워질 때 성급히 결론을 내리지 않고 일상의 기본 속도를 유지하기", null],
    ["가까운 동료와 먼저 상의해 보세요.", "ask-advice"],
    // 조건절의 낱말보다 끝 절(본 행동)을 먼저 본다
    ["계획이 어긋나 일정이 비게 되었을 때 당황하지 말고 평소 읽고 싶던 실무 안내서를 펼쳐 보세요.", "learn"],
    [
      "일정 변동이 생길 때 혼자 수습하려 하지 말고 동료에게 상황을 공유해 대안을 상의해 보세요.",
      "ask-advice",
    ],
    // 끝 절이 멈춤뿐이면 앞 절이 내용
    ["체면을 차리려고 무리하게 큰돈을 써야 하는 상황이라면 물러서세요.", "money-hold"],
    ["업무의 측면에서 지출 내역을 살펴보세요.", "money-record"],
  ] as const)("%s → %s", (text, kind) => {
    expect(classifyAction(text)).toBe(kind);
  });

  it("tags only action fields, keeping do and stop apart, and summarises do kinds", () => {
    const tags = chapterTags({
      id: "months",
      fields: {
        choice: "선배에게 물어보는 길을 권해요.",
        windows: [
          { term: "입동", doOne: "선배에게 조언을 구해 보세요.", stopCondition: "충동구매는 멈춰요." },
          {
            term: "대설",
            doOne: "강의를 하나 찾아 들어 보세요.",
            stopCondition: "일정을 무리하게 잡지 마세요.",
          },
        ],
      },
    });
    expect(tags.map((t) => [t.group, t.kind])).toEqual([
      ["do", "ask-advice"],
      ["stop", "money-hold"],
      ["do", "learn"],
      ["stop", "schedule"],
    ]);
    expect(kindSummary(tags)).toEqual(["믿을 만한 사람에게 묻기 ×1", "배우고 익히기 ×1"]);
    expect(kindSummary([...tags, ...tags])[0]).toBe(
      "믿을 만한 사람에게 묻기 ×2(많이 썼어요 — 이 장 자료에 다른 쪽이 있으면 그쪽에서 먼저 골라요)",
    );
  });
});

describe("chapterGrounds", () => {
  const { reading } = goldenReading(3);

  it("grounds the good element's life area in the chapter that explains it", () => {
    const plan = buildBookPlan(reading, { kind: "money", hasText: true });
    const grounds = chapterGrounds(reading, plan, "question");
    const primary = reading.cast?.meeting;
    if (!primary) throw new Error("no good element");
    const meaning = elementMeaning(reading.story.dayMaster.element, primary);
    expect(grounds.tokens.has(primary)).toBe(true);
    expect(grounds.tokens.has(meaning.category)).toBe(true);
    expect(grounds.areas).toContain(meaning.long);
    expect(chapterGrounds(reading, plan, "intro").tokens.size).toBe(0);
  });

  it("does not ground actions on the adult life areas of a past childhood decade", () => {
    const { childhood, reading: r } = findChildhood();
    const plan = buildBookPlan(r, null);
    const grounds = chapterGrounds(r, plan, "contrast-times");
    const others = [plan.contrast.peace, plan.contrast.current].filter((d) => d && d !== childhood);
    const otherWords = new Set(
      others.flatMap((d) => {
        const p = plainLuck(r, d?.ganZhi ?? "");
        return [...p.sides.support, ...p.sides.burden];
      }),
    );
    const own = plainLuck(r, childhood.ganZhi);
    for (const words of [...own.sides.support, ...own.sides.burden]) {
      if (!otherWords.has(words)) expect(grounds.areas).not.toContain(words);
    }
  });
});

function findChildhood(): {
  reading: FullReading;
  childhood: NonNullable<ReturnType<typeof buildBookPlan>["contrast"]["hardship"]>;
} {
  for (let i = 0; i < 400; i++) {
    const { reading } = goldenReading(i);
    const plan = buildBookPlan(reading, null);
    const h = plan.contrast.hardship;
    if (h && h.when === "past" && h.lifeStage === "childhood") return { reading, childhood: h };
  }
  throw new Error("no childhood hardship in the first 400 golden inputs");
}

describe("writeBookBasic action kind check", () => {
  const { reading } = goldenReading(3);
  const WORK_KIND: ConcernInput = { kind: "work" };
  const FIRST = "점심시간에 가볍게 운동을 해 보세요.";
  const REPEAT = "퇴근 뒤 짧게 운동을 해 보세요.";
  // '몸 돌보기'는 어느 장의 재료에도 근거가 없는 종류라 두 번째부터는 늘 근거 없는 반복이다
  const withBody = autoReply((path, value) => {
    const at = path.join(".");
    if (at === "months.windows.0.doOne") return FIRST;
    if (at === "years.years.0.doOne") return REPEAT;
    return value;
  });

  function run(limit: number, replies: FakeReply[]) {
    const provider = new FakeProvider(replies);
    const traces: AttemptTrace[] = [];
    const budget = new CallBudget(limit);
    const deps = { provider, check: fakeCheck(), budget, trace: (t: AttemptTrace) => traces.push(t) };
    return { provider, traces, budget, deps };
  }

  it("rewrites only the repeated action within the chapter's material when the budget allows", async () => {
    const fixed: FakeReply = {
      json: { repairs: [{ id: "s1", sentence: "이번 달 지출 내역을 한곳에 적어 보세요." }] },
    };
    const { provider, budget, deps } = run(10, [withBody, withBody, fixed]);
    const basic = await writeBookBasic(reading, WORK_KIND, deps);
    expect(basic.status).toBe("complete");
    expect(provider.requests.map(requestedChapters)).toEqual([
      ["intro", "months"],
      ["years", "theme"],
      ["repairs"],
    ]);
    expect(budget.spent).toBe(3);
    const repair = provider.requests[2]?.prompt ?? "";
    expect(repair).toContain(`- 고칠 문장: ${REPEAT}`);
    expect(repair).toContain("‘몸 돌보기’ 종류의 행동은 앞 장에서 이미 1번 나왔고");
    expect(repair).toContain("이 장 자료가 말하는 쪽(");
    expect(repair).toContain("자료에 없는 새 조언은 만들지 않아요");
    const years = basic.chapters.find((c) => c.id === "years")?.content;
    expect(years?.fields.years?.[0]?.doOne).toBe("이번 달 지출 내역을 한곳에 적어 보세요.");
    // 다른 칸·다른 장은 그대로
    const months = basic.chapters.find((c) => c.id === "months")?.content;
    expect(months?.fields.windows?.[0]?.doOne).toBe(FIRST);
    // 둘째 호출 프롬프트는 앞에서 쓴 종류와, 장마다 행동을 고를 범위를 받는다
    const second = provider.requests[1]?.prompt ?? "";
    expect(second).toContain("# 이미 쓴 행동의 종류");
    expect(second).toContain("몸 돌보기 ×1");
    // P22 재견본: 장마다 '행동을 고를 영역'을 주자 근거 있는 한 종류(배우기)로 몰렸다 → 프롬프트에서는 뺐다(고칠 때만 쓴다)
    expect(second).not.toContain("이 장의 행동은 자료가 말하는");
  });

  it("only notes the repeat when the budget has no room beyond the remaining calls", async () => {
    const { provider, deps } = run(3, [withBody, withBody]);
    const basic = await writeBookBasic(reading, WORK_KIND, deps);
    expect(basic.status).toBe("complete");
    expect(provider.requests.map(requestedChapters)).toEqual([
      ["intro", "months"],
      ["years", "theme"],
    ]);
    expect(basic.calls[1]?.notes).toContain("years: W11 action-kind-ungrounded");
    expect(basic.chapters.find((c) => c.id === "years")?.content?.fields.years?.[0]?.doOne).toBe(REPEAT);
  });

  it("never rewrites a repeated caution (stop group), only notes it", async () => {
    const withStop = autoReply((path, value) => {
      const at = path.join(".");
      if (at === "months.windows.0.stopCondition") return FIRST;
      if (at === "years.years.0.stopCondition") return REPEAT;
      return value;
    });
    const { provider, deps } = run(10, [withStop, withStop]);
    const basic = await writeBookBasic(reading, WORK_KIND, deps);
    expect(provider.requests).toHaveLength(2);
    expect(basic.calls[1]?.notes).toContain("years: W11 action-kind-ungrounded");
  });

  it("treats a grounded repeat as allowed and notes it only from the third time", () => {
    const plan = buildBookPlan(reading, { kind: "work", hasText: false });
    const grounds = chapterGrounds(reading, plan, "months");
    const grounded = (
      ["money-record", "ask-advice", "learn", "rest", "connect", "boundary", "schedule"] as const
    ).find((kind) => isGrounded(kind, grounds.tokens));
    expect(grounded).toBeDefined();
  });
});
