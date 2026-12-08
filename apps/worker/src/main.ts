import { createDatabase, requireEnv } from "@paseo/db";
import { migrate } from "@paseo/db/migrate";
import { enqueueReadingStory, ensureReadingQueues, purgeReadingJobs } from "@paseo/db/queue";
import { providerFactoryFromEnv } from "./ai/provider.ts";
import { createBoss } from "./boss.ts";
import { registerReadingBook } from "./jobs/reading-book.ts";
import { autoStartStory, registerReadingStory } from "./jobs/reading-story.ts";
import { registerReadingVideo } from "./jobs/reading-video.ts";
import { recoverInterruptedJobs } from "./jobs/recovery.ts";
import { startRetentionSweeper } from "./jobs/render-sweep.ts";
import { DEFAULT_RENDER_DIR, enqueueVideoRender, registerVideoRender } from "./jobs/video-render.ts";

const databaseUrl = requireEnv("DATABASE_URL");
const renderDir = process.env.RENDER_DIR || DEFAULT_RENDER_DIR;
/** 동시에 쓰는 글쓰기 작업 수(영상 자막·책 각각). AI 호출은 오래 기다리는 일이라 몇 개 겹쳐도 된다. */
const writerConcurrency = Number(process.env.WORKER_WRITER_CONCURRENCY) || 2;

// 1) 스키마를 맞춘 뒤 2) 대기열을 띄운다.
await migrate(databaseUrl);
const database = createDatabase(databaseUrl, { max: writerConcurrency * 2 + 4 });
const boss = createBoss(databaseUrl);
await boss.start();
await ensureReadingQueues(boss);
// 앞선 프로세스가 갑자기 끝나 '진행 중'으로 남은 작업을 정리한다(재시작 복구, P23)
await recoverInterruptedJobs(boss);

const providerFor = providerFactoryFromEnv();
if (process.env.WRITER_PROVIDER?.trim() === "fake") {
  console.log("[worker] WRITER_PROVIDER=fake: 연습용 대본으로 글을 씁니다(AI 호출 없음)");
} else if (!process.env.GEMINI_API_KEY?.trim()) {
  console.log("[worker] GEMINI_API_KEY가 없어 영상·책 작업은 '준비 안 됨'으로 실패합니다");
}

const sweeper = startRetentionSweeper({
  dir: renderDir,
  database,
  purgeJobs: (readingId) => purgeReadingJobs(boss, readingId),
});
const startStory = (readingId: string) =>
  autoStartStory({ database }, readingId, (id) => enqueueReadingStory(boss, id));

await registerVideoRender(boss, {
  renderDir,
  database,
  onStoryNeedsUpgrade: startStory,
});
await registerReadingVideo(
  boss,
  {
    database,
    providerFor,
    enqueueRender: (readingId) => enqueueVideoRender(boss, readingId),
  },
  { concurrency: writerConcurrency },
);
await registerReadingBook(
  boss,
  {
    database,
    providerFor,
    // 책 한 편이 끝나면 영상 B(내 인생 이야기)를 자동으로 시작한다(P23)
    onBookDone: startStory,
  },
  { concurrency: writerConcurrency },
);
await registerReadingStory(
  boss,
  { database, providerFor, enqueueRender: (readingId) => enqueueVideoRender(boss, readingId, "story") },
  { concurrency: writerConcurrency },
);
console.log("[worker] ready");

let stopping = false;
async function shutdown(signal: string) {
  if (stopping) return;
  stopping = true;
  console.log(`[worker] ${signal} received, stopping`);
  sweeper.stop();
  // graceful: 진행 중인 작업이 끝나기를 기다리고, 제한 시간을 넘기면 job.signal로 렌더를 멈춘다.
  await boss.stop({ graceful: true });
  await database.close();
  process.exit(0);
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
