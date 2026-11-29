// 행동 칸 문장의 뜻 종류(P22, 내부용 — 공개 응답 JSON은 그대로).
// 2026-11-29 P21 견본: '선배에게 조언·자문 구하기'가 세 장에 나왔다. 같은 문장은 W11이 막지만 같은 종류의 행동은 못 막았다.
// - 종류는 낱말 사전으로 고른다(여러 개가 맞으면 문장에서 먼저 나온 것이 대표). 어느 것에도 맞지 않으면 null(반복을 세지 않는다).
// - 종류마다 '근거가 되는 계산값'(십신 무리·오행)을 둔다. 장의 재료(material.ts chapterGrounds)에 그 값이 있으면 그 장에서 다시
//   나와도 근거 있는 반복이다. 없으면 근거 없는 반복 — 고칠 때도 그 장 재료 안의 행동으로만 바꾼다(새 조언을 지어내지 않는다).
// - 권하는 행동(doOne·keep)과 멈춤·삼감(stopCondition·doNot)은 따로 센다.
import type { Category, Element } from "@paseo/saju-core";

export type ActionKindId =
  | "money-record"
  | "money-hold"
  | "ask-advice"
  | "learn"
  | "rest"
  | "connect"
  | "boundary"
  | "schedule"
  | "express"
  | "write-down"
  | "tidy"
  | "body";

export type GroundToken = Category | Element;

export interface ActionKind {
  id: ActionKindId;
  /** 운영 기록·프롬프트용 쉬운 이름 */
  label: string;
  pattern: RegExp;
  /** 이 종류의 행동이 근거로 삼는 계산값(십신 무리·오행). 비어 있으면 어느 장에서도 근거로 치지 않는다 */
  grounds: readonly GroundToken[];
}

/** 같은 자리에서 맞으면 표 순서가 앞선 것이 대표(구체적인 것을 앞에). */
export const ACTION_KINDS: readonly ActionKind[] = [
  {
    id: "money-record",
    label: "돈 쓰는 내역 적고 점검하기",
    pattern:
      /지출|가계부|영수증|구독료|통신비|생활비|고정비|씀씀이|예산|한도|카드값|결제 내역|소비 내역|통장/u,
    grounds: ["재성"],
  },
  {
    id: "money-hold",
    label: "큰돈·충동 지출 멈추기",
    pattern: /충동|큰돈|투자|대출|보증|할부|목돈/u,
    grounds: ["재성", "비겁"],
  },
  {
    id: "ask-advice",
    label: "믿을 만한 사람에게 묻기",
    pattern:
      /선배|조언|자문|의견을\s*(?:구|묻|듣|들어)|물어보|도움을\s*(?:청|구|요청)|손길을\s*빌|(?<![가-힣])상의(?=해|하|를)/u,
    grounds: ["인성", "비겁"],
  },
  {
    id: "learn",
    label: "배우고 익히기",
    pattern: /배우|배움|강의|자격증|서적|책을|책 한|안내서|읽어\s*(?:보|두)|공부|목차|학습|익히|교육/u,
    grounds: ["인성"],
  },
  {
    id: "rest",
    label: "쉬어 가기",
    pattern:
      /쉬어|쉬는|쉬세요|휴식|낮잠|잠을|산책|걸어 보|걷기|숨을\s*고르|눈을\s*감|스트레칭|찻물|차를\s*마시|따뜻한\s*차/u,
    grounds: ["인성", "수"],
  },
  {
    id: "connect",
    label: "사람과 안부·대화 나누기",
    pattern:
      /안부|연락해|연락을\s*(?:해|드려|건네)|차\s*한\s*잔을\s*건네|대화를\s*나누|함께\s*식사|만나\s*보/u,
    grounds: ["비겁", "식상"],
  },
  {
    id: "boundary",
    label: "부탁·책임의 선 긋기",
    pattern: /거절|선을\s*긋|떠맡|떠안|맡지\s*마|부탁을|범위인지|감당할\s*수\s*있는/u,
    grounds: ["비겁", "관성"],
  },
  {
    id: "schedule",
    label: "일정·순서 정하기",
    pattern: /일정|우선순위|순서를|마감|시간표|기한|계획을\s*세|계획표/u,
    grounds: ["관성", "토"],
  },
  {
    id: "express",
    label: "생각을 드러내고 만들어 보기",
    pattern: /아이디어|표현|발표|만들어\s*보|시도해\s*보|작품|제안해/u,
    grounds: ["식상", "목", "화"],
  },
  {
    id: "write-down",
    label: "생각·감정 적어 두기",
    pattern: /일기|메모(?!지)|수첩|적어\s*(?:보|두)|기록해|써\s*보|세\s*줄/u,
    grounds: ["식상", "금"],
  },
  {
    id: "tidy",
    label: "물건·공간 정리하기",
    pattern: /정리|정돈|치우|상자|서랍|책상\s*위|한곳에\s*모아/u,
    grounds: ["금", "토"],
  },
  {
    id: "body",
    label: "몸 돌보기",
    pattern: /식사|운동|체력|물을\s*마시|수면|끼니/u,
    grounds: [],
  },
];

const BY_ID = new Map(ACTION_KINDS.map((kind) => [kind.id, kind]));

export function actionKind(id: ActionKindId): ActionKind {
  const kind = BY_ID.get(id);
  if (!kind) throw new Error(`unknown action kind ${id}`);
  return kind;
}

/** 글에서 가장 먼저 맞는 종류(같은 자리면 표 순서). */
function firstKind(text: string): ActionKindId | null {
  let best: { id: ActionKindId; at: number } | null = null;
  for (const kind of ACTION_KINDS) {
    const at = text.search(kind.pattern);
    if (at !== -1 && (best === null || at < best.at)) best = { id: kind.id, at };
  }
  return best?.id ?? null;
}

/**
 * 조건·대조를 앞에 둔 문장의 끝 절('~할 때 ', '~하면 ', '~하지 말고 ', '~하기보다 ' 뒤). P22 견본: "일정이 비게 되었을 때 … 안내서를
 * 펼쳐 보세요"를 조건절의 '일정'으로 잘못 골랐다. '측면·표면·방면' 같은 낱말의 '면'은 넘긴다.
 */
const CLAUSE_BREAK =
  /(?:때(?:는|에는|엔)?|(?<!측|표|전|방|반|이|단|화|장|국)면|면서|지\s*말고|기보다(?:는)?|보다는)\s/gu;

function mainClause(text: string): string {
  let cut = -1;
  for (const m of text.matchAll(CLAUSE_BREAK)) cut = m.index + m[0].length;
  return cut === -1 ? text : text.slice(cut);
}

/**
 * 행동 문장의 대표 종류(맞는 것이 없으면 null). 끝 절(본 행동)에서 먼저 찾고, 없으면 문장 전체에서 가장 먼저 나온 행동을 본다
 * ('~한다면 멈추세요'처럼 끝 절이 멈춤뿐이면 앞 절이 내용이다). 뒤에 붙은 '잠시 눈을 감아요' 같은 덧붙임보다 앞의 본 행동이 먼저.
 */
export function classifyAction(text: string): ActionKindId | null {
  const main = mainClause(text);
  return (main !== text ? firstKind(main) : null) ?? firstKind(text);
}

/** 칸 이름 → 권하는 행동(do)인지 멈춤·삼감(stop)인지. 행동 칸이 아니면 null. */
export type ActionGroup = "do" | "stop";
export function actionGroup(key: string): ActionGroup | null {
  if (key === "doOne" || key === "keep") return "do";
  if (key === "stopCondition" || key === "doNot") return "stop";
  return null;
}

/** 운영 기록·견본 비교용: 행동 하나의 종류 꼬리표. */
export interface ActionTag {
  chapter: string;
  group: ActionGroup;
  kind: ActionKindId | null;
  text: string;
}

/** 종류가 이 장의 근거(재료에 있는 십신 무리·오행)와 이어지는가. */
export function isGrounded(kind: ActionKindId, grounds: ReadonlySet<GroundToken>): boolean {
  return actionKind(kind).grounds.some((token) => grounds.has(token));
}

/** 앞에서 같은 묶음(do/stop)·같은 종류가 몇 번 나왔는가. */
export function priorCount(tags: readonly ActionTag[], group: ActionGroup, kind: ActionKindId): number {
  return tags.filter((t) => t.group === group && t.kind === kind).length;
}

/** 이만큼 쓴 종류는 프롬프트에 '많이 썼어요'를 붙인다(근거 있는 같은 종류가 장마다 몰리는 것을 덜려고, P22 견본). */
export const FREQUENT_KIND = 2;

/**
 * "믿을 만한 사람에게 묻기 ×2(많이 썼어요 …) · 돈 쓰는 내역 적고 점검하기 ×1"(권하는 행동만, 많은 순).
 * P22 견본: 장마다 재료의 생활 영역을 주자 근거 있는 같은 종류(배우기)가 네 장에 몰렸다 → 많이 쓴 종류는 다른 쪽을 먼저 고르게 한다.
 */
export function kindSummary(tags: readonly ActionTag[]): string[] {
  const counts = new Map<ActionKindId, number>();
  for (const tag of tags) {
    if (tag.group !== "do" || tag.kind === null) continue;
    counts.set(tag.kind, (counts.get(tag.kind) ?? 0) + 1);
  }
  return [...counts]
    .sort((a, b) => b[1] - a[1])
    .map(
      ([id, n]) =>
        `${actionKind(id).label} ×${n}${n >= FREQUENT_KIND ? "(많이 썼어요 — 이 장 자료에 다른 쪽이 있으면 그쪽에서 먼저 골라요)" : ""}`,
    );
}
