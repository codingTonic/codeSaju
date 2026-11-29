// 렌더 파일 정리: 시작할 때 한 번 + 5분마다(04 2.3, 방문자가 없어도 지운다). 렌더 폴더는 노드마다 따로라
// 큐 일정이 아니라 프로세스 안 타이머로 돈다.
import { RENDER_RETENTION_MS, type SweepResult, sweepRenders } from "@paseo/video/render";

export const SWEEP_INTERVAL_MS = 5 * 60_000;

export interface RenderSweeper {
  /** 시작할 때 한 번 돈 정리의 결과 */
  first: Promise<SweepResult>;
  stop(): void;
}

export function startRenderSweeper(options: {
  dir: string;
  retentionMs?: number;
  intervalMs?: number;
}): RenderSweeper {
  const retentionMs = options.retentionMs ?? RENDER_RETENTION_MS;
  const sweep = async () => {
    const result = await sweepRenders({ dir: options.dir, retentionMs });
    if (result.deleted > 0)
      console.log(`[worker] render sweep deleted=${result.deleted} kept=${result.kept}`);
    return result;
  };
  const report = (error: unknown) => console.error("[worker] render sweep failed:", error);
  const first = sweep();
  first.catch(report);
  const timer = setInterval(() => void sweep().catch(report), options.intervalMs ?? SWEEP_INTERVAL_MS);
  timer.unref();
  return { first, stop: () => clearInterval(timer) };
}
