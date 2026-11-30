// 영상 B(P23) 시각 확인: 견본(또는 --props 파일의 StoryVideoProps)으로 장면 밀착 인화 한 장과 첫 프레임을 PNG로 뽑는다.
// 실행: pnpm --filter @paseo/video exec tsx scripts/story-stills.ts [--props path.json] [--name 이름]
// 결과: packages/video/out/story-stills/<이름>/ (git 밖)
import { readFileSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { renderStill, selectComposition } from "@remotion/renderer";
import type { BookStoryProps } from "../src/composition/story/BookStory.tsx";
import { storySampleProps } from "../src/composition/story/sample.ts";
import { bundleOnce, ensureRenderBrowser, VIDEO_PACKAGE_DIR } from "../src/render/index.ts";
import { STORY_COMPOSITION_ID } from "../src/story-props.ts";
import { STORY_CONTACT_SHEET_ID } from "./qa/QaRoot.tsx";

const { values } = parseArgs({
  args: process.argv.slice(2).filter((a) => a !== "--"),
  options: { props: { type: "string" }, name: { type: "string", default: "sample" } },
});
const video: BookStoryProps = values.props
  ? JSON.parse(readFileSync(values.props, "utf8"))
  : storySampleProps;
const dir = join(VIDEO_PACKAGE_DIR, "out/story-stills", values.name ?? "sample");
await mkdir(dir, { recursive: true });
const browserExecutable = await ensureRenderBrowser();
const serveUrl = await bundleOnce(join(VIDEO_PACKAGE_DIR, "scripts/qa/index.ts"));
const sheet = await selectComposition({
  serveUrl,
  id: STORY_CONTACT_SHEET_ID,
  inputProps: { video },
  browserExecutable,
});
await renderStill({
  composition: sheet,
  serveUrl,
  output: join(dir, "contact.png"),
  inputProps: { video },
  scale: 0.6,
  browserExecutable,
});
const story = await selectComposition({
  serveUrl,
  id: STORY_COMPOSITION_ID,
  inputProps: video,
  browserExecutable,
});
await renderStill({
  composition: story,
  serveUrl,
  output: join(dir, "00-first-frame.png"),
  frame: 0,
  inputProps: video,
  scale: 0.4,
  browserExecutable,
});
console.log(`저장: ${dir}`);
