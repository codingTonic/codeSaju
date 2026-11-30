// 영상 B(P23) 실제 MP4 확인: writer story-sample.ts --out 결과(계획)와 그 책 견본(생년월일·기준일)으로 MP4를 렌더하고 정보를 출력한다.
// 실행: pnpm --filter @paseo/video exec tsx scripts/story-render.ts <책 견본.json> <계획 결과.json> [--name 이름]
// 결과: packages/video/out/story-render/<이름>/<해시>.mp4 + props.json (git 밖). 견본 생년월일은 실제 사람이 아니다.
import { readFileSync, writeFileSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { computeReading } from "@paseo/content";
import { probeVideo, renderVideo, VIDEO_PACKAGE_DIR } from "../src/render/index.ts";
import { buildStoryProps } from "../src/story-build.ts";
import { STORY_COMPOSITION_ID } from "../src/story-props.ts";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  args: process.argv.slice(2).filter((a) => a !== "--"),
  options: { name: { type: "string", default: "sample" } },
});
const [bookFile, planFile] = positionals;
if (!bookFile || !planFile) throw new Error("책 견본 JSON과 계획 결과 JSON 경로를 주세요");
const sample = JSON.parse(readFileSync(bookFile, "utf8"));
const result = JSON.parse(readFileSync(planFile, "utf8"));
if (!result.plan) throw new Error(`계획이 없어요(${result.status})`);
const reading = computeReading(sample.birth, sample.referenceDate, "sample");
const props = buildStoryProps(reading, result.plan);
const outDir = join(VIDEO_PACKAGE_DIR, "out/story-render", values.name ?? "sample");
await mkdir(outDir, { recursive: true });
writeFileSync(join(outDir, "props.json"), `${JSON.stringify(props, null, 2)}\n`);
const started = Date.now();
const rendered = await renderVideo({ props, outDir, compositionId: STORY_COMPOSITION_ID });
const probe = await probeVideo(rendered.path);
console.log(
  JSON.stringify(
    {
      path: rendered.path,
      cached: rendered.cached,
      renderSeconds: Math.round((Date.now() - started) / 100) / 10,
      bytes: rendered.bytes,
      ...probe,
      scenes: props.scenes.length,
      character: props.character.name,
    },
    null,
    2,
  ),
);
