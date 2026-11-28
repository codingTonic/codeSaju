// 견본 풀이 하나로 숏폼 자막 + 책 기본편(+ --deep 심화편)을 Gemini로 써 본다(네트워크 사용, 키 필요).
// 실행: pnpm --filter @paseo/writer sample [--deep] [--concern love|work|money|people|other] [--text "고민 글"]
//        [--nickname 하루] [--budget 12]
// 결과는 packages/writer/out/(gitignore)에 JSON으로 남긴다. 운영자 기록(시도·고칠 점)도 함께 담는다.
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseArgs } from "node:util";
import { CONCERN_KINDS, type ConcernKind, computeReading, koreanToday } from "@paseo/content";
import type { BirthInput } from "@paseo/saju-core";
import {
  type BookPartResult,
  CallBudget,
  type CallRecord,
  type ConcernInput,
  checkText,
  geminiProviderFromEnv,
  writeBookBasic,
  writeBookDeep,
  writeVideoScript,
} from "../src/index.ts";

/** 견본 입력(실제 사람 아님). 생년월일은 계산에만 쓰고 AI에는 보내지 않는다. */
const SAMPLE_BIRTH: BirthInput = {
  calendar: "solar",
  year: 1992,
  month: 5,
  day: 17,
  isLeapMonth: false,
  hour: 14,
  minute: 30,
  gender: "female",
};

const rootEnv = resolve(import.meta.dirname, "../../../.env");
if (existsSync(rootEnv)) process.loadEnvFile(rootEnv);

const { values } = parseArgs({
  options: {
    deep: { type: "boolean", default: false },
    concern: { type: "string" },
    text: { type: "string" },
    nickname: { type: "string", default: "하루" },
    budget: { type: "string", default: "12" },
  },
});

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

const provider = geminiProviderFromEnv(process.env);
if (!provider) {
  fail(
    "GEMINI_API_KEY가 없어 AI 요청을 보내지 않았어요.\n" +
      "저장소 루트 .env(또는 환경변수)에 GEMINI_API_KEY를 넣고 다시 실행하세요. " +
      "선택: GEMINI_MODEL(기본 gemini-3.8-flash), GEMINI_FALLBACK_MODELS(쉼표로 구분).",
  );
}

let concern: ConcernInput | null = null;
if (values.concern !== undefined) {
  if (!CONCERN_KINDS.includes(values.concern as ConcernKind)) {
    fail(`--concern은 ${CONCERN_KINDS.join("|")} 중 하나여야 해요.`);
  }
  concern = { kind: values.concern as ConcernKind, text: values.text ?? null };
} else if (values.text !== undefined) {
  fail("--text는 --concern과 함께 써야 해요(고민 종류를 골라야 글 칸이 열려요).");
}
const limit = Number(values.budget);
if (!Number.isInteger(limit) || limit < 1) fail("--budget은 1 이상의 정수여야 해요.");

const referenceDate = koreanToday();
const reading = computeReading(SAMPLE_BIRTH, referenceDate, "sample");
const deps = { provider, check: checkText, budget: new CallBudget(limit) };

function summarize(label: string, calls: readonly CallRecord[]): void {
  for (const call of calls) {
    console.log(`  ${label} ${call.key}: ${call.status}${call.failure ? ` (${call.failure})` : ""}`);
    for (const attempt of call.attempts) {
      const model = attempt.model ?? "-";
      const error = attempt.error ? ` 오류 ${attempt.error.kind}` : "";
      console.log(`    시도 ${attempt.attempt} [${attempt.requested.join(", ")}] ${model}${error}`);
      for (const problem of attempt.problems.slice(0, 8)) console.log(`      - ${problem}`);
    }
  }
}

console.log(`기준일 ${referenceDate}, 모델 ${provider.model}, 요청 상한 ${limit}`);
const video = await writeVideoScript(reading, concern, deps);
console.log(`숏폼: ${video.status}`);
summarize("영상", [video.call]);

let basic: BookPartResult | null = null;
let deep: BookPartResult | null = null;
if (!video.halted) {
  basic = await writeBookBasic(reading, concern, deps, { nickname: values.nickname });
  console.log(`기본편: ${basic.status}`);
  summarize("기본편", basic.calls);
  if (values.deep && basic.status === "complete" && !basic.halted) {
    deep = await writeBookDeep(reading, concern, deps, basic, { nickname: values.nickname, video });
    console.log(`심화편: ${deep.status}`);
    summarize("심화편", deep.calls);
  } else if (values.deep) {
    console.log("심화편: 기본편이 끝나지 않아 쓰지 않았어요.");
  }
}

const outDir = resolve(import.meta.dirname, "../out");
mkdirSync(outDir, { recursive: true });
const file = resolve(outDir, `sample-${new Date().toISOString().replaceAll(/[:.]/gu, "-")}.json`);
writeFileSync(
  file,
  `${JSON.stringify({ referenceDate, concernKind: concern?.kind ?? null, budgetSpent: deps.budget.spent, video, basic, deep }, null, 2)}\n`,
);
console.log(`요청 ${deps.budget.spent}번 · 저장: ${file}`);
const ok =
  video.status === "done" && basic?.status === "complete" && (!values.deep || deep?.status === "complete");
process.exit(ok ? 0 : 2);
