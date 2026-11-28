// 고민 입력의 세 상태와 길이 검사. docs/content/design.md 1장(입력), 결정 P4.
export type ConcernKind = "love" | "work" | "money" | "people" | "other";

export const CONCERN_KINDS: readonly ConcernKind[] = ["love", "work", "money", "people", "other"];

export const CONCERN_LABELS: Record<ConcernKind, string> = {
  love: "연애",
  work: "일",
  money: "돈",
  people: "사람",
  other: "그 밖",
};

/**
 * - null: 고민 없음 (종류·글 모두 없음)
 * - { kind, hasText: false }: 종류만 고름 → 카드 3 방향·영상 고민 장면·책 4장은 만들고, 책 1장은 뺀다
 * - { kind, hasText: true }: 종류 + 글 10~600자 → 책 1장(고민 답)까지
 * 글만 있고 종류가 없는 상태는 없다(글 칸은 종류를 골라야 열린다).
 */
export type Concern = { kind: ConcernKind; hasText: boolean } | null;

export const CONCERN_TEXT_MIN = 10;
export const CONCERN_TEXT_MAX = 600;

/** 앞뒤 공백을 자른 뒤 코드포인트로 센다(04 문서 1.1). 빈 글은 '종류만'으로 받는다. */
export function checkConcernText(text: string): "empty" | "ok" | "too-short" | "too-long" {
  const length = [...text.trim()].length;
  if (length === 0) return "empty";
  if (length < CONCERN_TEXT_MIN) return "too-short";
  return length > CONCERN_TEXT_MAX ? "too-long" : "ok";
}

export const CONCERN_TEXT_ERRORS = {
  "too-short": "고민을 10자 이상 적어 주세요. 비워 두면 고민 종류만으로 풀이해요.",
  "too-long": "고민은 600자 이내로 적어 주세요.",
} as const;

/** 책·영상에 서버가 고정으로 붙이는 안전 문장(W17-5). AI가 빠뜨려도 남도록 AI 글 밖에 그린다. */
export const SAFETY_NOTES = {
  money: "돈에 관한 결정은 이 풀이가 대신하지 않아요. 큰 금액이 걸린 일은 금융 전문가와 함께 살펴보세요.",
  health: "몸과 마음의 증상은 이 풀이로 판단하지 않아요. 걱정되는 증상이 있다면 의료 전문가와 상의해 주세요.",
  law: "법에 관한 판단은 이 풀이가 대신하지 않아요. 필요하면 법률 전문가의 도움을 받아 보세요.",
  harm: "누군가 나를 통제하거나 모욕하거나 해친다면, 그건 흔한 다툼과 달라요. 혼자 견디지 말고 믿을 만한 사람이나 상담 기관에 알려 주세요.",
} as const;

export type SafetyNote = keyof typeof SAFETY_NOTES;

const HEALTH_WORDS = /병원|아프|아파|통증|우울|불면|진단|수술|증상|약을/;
const LAW_WORDS = /소송|고소|계약서|법원|변호사|합의금|경찰/;
const HARM_WORDS = /때리|때려|폭력|협박|스토킹|감시|욕설|모욕|위협/;

/**
 * 책 1·4장 아래에 붙일 고정 안전 문장. 돈 고민은 항상, 건강·법률은 고민 글에 낱말이 보일 때,
 * 통제·폭력은 연애·사람 고민 글에 낱말이 보일 때(W17-12: 일반 갈등과 구분).
 */
export function safetyNotesFor(kind: ConcernKind, text = ""): SafetyNote[] {
  const notes: SafetyNote[] = [];
  if (kind === "money") notes.push("money");
  if (HEALTH_WORDS.test(text)) notes.push("health");
  if (LAW_WORDS.test(text)) notes.push("law");
  if ((kind === "love" || kind === "people") && HARM_WORDS.test(text)) notes.push("harm");
  return notes;
}
