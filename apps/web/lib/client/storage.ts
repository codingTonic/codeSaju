// 브라우저 보관: 이 탭의 sessionStorage에만 둔다(04 문서 2.3·C3, 결정 T18). 입력·권한 값은 URL에 넣지 않는다.
// 탭을 닫으면 사라진다. localStorage에는 테마 말고 아무것도 두지 않는다.
import type { CreateReadingResponse, ReadingRequestBody } from "@paseo/contract";

export const INPUT_KEY = "paseo.input";
export const SESSION_KEY = "paseo.reading";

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

/** 만료 시각이 지난 값은 지우고 null(서버도 24시간 뒤 지운다). */
export function loadSession(storage = defaultStorage(), now = Date.now()): ReadingSession | null {
  const value = readJson(storage, SESSION_KEY);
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
  if (value !== null) storage?.removeItem(SESSION_KEY);
  return null;
}

export function clearSession(storage = defaultStorage()): void {
  storage?.removeItem(SESSION_KEY);
}

/** '내 정보 지우기': 이 탭에 남은 입력과 권한 값을 모두 지운다. */
export function clearAll(storage = defaultStorage()): void {
  storage?.removeItem(INPUT_KEY);
  storage?.removeItem(SESSION_KEY);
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
