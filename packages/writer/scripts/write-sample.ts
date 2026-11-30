// 견본 풀이 하나로 숏폼 자막 + 책 기본편(+ --deep 심화편)을 Gemini로 써 본다(네트워크 사용, 키 필요).
// 실행: pnpm --filter @paseo/writer sample [--deep] [--concern love|work|money|people|other] [--text "고민 글"]
//        [--nickname 하루] [--budget 10] [--birth YYYY-MM-DD[THH:MM]] [--gender female|male] [--label 이름]
// 결과는 packages/writer/out/(gitignore)에 JSON으로 남긴다. 운영자 기록(시도·고칠 점)과 진단 기록
// (시도마다 초안·고친 문장·검사 결과·분량·지연·토큰)을 함께 담는다. API 키는 출력·파일 어디에도 남기지 않는다.
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseArgs } from "node:util";
import { GoogleGenAI } from "@google/genai";
import { CONCERN_KINDS, type ConcernKind, computeReading, koreanToday } from "@paseo/content";
import type { BirthInput } from "@paseo/saju-core";
import {
  type AttemptTrace,
  type BookPartResult,
  CallBudget,
  type CallRecord,
  type ConcernInput,
  checkText,
  type GeminiClient,
  geminiProviderFromEnv,
  READING_BUDGET,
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
    // 영상 자막만 만든다(책을 쓰지 않아 요청 수를 아낀다)
    "video-only": { type: "boolean", default: false },
    // 책만 쓴다(영상 자막 요청을 아낀다 — 책 문체 비교용, P24)
    "book-only": { type: "boolean", default: false },
    concern: { type: "string" },
    text: { type: "string" },
    nickname: { type: "string", default: "하루" },
    budget: { type: "string", default: String(READING_BUDGET) },
    birth: { type: "string" },
    gender: { type: "string" },
    label: { type: "string" },
  },
});

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

/** --birth 1992-05-17 또는 1992-05-17T14:30(양력). 시각이 없으면 '모름'. */
function birthInput(birth: string | undefined, gender: string | undefined): BirthInput {
  if (gender !== undefined && gender !== "female" && gender !== "male") {
    fail("--gender는 female|male 중 하나여야 해요.");
  }
  const base = birth === undefined ? SAMPLE_BIRTH : null;
  if (base) return gender ? { ...base, gender } : base;
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?$/u.exec(birth ?? "");
  if (!match) fail("--birth는 YYYY-MM-DD 또는 YYYY-MM-DDTHH:MM 형식이어야 해요(양력).");
  const [, y, mo, d, h, mi] = match;
  return {
    calendar: "solar",
    year: Number(y),
    month: Number(mo),
    day: Number(d),
    isLeapMonth: false,
    hour: h === undefined ? null : Number(h),
    minute: mi === undefined ? null : Number(mi),
    gender: gender ?? "female",
  };
}

const apiKey = process.env.GEMINI_API_KEY?.trim();
if (!apiKey) {
  fail(
    "GEMINI_API_KEY가 없어 AI 요청을 보내지 않았어요.\n" +
      "저장소 루트 .env(또는 환경변수)에 GEMINI_API_KEY를 넣고 다시 실행하세요. " +
      "선택: GEMINI_MODEL(기본 gemini-3.8-flash), GEMINI_FALLBACK_MODELS(쉼표로 구분).",
  );
}
// 실제 HTTP 요청 수(대체 모델·바쁨 재시도 포함)를 세려고 SDK 호출을 감싼다. 예산(budget)은 시도 수만 센다.
const sdk = new GoogleGenAI({ apiKey });
let apiRequests = 0;
const client: GeminiClient = {
  models: {
    generateContent: (params) => {
      apiRequests += 1;
      return sdk.models.generateContent(params);
    },
  },
};
const provider = geminiProviderFromEnv(process.env, { client });
if (!provider) fail("GEMINI_API_KEY를 읽지 못했어요.");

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

const birth = birthInput(values.birth, values.gender);
const referenceDate = koreanToday();
const reading = computeReading(birth, referenceDate, "sample");
const traces: AttemptTrace[] = [];
const deps = {
  provider,
  check: checkText,
  budget: new CallBudget(limit),
  trace: (event: AttemptTrace) => traces.push(event),
};

function summarize(label: string, calls: readonly CallRecord[]): void {
  for (const call of calls) {
    console.log(`  ${label} ${call.key}: ${call.status}${call.failure ? ` (${call.failure})` : ""}`);
    for (const attempt of call.attempts) {
      const model = attempt.model ?? "-";
      const error = attempt.error ? ` 오류 ${attempt.error.kind}` : "";
      const usage = attempt.usage
        ? ` 입력 ${attempt.usage.inputTokens} · 출력 ${attempt.usage.outputTokens} · 추론 ${attempt.usage.thinkingTokens}`
        : "";
      const trace = traces.find((t) => t.call === call.key && t.record === attempt);
      const lengths = (trace?.lengths ?? [])
        .map((l) => `${l.id} ${l.length}/${l.floor}${l.passed ? "" : "✗"}`)
        .join(", ");
      console.log(
        `    시도 ${attempt.attempt} ${attempt.mode} [${attempt.requested.join(", ")}] ${model}${error} ${attempt.latencyMs ?? "-"}ms${usage}${lengths ? ` | ${lengths}` : ""}`,
      );
      for (const problem of attempt.problems.slice(0, 8)) console.log(`      - ${problem}`);
    }
    // soft 메모(W11 비슷한 문장·W19 추상어·W20 분량 등)를 규칙·코드별로 센다
    const counts = new Map<string, number>();
    for (const note of call.notes) {
      const key = note
        .replace(/^[^:]+: /u, "")
        .replace(/\(.*$/u, "")
        .trim();
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    if (counts.size > 0) {
      console.log(`    메모: ${[...counts].map(([key, n]) => `${key} ×${n}`).join(" · ")}`);
    }
  }
}

console.log(
  `기준일 ${referenceDate}, 모델 ${provider.model}, 요청 상한 ${limit}, 출생 ${birth.year}-${birth.month}-${birth.day} ${birth.hour ?? "?"}:${birth.minute ?? "?"} ${birth.gender}`,
);
const video = values["book-only"] ? null : await writeVideoScript(reading, concern, deps);
if (video) {
  console.log(`숏폼: ${video.status}`);
  summarize("영상", [video.call]);
}

let basic: BookPartResult | null = null;
let deep: BookPartResult | null = null;
if (!video?.halted && !values["video-only"]) {
  basic = await writeBookBasic(reading, concern, deps, { nickname: values.nickname });
  console.log(`기본편: ${basic.status}`);
  summarize("기본편", basic.calls);
  if (values.deep && basic.status === "complete" && !basic.halted) {
    deep = await writeBookDeep(reading, concern, deps, basic, {
      nickname: values.nickname,
      video: video ?? null,
    });
    console.log(`심화편: ${deep.status}`);
    summarize("심화편", deep.calls);
  } else if (values.deep) {
    console.log("심화편: 기본편이 끝나지 않아 쓰지 않았어요.");
  }
}

const outDir = resolve(import.meta.dirname, "../out");
mkdirSync(outDir, { recursive: true });
const stamp = new Date().toISOString().replaceAll(/[:.]/gu, "-");
const label = values.label ? `${values.label.replaceAll(/[^\w-]/gu, "_")}-` : "";
const file = resolve(outDir, `sample-${label}${stamp}.json`);
writeFileSync(
  file,
  `${JSON.stringify(
    {
      label: values.label ?? null,
      referenceDate,
      birth,
      concern,
      deep: values.deep,
      budgetSpent: deps.budget.spent,
      apiRequests,
      computed: {
        structure: reading.story.structure.name,
        dayMaster: reading.story.dayMaster,
      },
      video,
      basic,
      deepPart: deep,
      traces,
    },
    null,
    2,
  )}\n`,
);
console.log(`시도 ${deps.budget.spent}번 · API 요청 ${apiRequests}번 · 저장: ${file}`);
const ok =
  (video === null || video.status === "done") &&
  (values["video-only"] || (basic?.status === "complete" && (!values.deep || deep?.status === "complete")));
process.exit(ok ? 0 : 2);
