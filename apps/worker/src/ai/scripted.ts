// AI 없이 돌리는 개발·E2E용 공급자(WRITER_PROVIDER=fake). @paseo/writer의 FakeProvider에 "요청 스키마를 보고
// 실제 글쓰기 검사(checkText)를 통과하는 글을 만드는" 응답을 채운다. 네트워크를 쓰지 않고, 같은 풀이면 늘 같은 글이 나온다.
// - 자막: 장면 계획(줄 수·한 줄 글자 수·장면 합계·꼭 넣을 낱말·'대운' 규칙)에 맞춘 고정 문장
// - 책: 장마다 권장 분량 안쪽의 해요체 문단(숫자·한자·명리 용어·단정어 없이), 칸 값은 겹치지 않는 생활 행동
// - 영상 B 자막(P23): 요청에 실린 원문 문장의 끝부분 낱말을 그대로 잘라 1~2줄로(원문 뒷받침 검사를 통과하는 모양)
// 진짜 풀이가 아니라는 것이 글에서도 드러나게 했다(화면 확인용). 운영에서는 쓰지 않는다.
import {
  buildBookPlan,
  buildStoryboard,
  type ChapterId,
  type ChapterPlan,
  type FullReading,
  type ScenePlan,
  type Storyboard,
} from "@paseo/content";
import { READING_BUDGET_LIMIT } from "@paseo/db";
import {
  type ConcernInput,
  classifyAction,
  FakeProvider,
  type FakeReply,
  type GenerateJsonRequest,
  type JsonSchema,
} from "@paseo/writer";

/** 받침이 있으면 true(한글 음절이 아니면 false). */
function hasFinal(word: string): boolean {
  const last = word.trim().at(-1);
  if (!last) return false;
  const code = last.charCodeAt(0) - 0xac00;
  return code >= 0 && code <= 11171 && code % 28 !== 0;
}

const chars = (text: string) => [...text].length;

// ── 자막 ─────────────────────────────────────────────────────

/** 장면마다 쓰는 기본 자막(12~22자, 해요체, 숫자·한자 없음). '대운'은 decade 장면에만. */
const SCENE_LINES: Record<string, string[]> = {
  hook: ["오늘의 흐름을 함께 살펴봐요"],
  nature: ["타고난 결을 천천히 들여다봐요", "곁에 있는 사람이 힘이 돼요"],
  burden: ["가끔은 짐이 무겁게 느껴져요", "조금씩 나눠 들어도 괜찮아요"],
  concern: ["마음에 걸린 일을 살펴보는 때예요", "서두르지 않아도 괜찮아요"],
  meeting: ["나를 돕는 기운이 곁에 있어요", "믿을 만한 사람과 이야기해요"],
  decade: ["지금 대운은 다지며 걷는 때예요", "한 걸음씩 나아가면 돼요"],
  months: ["달마다 할 일을 하나씩 골라 봤어요", "이번 달엔 작은 일부터 해 보아요"],
  ritual: ["나만의 결을 지켜 가면 길이 열려요", "오늘은 작은 일 하나만 차분히 해 봐요"],
};
const FALLBACK_LINES = ["오늘의 흐름을 천천히 살펴봐요", "작은 일부터 하나씩 해 보아요"];

/** 꼭 넣을 낱말을 담은 줄: "이번 달·나무 기운을 떠올려 봐요". 한 줄 상한을 넘으면 낱말을 나눠 여러 줄로. */
function wordLines(words: readonly string[], max: number): string[] {
  const lines: string[] = [];
  let group: string[] = [];
  const render = (items: string[]) => {
    const joined = items.join("·");
    return `${joined}${hasFinal(joined) ? "을" : "를"} 떠올려 봐요`;
  };
  for (const word of words) {
    const next = [...group, word];
    if (group.length > 0 && chars(render(next)) > max) {
      lines.push(render(group));
      group = [word];
    } else {
      group = next;
    }
  }
  if (group.length > 0) lines.push(render(group));
  return lines;
}

/** 줄을 한 줄 하한까지 늘인다(짧은 낱말 줄). */
function padLine(line: string, min: number): string {
  let out = line;
  const fillers = ["천천히 ", "오늘은 "];
  for (const filler of fillers) {
    if (chars(out) >= min) break;
    out = `${filler}${out}`;
  }
  return out;
}

export function sceneCaption(scene: ScenePlan): string[] {
  const { caption } = scene;
  const [minLines, maxLines] = caption.lines;
  const [minChars, maxChars] = caption.lineChars;
  const must = caption.decade === "required" ? [...caption.mustInclude, "대운"] : [...caption.mustInclude];
  const base = SCENE_LINES[scene.id] ?? FALLBACK_LINES;
  const missing = must.filter((word) => !base.join(" ").includes(word));
  const extra = wordLines(missing, maxChars).map((line) => padLine(line, minChars));
  // 꼭 넣을 낱말 줄을 앞에 두고, 남는 자리를 기본 줄로 채운다(장면 합계 상한 안에서).
  const lines: string[] = [...extra];
  for (const line of base) {
    if (lines.length >= maxLines) break;
    const total = [...lines, line].reduce((sum, l) => sum + chars(l), 0);
    if (total > caption.maxChars && lines.length >= minLines) break;
    lines.push(line);
  }
  while (lines.length < minLines) lines.push(FALLBACK_LINES[lines.length % FALLBACK_LINES.length] ?? "");
  return lines.slice(0, Math.max(maxLines, extra.length));
}

// ── 책 ──────────────────────────────────────────────────────

/** 문장 앞머리(때·곳). 뒷부분(ACTIONS)과 짝지어 겹치지 않는 문장을 만든다. */
const OPENERS = [
  "아침에 눈을 뜨면",
  "점심을 먹고 나서",
  "퇴근길에는",
  "잠들기 전에는",
  "주말 오후에는",
  "비가 오는 날에는",
  "바람이 맑은 날에는",
  "일이 몰리는 날에는",
  "마음이 들뜨는 날에는",
  "기운이 처지는 날에는",
  "새 일을 시작할 때는",
  "누군가를 기다릴 때는",
  "혼자 있는 저녁에는",
  "산책을 나설 때는",
  "장을 보러 갈 때는",
  "집안일을 마친 뒤에는",
  "친구를 만나는 날에는",
  "생각이 많아질 때는",
  "몸이 무거운 아침에는",
  "계절이 바뀌는 무렵에는",
  "약속이 없는 휴일에는",
  "출근 준비를 하면서",
  "버스를 기다리면서",
  "차를 끓이는 동안",
  "책상을 정리하면서",
  "길을 걷다가 멈출 때",
  "하루를 돌아보는 밤에는",
  "할 일을 적어 둘 때는",
  "식탁에 앉았을 때는",
  "창밖을 바라볼 때는",
] as const;

const ACTIONS = [
  "창문을 열고 바람을 맞아 봐요.",
  "따뜻한 차를 천천히 마셔 봐요.",
  "가장 작은 일부터 손을 대 봐요.",
  "고마운 사람에게 짧은 안부를 전해 봐요.",
  "오늘 한 일을 한 줄로 적어 봐요.",
  "어깨를 펴고 깊게 숨을 쉬어 봐요.",
  "미뤄 둔 정리를 하나만 끝내 봐요.",
  "좋아하는 노래를 한 곡 들어 봐요.",
  "물을 한 잔 넉넉히 마셔 봐요.",
  "걸음을 늦추고 주변을 둘러봐요.",
  "마음에 걸린 말을 종이에 옮겨 봐요.",
  "쉬는 시간을 먼저 정해 두어요.",
  "믿을 만한 사람에게 생각을 들려줘요.",
  "가방 속을 비우고 가볍게 챙겨요.",
  "화분이나 나무를 잠시 들여다봐요.",
  "하고 싶은 말을 한 번 더 다듬어요.",
  "오늘 고마웠던 순간을 떠올려 봐요.",
  "할 일 목록에서 하나를 지워 봐요.",
  "익숙한 길 대신 다른 길로 걸어 봐요.",
  "책 몇 쪽을 소리 내어 읽어 봐요.",
  "잠자리를 정돈하고 불을 일찍 꺼요.",
  "손을 따뜻하게 녹이며 쉬어 가요.",
  "가까운 공원을 한 바퀴 돌아봐요.",
  "지출을 적은 쪽지를 다시 살펴봐요.",
  "답을 서두르지 말고 하루 묵혀 봐요.",
  "웃음이 나는 사진을 꺼내 봐요.",
  "부탁할 일을 미리 말해 두어요.",
  "몸을 천천히 늘이며 긴장을 풀어요.",
  "작은 약속 하나를 지켜 봐요.",
  "조용한 자리에서 눈을 감아 봐요.",
] as const;

/** i번째 문장(겹치지 않음: i < 900이면 앞머리·뒷부분 짝이 모두 다르다). */
export function sentence(i: number): string {
  const n = OPENERS.length;
  const a = i % n;
  const b = (a + Math.floor(i / n)) % ACTIONS.length;
  return `${OPENERS[a]} ${ACTIONS[b]}`;
}

/**
 * 행동 칸 문장(끝맺음 마침표 없이도 해요체). 문단 문장과 섞이지 않게 뒤쪽 번호(450~899)를 쓰고, 행동 종류(P22 action-kinds)에
 * 걸리지 않는 문장만 고른다 — 종류가 있으면 장 사이 반복으로 고치기 요청이 나가 '첫 시도 통과'가 깨진다(연습용 글이라 근거가 없다).
 */
const ACTION_POOL: readonly string[] = Array.from({ length: 450 }, (_, i) =>
  sentence(450 + i).replace(/\.$/u, ""),
).filter((text) => classifyAction(text) === null);
const actionText = (i: number) => ACTION_POOL[i % ACTION_POOL.length] ?? "";

/** 장 순서(문장 번호를 장마다 나눠 편 사이에도 겹치지 않게). */
const CHAPTER_ORDER: readonly ChapterId[] = [
  "intro",
  "question",
  "months",
  "years",
  "theme",
  "contrast-life",
  "contrast-times",
  "new-decade",
  "classics",
  "ritual",
];
const SENTENCES_PER_CHAPTER = 45;
/** 장마다 쓰는 행동 문장 칸(장 하나의 글 칸은 열 개를 넘지 않는다). 장 사이에 겹치지 않게 풀을 장 수로 나눈다. */
const ACTIONS_PER_CHAPTER = Math.floor(ACTION_POOL.length / CHAPTER_ORDER.length);

const INTRO = "이 글은 화면을 확인하려고 만든 연습용 풀이예요.";

function paragraphs(plan: ChapterPlan, offset: number): string[] {
  // 권장 범위 가운데쯤을 겨냥한다(하한·상한 검사 모두 통과).
  const target = Math.round((plan.length[0] + plan.length[1]) / 2);
  const count = Math.min(6, Math.max(2, Math.round(target / 280)));
  const per = Math.ceil(target / count);
  const out: string[] = [];
  let index = offset;
  for (let p = 0; p < count; p++) {
    let text = p === 0 ? INTRO : "";
    while (chars(text) < per) {
      text = text === "" ? sentence(index) : `${text} ${sentence(index)}`;
      index += 1;
    }
    out.push(text);
  }
  return out;
}

function enumOf(schema: JsonSchema | undefined): unknown[] | null {
  const values = schema?.enum;
  return Array.isArray(values) && values.length > 0 ? values : null;
}

/** 장 칸 값: 스키마를 따라 채운다. 글 칸은 겹치지 않는 행동 문장, enum 칸은 항목 순서대로 하나씩. */
function fillField(schema: JsonSchema, counter: { next: number }, item: number): unknown {
  const values = enumOf(schema);
  if (values) return values[item % values.length];
  if (schema.type === "object") {
    const props = (schema.properties ?? {}) as Record<string, JsonSchema>;
    const keys = (schema.required as string[] | undefined) ?? Object.keys(props);
    return Object.fromEntries(keys.map((key) => [key, fillField(props[key] ?? {}, counter, item)]));
  }
  if (schema.type === "array") {
    const length = (schema.minItems as number | undefined) ?? 1;
    const items = (schema.items ?? {}) as JsonSchema;
    return Array.from({ length }, (_, i) => fillField(items, counter, i));
  }
  if (schema.type === "string") {
    const text = actionText(counter.next);
    counter.next += 1;
    return text;
  }
  return 0;
}

function chapterReply(id: ChapterId, plan: ChapterPlan, schema: JsonSchema): Record<string, unknown> {
  const order = Math.max(0, CHAPTER_ORDER.indexOf(id));
  const props = (schema.properties ?? {}) as Record<string, JsonSchema>;
  const evidence = enumOf((props.evidenceIds?.items ?? {}) as JsonSchema) ?? [];
  const counter = { next: order * ACTIONS_PER_CHAPTER };
  const fields = Object.fromEntries(
    Object.entries(props)
      .filter(([key]) => key !== "title" && key !== "paragraphs" && key !== "evidenceIds")
      .map(([key, value]) => [key, fillField(value, counter, 0)]),
  );
  return {
    title: plan.title,
    paragraphs: paragraphs(plan, order * SENTENCES_PER_CHAPTER),
    evidenceIds: evidence.slice(0, 2),
    ...fields,
  };
}

// ── 공급자 ───────────────────────────────────────────────────

function sceneIds(schema: JsonSchema): string[] | null {
  const scenes = (schema.properties as Record<string, JsonSchema> | undefined)?.scenes;
  const item = scenes?.items as JsonSchema | undefined;
  const id = (item?.properties as Record<string, JsonSchema> | undefined)?.id;
  const values = enumOf(id);
  return values ? values.map(String) : null;
}

/** 영상 B 자막 요청인가(장면 항목에 강조 낱말 칸이 있다) */
function isStorySchema(schema: JsonSchema): boolean {
  const scenes = (schema.properties as Record<string, JsonSchema> | undefined)?.scenes;
  const item = scenes?.items as JsonSchema | undefined;
  return Boolean((item?.properties as Record<string, JsonSchema> | undefined)?.emphasis);
}

/** 요청 글에서 장면마다 원문 문장(storyPrompt의 '## id(…)' 아래 '- 원문: …')을 모은다. */
export function storySources(prompt: string): Map<string, string[]> {
  const out = new Map<string, string[]>();
  let current: string[] | null = null;
  for (const line of prompt.split("\n")) {
    const head = /^## ([^(\s]+)\(/u.exec(line);
    if (head?.[1]) {
      current = [];
      out.set(head[1], current);
      continue;
    }
    const source = /^- 원문: (.+)$/u.exec(line);
    if (source?.[1] && current) current.push(source[1]);
    else if (line.startsWith("#")) current = null;
  }
  return out;
}

/** 원문 문장의 끝 낱말들로 1~2줄(줄당 6~20자, 합계 40자 이하). 숫자·한자·괄호 낱말은 건너뛴다. */
export function storyCaption(source: string): string[] {
  const words = source
    .replace(/\([^)]*\)/gu, "")
    .split(/\s+/u)
    .filter((w) => w !== "" && !/[0-9\u4e00-\u9fff]/u.test(w));
  const lines: string[] = [];
  let line = "";
  for (let i = words.length - 1; i >= 0 && lines.length < 2; i -= 1) {
    const next = line ? `${words[i]} ${line}` : (words[i] ?? "");
    if ([...next].length > 20) {
      if ([...line].length >= 6) lines.unshift(line);
      line = [...(words[i] ?? "")].length <= 20 ? (words[i] ?? "") : "";
      continue;
    }
    line = next;
  }
  if (lines.length < 2 && [...line].length >= 6) lines.unshift(line);
  return lines.length > 0 ? lines : [source.slice(0, 20)];
}

function storyReply(request: GenerateJsonRequest, ids: readonly string[]) {
  const sources = storySources(request.prompt);
  const scenes = ids.map((id) => {
    const lines = storyCaption(sources.get(id)?.[0] ?? FALLBACK_LINES.join(" "));
    const longest = lines
      .join(" ")
      .split(/\s+/u)
      .reduce((a, b) => (b.length > a.length ? b : a), "");
    return {
      id,
      lines,
      emphasis: longest.replace(/(?:이에요|예요|에요|해요|어요|아요|을|를|이|가|은|는|의|에|도)$/u, ""),
    };
  });
  return { json: { scenes } };
}

function reply(board: Storyboard | null, chapters: ReadonlyMap<ChapterId, ChapterPlan>): FakeReply {
  return (request: GenerateJsonRequest) => {
    const ids = sceneIds(request.schema);
    if (ids && isStorySchema(request.schema)) return storyReply(request, ids);
    if (ids) {
      if (!board) return { error: "rejected", message: "scripted: no storyboard" };
      const scenes = ids.map((id) => {
        const plan = board.scenes.find((s) => s.id === id);
        return { id, lines: plan ? sceneCaption(plan) : FALLBACK_LINES };
      });
      return { json: { scenes } };
    }
    const props = (request.schema.properties ?? {}) as Record<string, JsonSchema>;
    const json: Record<string, unknown> = {};
    for (const [key, schema] of Object.entries(props)) {
      const plan = chapters.get(key as ChapterId);
      if (!plan) return { error: "rejected", message: `scripted: unknown chapter ${key}` };
      json[key] = chapterReply(plan.id, plan, schema);
    }
    return { json };
  };
}

/**
 * 풀이 하나를 위한 대본 공급자. 요청 수는 풀이 예산(READING_BUDGET_LIMIT — 영상 A·책·영상 B 몫의 합)만큼 받아 둔다
 * (예산을 넘는 요청은 생성기가 보내지 않는다).
 */
export function scriptedProvider(reading: FullReading, concern: ConcernInput | null): FakeProvider {
  const resolved = concern
    ? { kind: concern.kind, hasText: typeof concern.text === "string" && concern.text.trim().length > 0 }
    : null;
  const board = buildStoryboard(reading, resolved);
  const plan = buildBookPlan(reading, resolved);
  const chapters = new Map(plan.chapters.map((c) => [c.id, c]));
  const answer = reply(board, chapters);
  return new FakeProvider(
    Array.from({ length: READING_BUDGET_LIMIT }, () => answer),
    "scripted",
  );
}
