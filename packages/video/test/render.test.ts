// 실제 렌더 테스트: Chrome Headless Shell이 필요하다(없으면 beforeAll에서 내려받는다, 약 140MB).
import { existsSync } from "node:fs";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join, resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  bundleOnce,
  canonicalJson,
  ensureRenderBrowser,
  probeVideo,
  RENDER_FILE_PATTERN,
  RenderTimeoutError,
  renderKey,
  renderVideo,
} from "../src/render/index.ts";
import { TINY_COMPOSITION_ID, type TinyProps } from "./fixtures/tiny/Root.tsx";

const entryPath = resolve(import.meta.dirname, "fixtures/tiny/index.ts");
let outDir = "";

beforeAll(async () => {
  outDir = await mkdtemp(join(tmpdir(), "paseo-render-test-"));
  await ensureRenderBrowser();
}, 600_000);

afterAll(async () => {
  if (outDir) await rm(outDir, { recursive: true, force: true });
});

function render(props: TinyProps, extra: { timeoutMs?: number; signal?: AbortSignal } = {}) {
  return renderVideo({
    props,
    outDir,
    entryPath,
    compositionId: TINY_COMPOSITION_ID,
    concurrency: 1,
    ...extra,
  });
}

describe("render key", () => {
  it("ignores key order and changes with props, composition and source", () => {
    expect(canonicalJson({ b: 1, a: { d: [2, { y: 1, x: 0 }], c: undefined } })).toBe(
      '{"a":{"d":[2,{"x":0,"y":1}]},"b":1}',
    );
    const key = renderKey({ a: 1, b: 2 }, "Tiny", "src");
    expect(key).toMatch(/^[0-9a-f]{16}$/);
    expect(renderKey({ b: 2, a: 1 }, "Tiny", "src")).toBe(key);
    expect(renderKey({ a: 1, b: 3 }, "Tiny", "src")).not.toBe(key);
    expect(renderKey({ a: 1, b: 2 }, "ShortVideo", "src")).not.toBe(key);
    expect(renderKey({ a: 1, b: 2 }, "Tiny", "src2")).not.toBe(key);
  });
});

describe("renderVideo (tiny fixture)", () => {
  it("bundles once per entry", async () => {
    const first = bundleOnce(entryPath);
    expect(bundleOnce(entryPath)).toBe(first);
    expect(existsSync(join(await first, "index.html"))).toBe(true);
  });

  it("renders a 1-second h264 MP4 named by hash only", async () => {
    const result = await render({ label: "홍길동 1990-01-01" });
    expect(result.cached).toBe(false);
    expect(basename(result.path)).toMatch(RENDER_FILE_PATTERN);
    expect(result.path).not.toContain("홍길동");
    expect(existsSync(result.path)).toBe(true);
    expect(result.bytes).toBeGreaterThan(0);
    expect(result.frames).toBe(30);
    expect(result.durationSeconds).toBe(1);

    const probe = await probeVideo(result.path);
    expect(probe.durationSeconds).toBeCloseTo(1, 1);
    expect(probe.hasAudio).toBe(true);
    expect(probe.frames).toBe(30);
    expect(probe.width).toBe(160);
    expect(probe.height).toBe(284);
    expect(probe.codec).toBe("avc");
    expect((await readdir(outDir)).filter((name) => name.includes("partial"))).toEqual([]);
  });

  it("returns the cached file for the same props in any key order", async () => {
    const first = await render({ label: "same" });
    const again = await renderVideo({
      props: JSON.parse('{"label":"same"}') as TinyProps,
      outDir,
      entryPath,
      compositionId: TINY_COMPOSITION_ID,
    });
    expect(again).toEqual({ ...first, cached: true });
  });

  it("writes a different file for different props", async () => {
    const a = await render({ label: "a" });
    const b = await render({ label: "b" });
    expect(a.path).not.toBe(b.path);
    expect(existsSync(a.path) && existsSync(b.path)).toBe(true);
  });

  it("stops on timeout and leaves no partial file", async () => {
    await expect(render({ label: "timeout" }, { timeoutMs: 1 })).rejects.toBeInstanceOf(RenderTimeoutError);
    const names = await readdir(outDir);
    expect(names.filter((name) => name.includes("partial"))).toEqual([]);
  });

  it("stops when the signal aborts", async () => {
    const controller = new AbortController();
    const reason = new Error("cancelled by test");
    const pending = render({ label: "abort" }, { signal: controller.signal });
    setTimeout(() => controller.abort(reason), 200);
    await expect(pending).rejects.toBe(reason);
    expect((await readdir(outDir)).filter((name) => name.includes("partial"))).toEqual([]);
  });
});
