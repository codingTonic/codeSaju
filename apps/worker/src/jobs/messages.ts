// 화면에 보이는 실패 문구(고정 문구 — 공급자 오류 원문·실패 이유는 내보내지 않는다, 04 2.5).
export const JOB_MESSAGES = {
  unavailable: "풀이를 쓸 준비가 아직 안 됐어요. 운영자에게 알려주세요.",
  provider: "지금은 글을 쓰는 AI가 응답하지 않아요. 잠시 뒤 다시 시도해 주세요.",
  budget: "이 풀이에 쓸 수 있는 AI 요청을 모두 써서 더 쓰지 못했어요.",
  videoCheck: "자막이 글쓰기 기준을 통과하지 못했어요. 다시 시도해 주세요.",
  videoNoCast: "이 생년월일로는 영상을 만들 수 없어요. 카드와 책은 그대로 볼 수 있어요.",
  render: "영상을 그리지 못했어요. 다시 시도해 주세요.",
  bookCheck: "일부 장이 글쓰기 기준을 통과하지 못했어요. 이어서 쓰기로 남은 장을 다시 써 보세요.",
  deepNeedsBasic: "기본편을 끝까지 쓴 뒤에 심화편을 쓸 수 있어요.",
  internal: "풀이를 만드는 중에 문제가 생겼어요. 다시 시도해 주세요.",
  stalled: "만드는 중에 작업이 멈췄어요. 다시 시도하면 다 쓴 부분은 두고 이어서 만들어요.",
  /** 영상 B(P23) */
  storyNeedsBook: "책 기본편이 완성되면 '내 인생 이야기' 영상을 만들 수 있어요.",
  storyCheck: "책에서 영상으로 옮길 장면이 기준을 통과하지 못했어요. 다시 시도해 주세요.",
  storyTooFew: "책에서 영상으로 옮길 만한 장면이 충분하지 않았어요. 책과 영상 A는 그대로 볼 수 있어요.",
} as const;

/** 로그용 오류 요약: 이름과 위치만(메시지에는 입력이 섞일 수 있어 남기지 않는다, 04 2.5). */
export function errorSummary(error: unknown): string {
  if (!(error instanceof Error)) return typeof error;
  const where = (error.stack ?? "")
    .split("\n")
    .slice(1, 3)
    .map((line) => line.trim())
    .join(" | ");
  return `${error.name}${where ? ` ${where}` : ""}`;
}
