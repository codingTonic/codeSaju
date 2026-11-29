import { requireEnv } from "@paseo/db";
import { createBoss } from "./boss.ts";
import { startRenderSweeper } from "./jobs/render-sweep.ts";
import { DEFAULT_RENDER_DIR, registerVideoRender } from "./jobs/video-render.ts";

const renderDir = process.env.RENDER_DIR || DEFAULT_RENDER_DIR;

const boss = createBoss(requireEnv("DATABASE_URL"));
await boss.start();
const sweeper = startRenderSweeper({ dir: renderDir });
await registerVideoRender(boss, { renderDir });
console.log("[worker] ready");

let stopping = false;
async function shutdown(signal: string) {
  if (stopping) return;
  stopping = true;
  console.log(`[worker] ${signal} received, stopping`);
  sweeper.stop();
  // graceful: 진행 중인 렌더가 끝나기를 기다리고, 제한 시간을 넘기면 job.signal로 렌더를 멈춘다.
  await boss.stop({ graceful: true });
  process.exit(0);
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
