// Remotion 번들(웹팩 결과 폴더). 프로세스마다 한 번만 만들고, 소스가 같으면 디스크에 남은 번들을 다시 쓴다.
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { mkdir, rename, rm } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { bundle } from "@remotion/bundler";
import { hashSources, sha256Hex } from "./hash.ts";

/** packages/video */
export const VIDEO_PACKAGE_DIR = resolve(import.meta.dirname, "../..");
/** 실제 숏폼 컴포지션 진입점(registerRoot) */
export const DEFAULT_ENTRY = join(VIDEO_PACKAGE_DIR, "src/remotion/index.ts");
/** staticFile()이 읽는 정적 파일(배경음악 등). 번들 폴더의 public/으로 복사된다. */
export const VIDEO_PUBLIC_DIR = join(VIDEO_PACKAGE_DIR, "public");
/** 디스크 번들 보관 위치(node_modules 아래라 git에 들어가지 않는다). */
export const DEFAULT_BUNDLE_CACHE_DIR = join(VIDEO_PACKAGE_DIR, "node_modules/.cache/paseo-video-bundle");

export interface BundleOnceOptions {
  /** 디스크 재사용 폴더. null이면 디스크 재사용 없이 임시 폴더에 번들한다. */
  cacheDir?: string | null;
  onProgress?: (percent: number) => void;
}

const bundles = new Map<string, Promise<string>>();

/**
 * 번들에 들어가는 소스의 내용 해시: 이 패키지의 src·public·package.json, 진입점 폴더(테스트 픽스처 등),
 * 런타임 의존인 워크스페이스 패키지(@paseo/*)의 src. public(음악)이 바뀌어도 디스크 번들을 다시 만든다.
 */
export async function bundleSourceHash(entryPath: string = DEFAULT_ENTRY): Promise<string> {
  const manifestPath = join(VIDEO_PACKAGE_DIR, "package.json");
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as {
    dependencies?: Record<string, string>;
  };
  const workspaceSrc = Object.keys(manifest.dependencies ?? {})
    .filter((name) => name.startsWith("@paseo/"))
    .map((name) => join(realpathSync(join(VIDEO_PACKAGE_DIR, "node_modules", name)), "src"));
  const paths = [
    join(VIDEO_PACKAGE_DIR, "src"),
    VIDEO_PUBLIC_DIR,
    manifestPath,
    dirname(resolve(entryPath)),
    ...workspaceSrc,
  ];
  const sources = await hashSources(paths, VIDEO_PACKAGE_DIR);
  return sha256Hex(`${resolve(entryPath)}\n${sources}`).slice(0, 24);
}

async function buildBundle(entryPath: string, options: BundleOnceOptions): Promise<string> {
  const cacheDir = options.cacheDir === undefined ? DEFAULT_BUNDLE_CACHE_DIR : options.cacheDir;
  const common = {
    entryPoint: entryPath,
    rootDir: VIDEO_PACKAGE_DIR,
    publicDir: VIDEO_PUBLIC_DIR,
    ...(options.onProgress ? { onProgress: options.onProgress } : {}),
  };
  if (cacheDir === null) return bundle(common);

  const target = join(cacheDir, await bundleSourceHash(entryPath));
  if (existsSync(join(target, "index.html"))) return target;

  await mkdir(cacheDir, { recursive: true });
  const staging = `${target}.tmp-${process.pid}-${randomBytes(4).toString("hex")}`;
  try {
    await bundle({ ...common, outDir: staging });
    await rename(staging, target);
  } catch (error) {
    await rm(staging, { recursive: true, force: true });
    // 다른 프로세스가 같은 번들을 먼저 옮겨 놓았으면 그것을 쓴다.
    if (existsSync(join(target, "index.html"))) return target;
    throw error;
  }
  return target;
}

/**
 * 진입점마다 번들을 한 번만 만든다(같은 프로세스에서 다시 부르면 같은 Promise). 실패하면 기억을 지워
 * 다음 호출이 다시 시도하게 한다. 돌려주는 값은 renderMedia·selectComposition의 serveUrl.
 */
export function bundleOnce(
  entryPath: string = DEFAULT_ENTRY,
  options: BundleOnceOptions = {},
): Promise<string> {
  const key = resolve(entryPath);
  const existing = bundles.get(key);
  if (existing) return existing;
  const pending = buildBundle(key, options);
  bundles.set(key, pending);
  pending.catch(() => {
    if (bundles.get(key) === pending) bundles.delete(key);
  });
  return pending;
}
