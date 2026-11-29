// 렌더 캐시 키. 같은 입력이면 같은 이름이 나오도록 키 순서를 고정한 JSON으로 해시한다.
import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { join, relative } from "node:path";

/** 객체 키를 정렬해 직렬화한다. undefined 칸은 JSON.stringify와 같이 뺀다. */
export function canonicalJson(value: unknown): string {
  return JSON.stringify(sortKeys(value));
}

function sortKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (value !== null && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return Object.fromEntries(entries.map(([k, v]) => [k, sortKeys(v)]));
  }
  return value;
}

export function sha256Hex(text: string): string {
  return createHash("sha256").update(text).digest("hex");
}

async function listFiles(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true, recursive: true });
  return entries
    .filter((e) => e.isFile() && !e.name.startsWith("."))
    .map((e) => join(e.parentPath, e.name))
    .filter((path) => !path.includes("/node_modules/"))
    .sort();
}

/** 폴더(또는 파일)들의 내용 해시. 경로는 `base` 기준 상대 경로로 넣어 저장소 위치와 무관하게 한다. */
export async function hashSources(paths: readonly string[], base: string): Promise<string> {
  const hash = createHash("sha256");
  for (const path of [...new Set(paths)].sort()) {
    const files = await listFiles(path).catch(async (error: NodeJS.ErrnoException) => {
      if (error.code === "ENOTDIR") return [path];
      throw error;
    });
    for (const file of files) {
      hash.update(relative(base, file));
      hash.update("\0");
      hash.update(await readFile(file));
      hash.update("\0");
    }
  }
  return hash.digest("hex");
}
