// 렌더용 Chrome Headless Shell을 packages/video/node_modules/.remotion에 내려받는다(이미 있으면 경로만 출력).
import { ensureRenderBrowser } from "../src/render/browser.ts";

console.log(await ensureRenderBrowser());
