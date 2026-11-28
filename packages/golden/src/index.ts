// 0단계에서 원본 엔진으로 만든 정답 데이터(fixtures/golden)를 읽는다.
// 큰 파일은 git에 압축본(.jsonl.gz)만 있으므로 .gz를 먼저 찾고, 없으면 원본 .jsonl을 읽는다.
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { gunzipSync } from "node:zlib";

export const GOLDEN_DIR = resolve(import.meta.dirname, "../../../fixtures/golden");

export type GoldenName = "inputs" | "calendar" | "story" | "luck" | "cast" | "writing-cases";

/** fixtures/golden/inputs.jsonl 한 줄. hour·minute가 null이면 태어난 시각을 모름. */
export interface GoldenInput {
  id: string;
  tag: string;
  calendar: "solar" | "lunar";
  year: number;
  month: number;
  day: number;
  isLeapMonth: boolean;
  hour: number | null;
  minute: number | null;
  gender: "male" | "female";
}

/** 원본 엔진이 이 입력을 거절한 줄. */
export interface GoldenError {
  id: string;
  error: string;
}

export function goldenPath(name: GoldenName): string {
  const gz = resolve(GOLDEN_DIR, `${name}.jsonl.gz`);
  if (existsSync(gz)) return gz;
  const plain = resolve(GOLDEN_DIR, `${name}.jsonl`);
  if (existsSync(plain)) return plain;
  throw new Error(`golden fixture not found: ${name} (looked in ${GOLDEN_DIR})`);
}

export function readGolden<T = unknown>(name: GoldenName): T[] {
  const path = goldenPath(name);
  const raw = readFileSync(path);
  const text = path.endsWith(".gz") ? gunzipSync(raw).toString("utf8") : raw.toString("utf8");
  return text
    .split("\n")
    .filter((line) => line.length > 0)
    .map((line, index) => {
      try {
        return JSON.parse(line) as T;
      } catch (cause) {
        throw new Error(`${name}: invalid JSON on line ${index + 1}`, { cause });
      }
    });
}

export function readInputs(): GoldenInput[] {
  return readGolden<GoldenInput>("inputs");
}

export function isGoldenError(row: unknown): row is GoldenError {
  return typeof row === "object" && row !== null && "error" in row && "id" in row;
}
