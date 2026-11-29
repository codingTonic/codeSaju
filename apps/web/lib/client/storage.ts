// 브라우저 보관(04 문서 2.3·C3, 결정 T18·P18). 입력·권한 값은 URL에 넣지 않는다.
// - 입력(생년월일 등)과 권한 값: 이 탭의 sessionStorage. 탭을 닫으면 사라진다.
// - 다시 보기(P18): 서버에 풀이를 만든 뒤 { id, token, expiresAt }만 localStorage에 서버 보관 기한(24시간)까지 둔다.
//   생년월일·고민은 기기에 두지 않는다 — 다시 볼 때 토큰으로 서버에서 받아 카드를 다시 계산한다.
//   만료·404·'내 정보 지우기'에서 지운다. 그 밖에 localStorage에는 테마만 둔다.
import type { CreateReadingResponse, ReadingRequestBody } from "@paseo/contract";

export const INPUT_KEY = "paseo.input";
export const SESSION_KEY = "paseo.reading";
export const REVISIT_KEY = "paseo.revisit";

/** 서버에 만든 풀이를 다시 찾는 값(같은 풀이 안에서는 POST /api/readings를 한 번만). */
export type ReadingSession = CreateReadingResponse;

type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function defaultStorage(): StorageLike | null {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage;
  } catch {
    // 사생활 보호 모드 등에서 저장소 접근이 막힌 경우
    return null;
  }
}

/** 이 기기에 남는 저장소(다시 보기 정보만). */
function deviceStorage(): StorageLike | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

function readJson(storage: StorageLike | null, key: string): unknown {
  if (!storage) return null;
  const raw = storage.getItem(key);
  if (raw === null) return null;
  try {
    return JSON.parse(raw);
  } catch {
    storage.removeItem(key);
    return null;
  }
}

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

function isRequestBody(v: unknown): v is ReadingRequestBody {
  return (
    isObject(v) &&
    typeof v.name === "string" &&
    typeof v.birthDate === "string" &&
    (v.birthTime === null || typeof v.birthTime === "string") &&
    typeof v.birthTimeUnknown === "boolean" &&
    (v.gender === "male" || v.gender === "female") &&
    (v.calendar === "solar" || v.calendar === "lunar") &&
    typeof v.isLeapMonth === "boolean" &&
    (v.concernKind === null || typeof v.concernKind === "string") &&
    (v.concernText === null || typeof v.concernText === "string")
  );
}

/** 입력을 저장한다. 동의·성인 확인 값은 저장하지 않는다(요청할 때마다 시트에서 새로 받는다). */
export function saveInput(body: ReadingRequestBody, storage = defaultStorage()): void {
  storage?.setItem(INPUT_KEY, JSON.stringify({ ...body, consent: false, adult: false }));
}

export function loadInput(storage = defaultStorage()): ReadingRequestBody | null {
  const value = readJson(storage, INPUT_KEY);
  if (isRequestBody(value)) return value;
  if (value !== null) storage?.removeItem(INPUT_KEY);
  return null;
}

export function saveSession(session: ReadingSession, storage = defaultStorage()): void {
  storage?.setItem(SESSION_KEY, JSON.stringify(session));
}

/** 모양이 맞고 만료 전인 값만(다른 칸은 버린다 — 저장소에 무엇이 들어 있든 id·토큰·만료 시각만 꺼낸다). */
function liveSession(storage: StorageLike | null, key: string, now: number): ReadingSession | null {
  const value = readJson(storage, key);
  if (
    isObject(value) &&
    typeof value.id === "string" &&
    typeof value.token === "string" &&
    typeof value.expiresAt === "string"
  ) {
    const expires = Date.parse(value.expiresAt);
    if (Number.isFinite(expires) && expires > now) {
      return { id: value.id, token: value.token, expiresAt: value.expiresAt };
    }
  }
  if (value !== null) storage?.removeItem(key);
  return null;
}

/** 만료 시각이 지난 값은 지우고 null(서버도 24시간 뒤 지운다). */
export function loadSession(storage = defaultStorage(), now = Date.now()): ReadingSession | null {
  return liveSession(storage, SESSION_KEY, now);
}

export function clearSession(storage = defaultStorage()): void {
  storage?.removeItem(SESSION_KEY);
}

/** 다시 보기 정보(id·토큰·만료 시각만)를 이 기기에 둔다. 생년월일·고민은 넣지 않는다(P18). */
export function saveRevisit(session: ReadingSession, storage = deviceStorage()): void {
  const { id, token, expiresAt } = session;
  storage?.setItem(REVISIT_KEY, JSON.stringify({ id, token, expiresAt }));
}

/** 만료 전의 다시 보기 정보. 지났거나 모양이 다르면 지우고 null. */
export function loadRevisit(storage = deviceStorage(), now = Date.now()): ReadingSession | null {
  return liveSession(storage, REVISIT_KEY, now);
}

export function clearRevisit(storage = deviceStorage()): void {
  storage?.removeItem(REVISIT_KEY);
}

/** 서버에 만든 풀이를 이 탭과 이 기기(다시 보기)에 함께 적어 둔다. */
export function rememberReading(
  session: ReadingSession,
  tab = defaultStorage(),
  device = deviceStorage(),
): void {
  saveSession(session, tab);
  saveRevisit(session, device);
}

/**
 * '최근 풀이 다시 보기': 이 탭이 다른 풀이(또는 아직 서버에 보내지 않은 입력)를 들고 있으면 그것 대신 지난 풀이를 연다.
 * 입력은 지우고 권한 값만 둔다 — 결과 화면이 서버에서 입력을 받아 카드를 다시 계산한다.
 */
export function openRevisit(entry: ReadingSession, tab = defaultStorage()): void {
  if (loadSession(tab)?.id === entry.id) return;
  tab?.removeItem(INPUT_KEY);
  saveSession(entry, tab);
}

/** 서버 풀이를 잊는다(지워졌거나 만료 — 404, 입력을 바꿔 새로 시작). 다시 보기 정보도 같은 풀이일 때 지운다. */
export function forgetReading(id: string | null, tab = defaultStorage(), device = deviceStorage()): void {
  clearSession(tab);
  const revisit = loadRevisit(device);
  if (revisit && (id === null || revisit.id === id)) clearRevisit(device);
}

/** '내 정보 지우기': 이 탭에 남은 입력·권한 값과 이 기기의 다시 보기 정보를 모두 지운다. */
export function clearAll(storage = defaultStorage(), device = deviceStorage()): void {
  storage?.removeItem(INPUT_KEY);
  storage?.removeItem(SESSION_KEY);
  device?.removeItem(REVISIT_KEY);
}

/** 같은 입력인지(입력을 바꾸면 서버에 만든 이전 풀이는 더 쓰지 않는다). */
export function sameInput(a: ReadingRequestBody, b: ReadingRequestBody): boolean {
  const keys: (keyof ReadingRequestBody)[] = [
    "name",
    "birthDate",
    "birthTime",
    "birthTimeUnknown",
    "gender",
    "calendar",
    "isLeapMonth",
    "concernKind",
    "concernText",
  ];
  return keys.every((key) => a[key] === b[key]);
}
