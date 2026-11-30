// 영상 B 계획 견본(P23): write-sample이 만든 책(JSON)으로 장면 틀을 보고(--ai 없으면 AI 호출 없음), --ai면 Gemini로 자막까지 만든다.
// 실행: pnpm --filter @paseo/writer exec tsx scripts/story-sample.ts out/sample-….json [--ai] [--out out/story-….json]
// 결과 계획(JSON)에는 원문 위치·검증 기록이 들어 있다. 견본 생년월일은 실제 사람이 아니다. API 키는 출력하지 않는다.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseArgs } from "node:util";
import { buildBookPlan, type Concern, computeReading } from "@paseo/content";
import type { BookPartResult } from "../src/generate/types.ts";
import {
  bookFocus,
  bookSource,
  CallBudget,
  checkText,
  geminiProviderFromEnv,
  planScenes,
  refLabel,
  writeBookStory,
} from "../src/index.ts";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  args: process.argv.slice(2).filter((a) => a !== "--"),
  options: { ai: { type: "boolean", default: false }, out: { type: "string" } },
});
const file = positionals[0];
if (!file) throw new Error("책 견본 JSON 경로를 주세요");
const sample = JSON.parse(readFileSync(file, "utf8"));
const reading = computeReading(sample.birth, sample.referenceDate, "sample");
const concern: Concern = sample.concern
  ? { kind: sample.concern.kind, hasText: sample.concern.text !== null }
  : null;
const parts: { part: "basic" | "deep"; result: BookPartResult }[] = [
  ...(sample.basic ? [{ part: "basic" as const, result: sample.basic }] : []),
  ...(sample.deepPart ? [{ part: "deep" as const, result: sample.deepPart }] : []),
];

const source = bookSource(parts);
const focus = bookFocus(source, concern);
console.log(`책 해시 ${source.bookHash} · 편 ${source.parts.join("+")} · 문장 ${source.sentences.length}`);
console.log(
  `주제: ${focus.topics.map((t) => `${t.topic} ${t.score}`).join(" · ")} → 중심 ${focus.primary}${focus.secondary ? `·${focus.secondary}` : ""}, 틀 ${focus.arc}`,
);

if (!values.ai) {
  const { scenes, conflicts } = planScenes(reading, buildBookPlan(reading, concern), source, focus);
  for (const s of scenes)
    console.log(
      `- ${s.id} [${s.role}] ${s.visual}/${s.action}/${s.emotion}${s.plate ? ` ${s.plate}` : ""} ← ${s.sources.map((x) => `${refLabel(x.ref)}: ${x.text}`).join(" | ")}`,
    );
  if (conflicts.length > 0)
    console.log(`책-계산 충돌(영상에서 뺀 문장): ${conflicts.map((c) => c.claim).join(" / ")}`);
} else {
  const rootEnv = resolve(import.meta.dirname, "../../../.env");
  if (existsSync(rootEnv)) process.loadEnvFile(rootEnv);
  const provider = geminiProviderFromEnv(process.env);
  if (!provider) throw new Error("GEMINI_API_KEY가 없어요");
  const budget = new CallBudget(2);
  const result = await writeBookStory(
    { reading, concern, bookId: "sample", parts },
    { provider, check: checkText, budget },
  );
  console.log(
    `결과: ${result.status}${result.failure ? ` (${result.failure})` : ""} · 요청 ${budget.spent}번`,
  );
  for (const a of result.attempts)
    console.log(
      `  시도 ${a.attempt} ${a.mode} [${a.requested.join(",")}] ${a.latencyMs}ms 입력 ${a.usage?.inputTokens ?? "-"} 출력 ${a.usage?.outputTokens ?? "-"} 고칠 점 ${a.problems.length}`,
    );
  for (const s of result.plan?.scenes ?? [])
    console.log(
      `- ${s.id} ${s.seconds}s ${s.visual}/${s.action}/${s.emotion}${s.plate ? ` ${s.plate}` : ""} | ${s.lines.join(" / ")} [${s.emphasis ?? "-"}]\n    ← ${s.sources.map((x) => `${refLabel(x.ref)}: ${x.text}`).join(" | ")}`,
    );
  for (const d of result.validation?.dropped ?? []) console.log(`  뺀 장면 ${d.id}: ${d.reason}`);
  if (result.plan) console.log(`전체 ${result.plan.validation.totalSeconds}초`);
  if (values.out) writeFileSync(values.out, `${JSON.stringify(result, null, 2)}\n`);
}
