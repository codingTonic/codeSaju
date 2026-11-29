// 시각 확인: 견본 입력마다 0프레임(썸네일)과 장면 가운데 프레임을 PNG로 뽑고, 장면을 한 장에 모은 밀착 인화와 캐릭터 모음도 뽑는다.
// 실행: pnpm --filter @paseo/video stills [-- --scale 0.5 --sample lantern-love --no-scenes]
// 결과: packages/video/out/stills/ (루트 .gitignore의 out/로 커밋되지 않음)
import { mkdir, rm } from "node:fs/promises";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { renderStill, selectComposition } from "@remotion/renderer";
import type { ShortVideoProps } from "../src/composition/ShortVideo.tsx";
import { allSampleProps } from "../src/composition/sample-props.ts";
import { middleFrame, sceneTimeline } from "../src/composition/timeline.ts";
import { COMPOSITION_ID } from "../src/props.ts";
import { bundleOnce, ensureRenderBrowser, VIDEO_PACKAGE_DIR } from "../src/render/index.ts";
import { CHARACTER_SHEET_ID, CONTACT_SHEET_ID } from "./qa/QaRoot.tsx";

const { values } = parseArgs({
  // pnpm이 넘기는 구분자 "--"는 건너뛴다.
  args: process.argv.slice(2).filter((arg) => arg !== "--"),
  options: {
    scale: { type: "string", default: "0.5" },
    sample: { type: "string" },
    "no-scenes": { type: "boolean", default: false },
  },
});
const scale = Number(values.scale);
if (!(scale > 0 && scale <= 1)) throw new Error(`--scale은 0보다 크고 1 이하여야 해요: ${values.scale}`);

const outRoot = join(VIDEO_PACKAGE_DIR, "out/stills");
const browserExecutable = await ensureRenderBrowser();
console.log("번들 만드는 중…");
const serveUrl = await bundleOnce(join(VIDEO_PACKAGE_DIR, "scripts/qa/index.ts"));

const samples = Object.entries(allSampleProps()).filter(([key]) => !values.sample || key === values.sample);
if (samples.length === 0) throw new Error(`견본이 없어요: ${values.sample}`);

for (const [key, video] of samples) {
  const props: ShortVideoProps = video;
  const dir = join(outRoot, key);
  await rm(dir, { recursive: true, force: true });
  await mkdir(dir, { recursive: true });
  if (!values["no-scenes"]) {
    const composition = await selectComposition({
      serveUrl,
      id: COMPOSITION_ID,
      inputProps: props,
      browserExecutable,
    });
    // MP4의 0프레임(공유 썸네일로 쓰인다 — 6단계 리뷰 V1): 첫 장면 제목·캐릭터가 이미 보여야 한다.
    await renderStill({
      composition,
      serveUrl,
      output: join(dir, "00-first-frame.png"),
      frame: 0,
      inputProps: props,
      scale,
      browserExecutable,
    });
    for (const window of sceneTimeline(props)) {
      const output = join(dir, `${String(window.index + 1).padStart(2, "0")}-${window.scene.id}.png`);
      await renderStill({
        composition,
        serveUrl,
        output,
        frame: middleFrame(window),
        inputProps: props,
        scale,
        browserExecutable,
      });
    }
  }
  const sheetProps = { video: props };
  const sheet = await selectComposition({
    serveUrl,
    id: CONTACT_SHEET_ID,
    inputProps: sheetProps,
    browserExecutable,
  });
  await renderStill({
    composition: sheet,
    serveUrl,
    output: join(dir, "contact.png"),
    inputProps: sheetProps,
    browserExecutable,
  });
  console.log(
    `✓ ${key}: ${props.scenes.length}장면 (${props.character.name}, ${props.season}, 고민 ${props.concernKind ?? "없음"}, 문 ${props.doors.length}, 도움 카드 ${props.helpCard ? "있음" : "없음"})`,
  );
}

const characters = await selectComposition({
  serveUrl,
  id: CHARACTER_SHEET_ID,
  inputProps: {},
  browserExecutable,
});
await renderStill({
  composition: characters,
  serveUrl,
  output: join(outRoot, "characters.png"),
  browserExecutable,
});
console.log(`완료: ${outRoot}`);
