// 풀이 저장소 스키마(Drizzle). 마이그레이션은 `pnpm db:generate`로 drizzle/ 아래에 SQL로 만든다.
// 개인정보(별명·생년월일·고민)는 readings 한 줄에만 있고 24시간 뒤 줄째 지운다(04 2.3). 토큰은 SHA-256 해시만(04 2.4).
import type { BookChapterView, JobStatus, StoryState, ValidReading, VideoState } from "@paseo/contract";
import { sql } from "drizzle-orm";
import {
  check,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

/** 영상 상태(저장 모양). fileReady는 render_path로 정한다. script는 worker가 심화편에 넘기는 자막 원본. */
export interface StoredVideo {
  status: JobStatus;
  stage: VideoState["stage"];
  props: VideoState["props"];
  /** @paseo/writer VideoScript(제목·장면 자막·맺음). 응답에는 내보내지 않는다 */
  script: unknown;
  /** 화면에 보이는 한국어 문구(실패 때) */
  error: string | null;
  /** 이 상태를 마지막으로 바꾼 시각(ISO). 저장 함수가 붙인다 — 멈춘 작업을 찾는 데 쓴다(응답에 내보내지 않음) */
  updatedAt?: string;
}

/** 책 한 편 상태(저장 모양). chapters는 화면용, result는 이어서 쓰기용 원본(@paseo/writer BookPartResult — 운영자 기록 포함, 응답에 내보내지 않음). */
export interface StoredBookPart {
  status: JobStatus;
  chapters: BookChapterView[];
  error: string | null;
  result: unknown;
  /** StoredVideo.updatedAt과 같다 */
  updatedAt?: string;
}

/** 영상 B가 바탕으로 삼은 책: 편과 내용 해시(같은 책이면 같은 해시 — 같은 판을 다시 만들지 않는다). */
export interface StorySource {
  parts: ("basic" | "deep")[];
  /** 쓴 장의 제목·문단·칸을 정렬된 JSON으로 SHA-256(hex 앞 32자) */
  bookHash: string;
}

/** 영상 B 한 판: 렌더 입력(props) + 계획(장면별 원문 위치·검증 기록 — 운영자 기록, 응답에 내보내지 않음) + 바탕 책. */
export interface StoredStoryVersion {
  props: NonNullable<StoryState["props"]>;
  /** @paseo/writer StoryPlan */
  plan: unknown;
  source: StorySource;
}

/**
 * 영상 B 상태(저장 모양, P23). current = 화면에 보이는 판(storyRenderPath의 MP4와 같은 판), next = 새 책으로 만드는 중인 판.
 * next가 렌더까지 끝나면 current로 올리고 예전 MP4를 지운다. fileReady는 story_render_path로 정한다.
 */
export interface StoredStory {
  status: JobStatus;
  stage: StoryState["stage"];
  current: StoredStoryVersion | null;
  next: StoredStoryVersion | null;
  /** 화면에 보이는 한국어 문구(실패 때) */
  error: string | null;
  /** 실패한 계획의 검증 기록(운영자용, 응답에 내보내지 않음) */
  lastFailure?: unknown;
  updatedAt?: string;
}

export const IDLE_STORY: StoredStory = {
  status: "idle",
  stage: null,
  current: null,
  next: null,
  error: null,
};

export const IDLE_VIDEO: StoredVideo = {
  status: "idle",
  stage: null,
  props: null,
  script: null,
  error: null,
};
export const IDLE_BOOK_PART: StoredBookPart = { status: "idle", chapters: [], error: null, result: null };

export const readings = pgTable(
  "readings",
  {
    /** 16바이트 난수의 URL-safe base64(22자). 개인정보 아님 */
    id: text("id").primaryKey(),
    /** 조회 토큰의 SHA-256(hex 64자). 토큰 원문은 저장하지 않는다 */
    tokenHash: text("token_hash").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    /** 별명(1~20자) — 책 본문에서만 부른다 */
    name: text("name").notNull(),
    birth: jsonb("birth").$type<ValidReading["birth"]>().notNull(),
    /** 고민 종류 + 글(없으면 null). 글은 책 호출에만 보낸다 */
    concern: jsonb("concern").$type<ValidReading["concern"]>(),
    /** 계산 기준일(한국 날짜). 만든 날로 고정해 영상·책이 같은 계산을 쓴다 */
    referenceDate: date("reference_date", { mode: "string" }).notNull(),
    video: jsonb("video").$type<StoredVideo>().notNull().default(IDLE_VIDEO),
    bookBasic: jsonb("book_basic").$type<StoredBookPart>().notNull().default(IDLE_BOOK_PART),
    bookDeep: jsonb("book_deep").$type<StoredBookPart>().notNull().default(IDLE_BOOK_PART),
    /** 영상·책을 합한 AI 요청 수(T14 상한 10) */
    budgetSpent: integer("budget_spent").notNull().default(0),
    /** 그 가운데 영상 자막에 쓴 수(영상 몫 2, 책 몫 8 — readings.ts BUDGET 상수) */
    videoBudgetSpent: integer("video_budget_spent").notNull().default(0),
    /** 완성 MP4 절대 경로(RENDER_DIR/<id>/<hash>.mp4). 없으면 null */
    renderPath: text("render_path"),
    /** 영상 B(P23) 상태 */
    story: jsonb("story").$type<StoredStory>().notNull().default(IDLE_STORY),
    /** 영상 B 완성 MP4(같은 풀이 폴더, 파일 이름은 입력 해시) */
    storyRenderPath: text("story_render_path"),
    /** 영상 B 장면·자막 고르기에 쓴 AI 요청 수(영상 B 몫 4) */
    storyBudgetSpent: integer("story_budget_spent").notNull().default(0),
  },
  (table) => [
    index("readings_expires_at_idx").on(table.expiresAt),
    check("readings_budget_spent_check", sql`${table.budgetSpent} >= 0`),
    check("readings_video_budget_spent_check", sql`${table.videoBudgetSpent} >= 0`),
    check("readings_story_budget_spent_check", sql`${table.storyBudgetSpent} >= 0`),
  ],
);

export type ReadingRow = typeof readings.$inferSelect;

/** 하루 요청 상한 카운터(04 3장). scope=ip면 key는 주소의 HMAC(원문 주소는 저장하지 않음), global이면 "all". */
export const rateCounters = pgTable(
  "rate_counters",
  {
    scope: text("scope").$type<"ip" | "global">().notNull(),
    key: text("key").notNull(),
    /** 한국 날짜 */
    day: date("day", { mode: "string" }).notNull(),
    count: integer("count").notNull().default(0),
  },
  (table) => [
    primaryKey({ columns: [table.scope, table.key, table.day] }),
    check("rate_counters_scope_check", sql`${table.scope} in ('ip', 'global')`),
  ],
);
