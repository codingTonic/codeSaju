import { requireEnv } from "@paseo/db";
import { createBoss } from "./boss.ts";

const boss = createBoss(requireEnv("DATABASE_URL"));
await boss.start();
console.log("[worker] ready");

let stopping = false;
async function shutdown(signal: string) {
  if (stopping) return;
  stopping = true;
  console.log(`[worker] ${signal} received, stopping`);
  await boss.stop({ graceful: true });
  process.exit(0);
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
