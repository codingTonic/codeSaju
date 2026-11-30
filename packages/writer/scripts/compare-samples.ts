// 견본 책(write-sample 결과 JSON)을 같은 잣대로 잰다(P22 회귀 비교, 네트워크 없음).
// 실행: pnpm --filter @paseo/writer exec tsx scripts/compare-samples.ts out/a.json out/b.json …
// - 반복률: 행동 칸 문장을 뜻 종류(action-kinds)로 나눠, 앞 장에 같은 종류가 이미 있던 비율. 그중 그 장 재료에 근거가 없는 것.
// - 가독성(대리 지표): 문장 길이, 긴 문장 비율, '기운'·명리 용어 밀도, '예를 들어' 장면이 있는 장 수. 읽기 쉬움을 보증하지 않는다.
// - 근거 일치: 본문의 확인 가능한 주장(오행 개수·대운 시작 연도·한국식 나이·좋은 기운·격 이름·일간)을 계산값과 대조. 해석의 옳고
//   그름(예: 그해가 정말 무거운지의 풀이)은 재지 않는다.
import { readFileSync } from "node:fs";
import {
  buildBookPlan,
  type ChapterId,
  type Concern,
  computeReading,
  elementMeaning,
  goodFacts,
} from "@paseo/content";
import type { BirthInput, Element } from "@paseo/saju-core";
import {
  DISCLAIMER,
  EVENT_CLAIM,
  EVENT_EXEMPT,
  HEDGE_WORD,
  JARGON_WORD,
  PAST_EXPERIENCE,
} from "../src/check/patterns.ts";
import {
  type ActionTag,
  actionKind,
  chapterGrounds,
  chapterTags,
  classifyAction,
  isGrounded,
} from "../src/generate/index.ts";
import type { BookPartResult, WrittenChapter } from "../src/generate/types.ts";

interface Sample {
  label: string | null;
  referenceDate: string;
  birth: BirthInput;
  concern: { kind: Concern extends null ? never : NonNullable<Concern>["kind"]; text: string | null } | null;
  budgetSpent: number;
  apiRequests: number;
  basic: BookPartResult | null;
  deepPart: BookPartResult | null;
}

const ELEMENT_BY_WORD: Record<string, Element> = { 나무: "목", 불: "화", 흙: "토", 쇠: "금", 물: "수" };
const COUNT_BY_WORD: Record<string, number> = {
  하나: 1,
  둘: 2,
  셋: 3,
  넷: 4,
  다섯: 5,
  여섯: 6,
  일곱: 7,
  여덟: 8,
};
const STRUCTURE_NAMES =
  /(식신격|상관격|편재격|정재격|편관격|정관격|편인격|정인격|건록격|양인격|월겁격|칠살격|종[가-힣]{0,2}격)/gu;
const FORBIDDEN = {
  겉속기운: /겉\s?기운|속\s?기운/gu,
  고전이름: /연해자평|삼명통회|적천수|자평진전|궁통보감/gu,
  별이름: /천을귀인|문창귀인|역마(?!차)|도화(?!지)|화개(?!장)|괴강|백호(?!띠)/gu,
};

function sentencesOf(text: string): string[] {
  return text
    .split(/(?<=[.!?…])\s+/u)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

function measure(path: string) {
  const sample = JSON.parse(readFileSync(path, "utf8")) as Sample;
  const reading = computeReading(sample.birth, sample.referenceDate, "sample");
  const concern: Concern = sample.concern
    ? { kind: sample.concern.kind, hasText: sample.concern.text !== null }
    : null;
  const plan = buildBookPlan(reading, concern);
  const chapters: WrittenChapter[] = [
    ...(sample.basic?.chapters ?? []),
    ...(sample.deepPart?.chapters ?? []),
  ].flatMap((c) => (c.content ? [c.content] : []));

  // ── 반복률 ──
  const seen: ActionTag[] = [];
  const rows = {
    do: { total: 0, classified: 0, repeated: 0, ungrounded: 0 },
    stop: { total: 0, classified: 0, repeated: 0, ungrounded: 0 },
  };
  const repeats: string[] = [];
  for (const chapter of chapters) {
    const grounds = chapterGrounds(reading, plan, chapter.id as ChapterId);
    const tags = chapterTags(chapter);
    for (const tag of tags) {
      const row = rows[tag.group];
      row.total += 1;
      if (tag.kind === null) continue;
      row.classified += 1;
      const before = seen.filter((t) => t.group === tag.group && t.kind === tag.kind);
      if (before.length > 0) {
        row.repeated += 1;
        const grounded = isGrounded(tag.kind, grounds.tokens);
        if (!grounded) row.ungrounded += 1;
        repeats.push(
          `${chapter.id} ${tag.group} ${actionKind(tag.kind).label}${grounded ? "" : " [근거 없음]"} ← ${before.map((t) => t.chapter).join("·")}: ${tag.text}`,
        );
      }
    }
    seen.push(...tags);
  }

  // ── 본문 속 권유 문장(참고: 행동 칸 밖이라 검사 대상은 아니다) ──
  const advice: { chapter: string; kind: string }[] = [];
  const adviceRepeats: string[] = [];
  for (const chapter of chapters) {
    for (const sentence of chapter.paragraphs.flatMap(sentencesOf)) {
      if (!/세요[.!?]?$|(?:편|쪽)이\s/u.test(sentence)) continue;
      const kind = classifyAction(sentence);
      if (kind === null) continue;
      const before = advice.filter((a) => a.kind === kind && a.chapter !== chapter.id);
      if (before.length > 0)
        adviceRepeats.push(
          `${chapter.id} ${actionKind(kind).label} ← ${[...new Set(before.map((a) => a.chapter))].join("·")}`,
        );
      advice.push({ chapter: chapter.id, kind });
    }
  }

  // ── 가독성(대리 지표) ──
  const body = chapters.flatMap((c) => c.paragraphs).join("\n");
  const sentences = sentencesOf(body);
  const chars = [...body.replace(/\s/gu, "")].length;
  const avg = sentences.reduce((sum, s) => sum + [...s].length, 0) / Math.max(1, sentences.length);
  const long = sentences.filter((s) => [...s].length > 80).length;
  const gi = (body.match(/기운/gu) ?? []).length;
  const jargon = [...body.matchAll(JARGON_WORD)].length;
  const exampleChapters = chapters.filter((c) => c.id !== "intro" && c.id !== "ritual");
  const withExample = exampleChapters.filter((c) => c.paragraphs.some((p) => p.includes("예를 들어"))).length;

  // ── 근거 일치 ──
  const claims: { ok: boolean; what: string }[] = [];
  const counts = reading.chart.elementCounts;
  for (const m of body.matchAll(/(나무|불|흙|쇠|물)\s(하나|둘|셋|넷|다섯|여섯|일곱|여덟)(?![가-힣])/gu)) {
    const e = ELEMENT_BY_WORD[m[1] ?? ""];
    const n = COUNT_BY_WORD[m[2] ?? ""];
    if (e && n !== undefined)
      claims.push({ ok: counts[e] === n, what: `오행 개수 ${m[0]}(계산 ${counts[e]})` });
  }
  const decadeStarts = new Set(reading.story.decades.map((d) => d.startYear));
  const segmentStarts = new Set(plan.newDecade.segments.map((s) => s.from));
  const annual = new Set(reading.luck.annualOutlook.map((r) => r.year));
  const ages = new Set(reading.story.decades.map((d) => d.startAge));
  for (const sentence of sentences) {
    if (/대운|10년/u.test(sentence)) {
      for (const m of sentence.matchAll(/(\d{4})년부터/gu)) {
        const year = Number(m[1]);
        const ok = decadeStarts.has(year) || segmentStarts.has(year) || annual.has(year);
        claims.push({ ok, what: `10년 흐름 시작 연도 ${year}` });
      }
    }
    for (const m of sentence.matchAll(/한국식 나이로\s?(\d{1,3})세/gu)) {
      claims.push({ ok: ages.has(Number(m[1])), what: `한국식 나이 ${m[1]}세` });
    }
  }
  const facts = goodFacts(reading);
  const goodSet = new Set([facts.primary, ...(facts.secondary ? [facts.secondary] : [])]);
  for (const m of body.matchAll(/보태면 좋은 기운(?:인|은|이|으로)?\s?(나무|불|흙|쇠|물)/gu)) {
    const e = ELEMENT_BY_WORD[m[1] ?? ""];
    if (e) claims.push({ ok: goodSet.has(e), what: `좋은 기운 ${m[1]}` });
  }
  for (const m of body.matchAll(STRUCTURE_NAMES)) {
    claims.push({
      ok: m[1] === reading.story.structure.name,
      what: `격 이름 ${m[1]}(계산 ${reading.story.structure.name})`,
    });
  }
  const dm = reading.story.dayMaster;
  for (const m of body.matchAll(/([갑을병정무기경신임계])([목화토금수])\(\p{Script=Han}/gu)) {
    claims.push({ ok: m[1] === dm.stemKo && m[2] === dm.element, what: `일간 ${m[1]}${m[2]}` });
  }
  const meaningWords: Record<string, RegExp> = {
    비겁: /닮은|동료|버티는/u,
    식상: /표현|재능|하고 싶은/u,
    재성: /돈|현실 감각|결과를 내/u,
    관성: /책임|규칙|기대/u,
    인성: /배움|돌봄|어른의 도움|쉼/u,
  };
  for (const m of body.matchAll(
    /(나무|불|흙|쇠|물)(?:은|는)\s?([^.]{0,40}?)(?:을|를)?\s?(?:뜻해요|나타내요|자리예요|자리이기도)/gu,
  )) {
    const e = ELEMENT_BY_WORD[m[1] ?? ""];
    if (!e) continue;
    const category = elementMeaning(dm.element, e).category;
    const said = Object.entries(meaningWords)
      .filter(([, re]) => re.test(m[2] ?? ""))
      .map(([c]) => c);
    if (said.length > 0)
      claims.push({
        ok: said.includes(category),
        what: `${m[1]}의 생활 뜻 '${(m[2] ?? "").trim()}'(계산 ${category})`,
      });
  }
  const forbidden = Object.fromEntries(
    Object.entries(FORBIDDEN).map(([k, re]) => [k, (body.match(re) ?? []).length]),
  );
  // ── 문체(P24): 흐리는 말·면책 문장·연도로 여는 이야기 문장·사건 확정·지어낸 과거 ──
  const count = (re: RegExp) => [...body.matchAll(re)].length;
  const style = {
    hedges: count(HEDGE_WORD),
    disclaimers: count(DISCLAIMER),
    yearLed: sentences.filter((s) => /^\d{4}년(?:,|에는|은|부터)/u.test(s)).length,
    eventClaims: sentences.filter((s) => !EVENT_EXEMPT.test(s) && new RegExp(EVENT_CLAIM.source, "u").test(s))
      .length,
    pastClaims: count(PAST_EXPERIENCE),
  };

  const notes = new Map<string, number>();
  for (const call of [...(sample.basic?.calls ?? []), ...(sample.deepPart?.calls ?? [])]) {
    for (const note of call.notes) {
      const key = note
        .replace(/^[^:]+: /u, "")
        .replace(/\(.*$/u, "")
        .trim();
      notes.set(key, (notes.get(key) ?? 0) + 1);
    }
  }
  const attempts = [...(sample.basic?.calls ?? []), ...(sample.deepPart?.calls ?? [])].map(
    (c) => `${c.key}:${c.attempts.map((a) => a.mode).join("+") || "-"}`,
  );

  return {
    path,
    sample,
    rows,
    repeats,
    advice,
    adviceRepeats,
    chars,
    sentences: sentences.length,
    avg,
    long,
    gi,
    jargon,
    withExample,
    exampleChapters: exampleChapters.length,
    claims,
    forbidden,
    style,
    notes,
    attempts,
  };
}

const pct = (a: number, b: number) => (b === 0 ? "-" : `${((100 * a) / b).toFixed(0)}%`);

for (const path of process.argv.slice(2)) {
  const m = measure(path);
  const name = m.sample.label ?? path;
  console.log(`\n## ${name}`);
  console.log(`- 파일: ${path.split("/").at(-1)}`);
  console.log(`- 시도: ${m.attempts.join(" · ")} (AI 요청 ${m.sample.apiRequests}번)`);
  for (const group of ["do", "stop"] as const) {
    const r = m.rows[group];
    console.log(
      `- 행동(${group === "do" ? "권하는 행동" : "멈춤·삼감"}) ${r.total}개 · 종류 분류 ${r.classified} · 앞 장과 같은 종류 ${r.repeated}(${pct(r.repeated, r.classified)}) · 그중 근거 없음 ${r.ungrounded}`,
    );
  }
  console.log(
    `- 가독성 대리 지표: 본문 ${m.chars}자(공백 제외) · 문장 ${m.sentences}개 · 평균 ${m.avg.toFixed(1)}자 · 80자 넘는 문장 ${m.long}(${pct(m.long, m.sentences)}) · '기운' 1천 자당 ${((1000 * m.gi) / m.chars).toFixed(1)} · 명리 용어 1천 자당 ${((1000 * m.jargon) / m.chars).toFixed(1)} · '예를 들어' 있는 장 ${m.withExample}/${m.exampleChapters}`,
  );
  const bad = m.claims.filter((c) => !c.ok);
  console.log(
    `- 근거 일치: 확인한 주장 ${m.claims.length}개 중 일치 ${m.claims.length - bad.length}${bad.length > 0 ? ` — 어긋남: ${bad.map((c) => c.what).join(" / ")}` : ""}`,
  );
  console.log(
    `- 문체(P24): 흐리는 말 1천 자당 ${((1000 * m.style.hedges) / m.chars).toFixed(1)} · 면책 문장 ${m.style.disclaimers} · 연도로 여는 문장 ${m.style.yearLed} · 사건 확정 ${m.style.eventClaims} · 과거 단정 ${m.style.pastClaims}`,
  );
  console.log(
    `- 쓰지 않을 말: ${Object.entries(m.forbidden)
      .map(([k, n]) => `${k} ${n}`)
      .join(" · ")}`,
  );
  if (m.notes.size > 0) console.log(`- 검사 메모: ${[...m.notes].map(([k, n]) => `${k} ×${n}`).join(" · ")}`);
  console.log(
    `- 본문 속 권유 문장(참고): 종류 분류 ${m.advice.length}개 · 다른 장과 같은 종류 ${m.adviceRepeats.length}(${pct(m.adviceRepeats.length, m.advice.length)})`,
  );
  if (m.repeats.length > 0) {
    console.log("- 같은 종류가 다시 나온 행동:");
    for (const line of m.repeats) console.log(`  - ${line}`);
  }
}
