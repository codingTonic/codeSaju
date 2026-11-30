// 풀이 하나의 AI 요청 상한을 DB와 맞춘 CallBudget(T14·C14: 전체 10 = 영상 몫 2 + 책 몫 8).
// 요청 전에 하나씩 차감하고(P06) 그때마다 readings.budget_spent(영상이면 video_budget_spent도)를 올린다.
// 같은 풀이의 작업은 reading-lock으로 한 번에 하나만 돌기 때문에, 시작할 때 읽은 남은 수가 그대로 맞다.
import { addBudgetSpent, type BudgetLayer, type Db, type ReadingRow, remainingBudget } from "@paseo/db";
import { CallBudget } from "@paseo/writer";

export class ReadingBudget extends CallBudget {
  private readonly writes: Promise<void>[] = [];
  private deleted = false;

  /** 이 층(영상·책)이 쓸 수 있는 남은 수로 시작한다. */
  constructor(
    private readonly db: Db,
    private readonly row: Pick<ReadingRow, "id" | "budgetSpent" | "videoBudgetSpent" | "storyBudgetSpent">,
    private readonly layer: BudgetLayer,
  ) {
    super(remainingBudget(row, layer));
  }

  /** 풀이가 지워졌으면 true(그 뒤로는 요청을 보내지 않는다 — 지운 풀이의 예산은 0) */
  get readingDeleted(): boolean {
    return this.deleted;
  }

  override take(): boolean {
    if (this.deleted || !super.take()) return false;
    this.writes.push(
      addBudgetSpent(this.db, this.row.id, 1, this.layer).then((spent) => {
        if (spent === null) this.deleted = true;
      }),
    );
    return true;
  }

  /** 밀린 DB 기록을 기다린다. */
  async flush(): Promise<void> {
    await Promise.all(this.writes);
  }
}
