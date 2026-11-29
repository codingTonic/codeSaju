import { describe, expect, it } from "vitest";
import {
  clearAll,
  INPUT_KEY,
  loadInput,
  loadSession,
  SESSION_KEY,
  sameInput,
  saveInput,
  saveSession,
} from "@/lib/client/storage";
import { BODY, MemoryStorage } from "./fixtures";

describe("sessionStorage helpers", () => {
  it("saves the input without consent or adult flags", () => {
    const storage = new MemoryStorage();
    saveInput({ ...BODY, consent: true, adult: true }, storage);
    expect(JSON.parse(storage.getItem(INPUT_KEY) ?? "{}")).toMatchObject({ consent: false, adult: false });
    expect(loadInput(storage)).toEqual(BODY);
  });

  it("drops broken or foreign values", () => {
    const storage = new MemoryStorage();
    storage.setItem(INPUT_KEY, "{not json");
    expect(loadInput(storage)).toBeNull();
    expect(storage.getItem(INPUT_KEY)).toBeNull();
    storage.setItem(INPUT_KEY, JSON.stringify({ name: 1 }));
    expect(loadInput(storage)).toBeNull();
    expect(storage.getItem(INPUT_KEY)).toBeNull();
  });

  it("keeps the session until it expires", () => {
    const storage = new MemoryStorage();
    const session = { id: "r1", token: "t".repeat(43), expiresAt: "2026-11-30T00:00:00.000Z" };
    saveSession(session, storage);
    expect(loadSession(storage, Date.parse("2026-11-29T12:00:00Z"))).toEqual(session);
    expect(loadSession(storage, Date.parse("2026-11-30T00:00:01Z"))).toBeNull();
    expect(storage.getItem(SESSION_KEY)).toBeNull();
  });

  it("clears input and token together", () => {
    const storage = new MemoryStorage();
    saveInput(BODY, storage);
    saveSession({ id: "r1", token: "t", expiresAt: "2099-01-01T00:00:00Z" }, storage);
    clearAll(storage);
    expect(storage.data.size).toBe(0);
  });

  it("works without storage (blocked or server side)", () => {
    expect(loadInput(null)).toBeNull();
    expect(() => saveInput(BODY, null)).not.toThrow();
  });

  it("compares inputs field by field, ignoring consent", () => {
    expect(sameInput(BODY, { ...BODY, consent: true })).toBe(true);
    expect(sameInput(BODY, { ...BODY, birthTime: "10:31" })).toBe(false);
  });
});

describe("no personal data in URLs", () => {
  it("client code never builds a URL from the input or token", async () => {
    const { readdir, readFile } = await import("node:fs/promises");
    const { join, resolve } = await import("node:path");
    const roots = ["lib/client", "components/start", "components/result", "app/start", "app/result"].map(
      (p) => resolve(import.meta.dirname, "../..", p),
    );
    const sources: string[] = [];
    for (const root of roots) {
      for (const entry of await readdir(root, { recursive: true })) {
        if (/\.tsx?$/.test(entry)) sources.push(await readFile(join(root, entry), "utf8"));
      }
    }
    const all = sources.join("\n");
    // 쿼리 문자열·URLSearchParams·router에 값을 싣는 코드가 없어야 한다
    expect(all).not.toMatch(/URLSearchParams|searchParams|\?token=|\?birth|router\.push\(`/);
    expect(all).not.toMatch(/localStorage\./);
    expect(all).not.toMatch(/console\.(log|info|debug|warn|error)/);
  });
});
