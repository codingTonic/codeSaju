// 렌더 파일 보관 기간 정리(04 2.3: 만든 파일은 24시간 뒤 삭제, 쓰다 만 파일은 정리 때 지움).
import { readdir, rm, stat } from "node:fs/promises";
import { join } from "node:path";
import { DEFAULT_RENDER_TIMEOUT_MS, PARTIAL_FILE_PATTERN, RENDER_FILE_PATTERN } from "./render-video.ts";

/** 04 2.3 서버 보관 24시간 */
export const RENDER_RETENTION_MS = 24 * 60 * 60_000;
/** 쓰다 만 파일: 렌더 제한 시간의 두 배가 지나도 남아 있으면 죽은 프로세스가 남긴 것이다. */
export const PARTIAL_MAX_AGE_MS = 2 * DEFAULT_RENDER_TIMEOUT_MS;

export interface SweepOptions {
  dir: string;
  retentionMs?: number;
  partialMaxAgeMs?: number;
  now?: number;
}

export interface SweepResult {
  deleted: number;
  kept: number;
}

/**
 * 보관 기간이 지난 완성 영상과 오래된 쓰다 만 파일을 지운다. 이 모듈이 만든 이름 모양의 파일만 건드린다
 * (폴더 안의 다른 파일·하위 폴더는 그대로). 폴더가 없으면 아무것도 하지 않는다.
 */
export async function sweepRenders(options: SweepOptions): Promise<SweepResult> {
  const now = options.now ?? Date.now();
  const retentionMs = options.retentionMs ?? RENDER_RETENTION_MS;
  const partialMaxAgeMs = options.partialMaxAgeMs ?? PARTIAL_MAX_AGE_MS;
  let names: string[];
  try {
    names = await readdir(options.dir);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return { deleted: 0, kept: 0 };
    throw error;
  }
  let deleted = 0;
  let kept = 0;
  for (const name of names) {
    const maxAge = RENDER_FILE_PATTERN.test(name)
      ? retentionMs
      : PARTIAL_FILE_PATTERN.test(name)
        ? partialMaxAgeMs
        : null;
    if (maxAge === null) continue;
    const path = join(options.dir, name);
    const info = await stat(path).catch(() => null);
    if (!info?.isFile()) continue;
    if (now - info.mtimeMs >= maxAge) {
      await rm(path, { force: true });
      deleted += 1;
    } else {
      kept += 1;
    }
  }
  return { deleted, kept };
}
