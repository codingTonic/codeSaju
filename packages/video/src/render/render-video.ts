// 숏폼 MP4 렌더. 파일 이름은 입력의 해시뿐이라 이름·생년월일 같은 개인정보가 경로에 들어가지 않는다(04 2.5).
import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { chmod, mkdir, rename, rm, stat } from "node:fs/promises";
import { join, resolve } from "node:path";
import { makeCancelSignal, openBrowser, renderMedia, selectComposition } from "@remotion/renderer";
import type { VideoProps } from "../props.ts";
import { COMPOSITION_ID } from "../props.ts";
import { ensureRenderBrowser } from "./browser.ts";
import { bundleOnce, bundleSourceHash, DEFAULT_ENTRY } from "./bundle.ts";
import { canonicalJson, sha256Hex } from "./hash.ts";
import { probeVideo } from "./probe.ts";

/** 한 편 최대 렌더 시간(04 3장: 한 편 최대 10분). */
export const DEFAULT_RENDER_TIMEOUT_MS = 10 * 60_000;
/** h264 화질(낮을수록 좋음, Remotion 기본 18). 자막·도형 위주 화면이라 20이면 SNS 재압축 전 원본으로 충분하다. */
export const RENDER_CRF = 20;
/** 완성 파일: 해시 16자 + .mp4 */
export const RENDER_FILE_PATTERN = /^[0-9a-f]{16}\.mp4$/;
/** 쓰는 중인 파일: 해시 16자 + 임의 8자 + .partial.mp4 (Remotion이 확장자를 코덱과 맞춰 보므로 .mp4로 끝낸다) */
export const PARTIAL_FILE_PATTERN = /^[0-9a-f]{16}\.[0-9a-f]{8}\.partial\.mp4$/;

export interface RenderProgress {
  /** 0~1 */
  progress: number;
  renderedFrames: number;
  encodedFrames: number;
}

export interface RenderVideoOptions<P extends object = VideoProps> {
  props: P;
  /** 결과 폴더(없으면 0700으로 만든다) */
  outDir: string;
  /** 이미 만든 번들 주소. 없으면 entryPath를 bundleOnce로 번들한다. */
  serveUrl?: string;
  /** 기본: packages/video/src/remotion/index.ts */
  entryPath?: string;
  /** 기본: COMPOSITION_ID("ShortVideo") */
  compositionId?: string;
  /** 번들·브라우저 준비를 뺀 렌더 전체 제한 시간. 넘기면 렌더를 멈추고 RenderTimeoutError. */
  timeoutMs?: number;
  /** 동시에 그리는 브라우저 탭 수(Remotion concurrency: 숫자 또는 "50%"). 기본은 Remotion이 고른다. */
  concurrency?: number | string | null;
  onProgress?: (progress: RenderProgress) => void;
  /** 작업 취소(예: pg-boss job.signal). 멈추면 쓰다 만 파일을 지우고 signal.reason으로 실패한다. */
  signal?: AbortSignal;
  /** 기본: ensureRenderBrowser()가 준비한 Chrome Headless Shell */
  browserExecutable?: string;
}

export interface RenderVideoResult {
  path: string;
  bytes: number;
  frames: number;
  durationSeconds: number;
  /** 같은 입력으로 이미 만든 파일을 돌려줬으면 true */
  cached: boolean;
}

export class RenderTimeoutError extends Error {
  constructor(timeoutMs: number) {
    super(`영상 렌더가 ${Math.round(timeoutMs / 1000)}초 안에 끝나지 않았어요`);
    this.name = "RenderTimeoutError";
  }
}

/**
 * 결과 파일 이름(확장자 제외). 입력(props)의 정렬된 JSON에 컴포지션 id와 번들 소스(장면 코드)를 함께 해시해,
 * 장면 코드를 고치면 예전 영상이 캐시로 나오지 않게 한다.
 */
export function renderKey(props: object, compositionId: string, source: string): string {
  return sha256Hex(canonicalJson({ compositionId, source, props })).slice(0, 16);
}

const inFlight = new Map<string, Promise<RenderVideoResult>>();

async function existingResult(path: string): Promise<RenderVideoResult> {
  const [info, probe] = await Promise.all([stat(path), probeVideo(path)]);
  return {
    path,
    bytes: info.size,
    frames: probe.frames,
    // 컨테이너 길이는 오디오 트랙 때문에 몇 ms 길 수 있어, 새로 렌더할 때와 같게 영상 프레임으로 센다.
    durationSeconds: Math.round((probe.frames / probe.fps) * 1000) / 1000,
    cached: true,
  };
}

export async function renderVideo<P extends object = VideoProps>(
  options: RenderVideoOptions<P>,
): Promise<RenderVideoResult> {
  options.signal?.throwIfAborted();
  const entryPath = resolve(options.entryPath ?? DEFAULT_ENTRY);
  const compositionId = options.compositionId ?? COMPOSITION_ID;
  const outDir = resolve(options.outDir);
  // 함수·undefined·Date를 걸러 낸, 실제로 브라우저에 넘어가는 모양으로 맞춘다.
  const inputProps = JSON.parse(canonicalJson(options.props)) as Record<string, unknown>;
  const source = options.serveUrl ?? (await bundleSourceHash(entryPath));
  const key = renderKey(inputProps, compositionId, source);
  const finalPath = join(outDir, `${key}.mp4`);

  if (existsSync(finalPath)) return existingResult(finalPath);
  const running = inFlight.get(finalPath);
  if (running) return running.then((result) => ({ ...result, cached: true }));

  const job = renderFresh({ ...options, entryPath, compositionId, outDir, inputProps, key, finalPath });
  inFlight.set(finalPath, job);
  try {
    return await job;
  } finally {
    inFlight.delete(finalPath);
  }
}

interface FreshRender<P extends object> extends RenderVideoOptions<P> {
  entryPath: string;
  compositionId: string;
  outDir: string;
  inputProps: Record<string, unknown>;
  key: string;
  finalPath: string;
}

async function renderFresh<P extends object>(job: FreshRender<P>): Promise<RenderVideoResult> {
  await mkdir(job.outDir, { recursive: true, mode: 0o700 });
  const [serveUrl, browserExecutable] = await Promise.all([
    job.serveUrl ?? bundleOnce(job.entryPath),
    job.browserExecutable ?? ensureRenderBrowser(),
  ]);
  job.signal?.throwIfAborted();

  const partialPath = join(job.outDir, `${job.key}.${randomBytes(4).toString("hex")}.partial.mp4`);
  const timeoutMs = job.timeoutMs ?? DEFAULT_RENDER_TIMEOUT_MS;
  const { cancelSignal, cancel } = makeCancelSignal();
  const browser = await openBrowser("chrome", { browserExecutable, logLevel: "error" });

  let stopReason: unknown = null;
  const stop = (reason: unknown) => {
    if (stopReason !== null) return;
    stopReason = reason;
    cancel();
    // selectComposition은 취소 신호를 받지 않으므로 브라우저를 닫아 멈춘다.
    void browser.close({ silent: true }).catch(() => undefined);
  };
  const timer = setTimeout(() => stop(new RenderTimeoutError(timeoutMs)), timeoutMs);
  const onAbort = () => stop(job.signal?.reason ?? new Error("영상 렌더가 취소됐어요"));
  job.signal?.addEventListener("abort", onAbort, { once: true });
  if (job.signal?.aborted) onAbort();

  try {
    const composition = await selectComposition({
      serveUrl,
      id: job.compositionId,
      inputProps: job.inputProps,
      puppeteerInstance: browser,
      logLevel: "error",
    });
    await renderMedia({
      serveUrl,
      composition,
      inputProps: job.inputProps,
      codec: "h264",
      crf: RENDER_CRF,
      pixelFormat: "yuv420p",
      // 배경음악(결정 P13): h264 기본 오디오 코덱 AAC
      audioCodec: "aac",
      outputLocation: partialPath,
      overwrite: true,
      concurrency: job.concurrency ?? null,
      puppeteerInstance: browser,
      cancelSignal,
      logLevel: "error",
      onProgress: (p) =>
        job.onProgress?.({
          progress: p.progress,
          renderedFrames: p.renderedFrames,
          encodedFrames: p.encodedFrames,
        }),
    });
    if (stopReason !== null) throw stopReason;
    await chmod(partialPath, 0o600);
    await rename(partialPath, job.finalPath);
    const info = await stat(job.finalPath);
    return {
      path: job.finalPath,
      bytes: info.size,
      frames: composition.durationInFrames,
      durationSeconds: composition.durationInFrames / composition.fps,
      cached: false,
    };
  } catch (error) {
    await rm(partialPath, { force: true });
    throw stopReason ?? error;
  } finally {
    clearTimeout(timer);
    job.signal?.removeEventListener("abort", onAbort);
    await browser.close({ silent: true }).catch(() => undefined);
  }
}
