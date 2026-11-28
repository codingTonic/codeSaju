// 느슨한 JSON 읽기. 배역 규칙의 원본(Rust serde_json)은 없는 키·다른 형식을 Null로 보고 넘어간다.

/** 객체의 키 읽기. 객체가 아니거나 키가 없으면 undefined. */
export function get(value: unknown, key: string): unknown {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return undefined;
  return (value as Record<string, unknown>)[key];
}

export function asString(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

/** 정수만(실수·불리언·문자열은 아님). */
export function asInteger(value: unknown): number | null {
  return typeof value === "number" && Number.isSafeInteger(value) ? value : null;
}

export function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
