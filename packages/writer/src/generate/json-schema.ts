// zod 스키마 → 공급자에 보낼 JSON Schema. Gemini responseJsonSchema가 받는 키만 남긴다
// (@google/genai GenerateContentConfig.responseJsonSchema 설명의 목록). 길이 제한 등 나머지는 생성기가 zod로 검사한다.
import { z } from "zod";
import type { JsonSchema } from "./provider.ts";

const SUPPORTED = new Set([
  "$id",
  "$defs",
  "$ref",
  "$anchor",
  "type",
  "format",
  "title",
  "description",
  "enum",
  "items",
  "prefixItems",
  "minItems",
  "maxItems",
  "minimum",
  "maximum",
  "anyOf",
  "oneOf",
  "properties",
  "additionalProperties",
  "required",
  "propertyOrdering",
]);

/** 이름이 정해진 칸(properties·$defs)의 하위 스키마는 키 이름을 그대로 둔다. */
const NAMED_CHILDREN = new Set(["properties", "$defs"]);

function prune(value: unknown, parentKey: string | null): unknown {
  if (Array.isArray(value)) return value.map((item) => prune(item, null));
  if (typeof value !== "object" || value === null) return value;
  const out: Record<string, unknown> = {};
  for (const [key, child] of Object.entries(value)) {
    if (parentKey !== null && NAMED_CHILDREN.has(parentKey)) {
      out[key] = prune(child, null);
      continue;
    }
    if (!SUPPORTED.has(key)) continue;
    out[key] = key === "enum" || key === "required" ? child : prune(child, key);
  }
  return out;
}

export function toProviderSchema(schema: z.ZodType): JsonSchema {
  const json = z.toJSONSchema(schema, { target: "draft-2020-12", io: "output" });
  return prune(json, null) as JsonSchema;
}
