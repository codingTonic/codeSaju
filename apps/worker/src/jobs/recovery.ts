// 재시작 복구(P23): 앞선 worker 프로세스가 갑자기 끝나면(강제 종료·터미널 세션 종료) 그 프로세스가 잡고 있던 작업이
// pg-boss에 '진행 중(active)'으로 남는다. 그대로 두면 만료 시간(글쓰기 30분·렌더 15분)이 지나야 다시 돈다.
// 이 worker가 이 DB의 유일한 작업자라는 전제(개발·단일 서버 배포)에서, 시작할 때 남은 active 작업을 실패로 돌려
// 재시도(retryLimit 1)가 바로 돌게 한다. 글쓰기는 저장해 둔 장부터 이어 쓰고, 렌더는 같은 입력이면 같은 파일이라 중복이 없다.
// 작업자를 여러 대 띄울 때는 WORKER_RECOVER_ON_START=0으로 끈다(다른 작업자의 진행 중 작업을 끊지 않게).
import { READING_QUEUES } from "@paseo/db/queue";
import type { PgBoss } from "pg-boss";

export async function recoverInterruptedJobs(
  boss: PgBoss,
  options: { enabled?: boolean } = {},
): Promise<number> {
  const enabled = options.enabled ?? process.env.WORKER_RECOVER_ON_START?.trim() !== "0";
  if (!enabled) return 0;
  let recovered = 0;
  for (const name of READING_QUEUES) {
    if (!(await boss.getQueue(name))) continue;
    const jobs = await boss.findJobs(name, { limit: 1000 });
    const active = jobs.filter((job) => job.state === "active").map((job) => job.id);
    if (active.length === 0) continue;
    await boss.fail(name, active, { reason: "worker restarted" });
    recovered += active.length;
    console.log(`[worker] recovered ${active.length} interrupted ${name} job(s)`);
  }
  return recovered;
}
