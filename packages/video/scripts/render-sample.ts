// 견본 영상 한 편을 MP4로 렌더해 시간을 잰다. 실행: pnpm --filter @paseo/video render:sample [-- --sample <key>]
import { resolve } from "node:path";
import { allSampleProps } from "../src/composition/sample-props.ts";
import { renderVideo } from "../src/render/index.ts";

const args = process.argv.slice(2);
const key = args[args.indexOf("--sample") + 1] ?? "";
const samples = allSampleProps();
const name = key && key in samples ? key : (Object.keys(samples)[0] as string);
const props = samples[name];
if (!props) throw new Error(`견본이 없어요: ${name}`);

const outDir = resolve(import.meta.dirname, "../out/renders");
const started = performance.now();
let lastReported = -1;
const result = await renderVideo({
  props,
  outDir,
  onProgress: ({ progress }) => {
    const percent = Math.floor(progress * 10) * 10;
    if (percent !== lastReported) {
      lastReported = percent;
      console.log(`  ${percent}%`);
    }
  },
});
const seconds = ((performance.now() - started) / 1000).toFixed(1);
console.log(
  `${name}: ${result.cached ? "캐시" : "렌더"} ${seconds}초 · 영상 ${result.durationSeconds.toFixed(1)}초 · ${(result.bytes / 1e6).toFixed(1)}MB`,
);
console.log(result.path);
