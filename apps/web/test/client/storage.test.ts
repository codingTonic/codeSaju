import { afterEach, describe, expect, it, vi } from "vitest";
import { formatRevisitUntil } from "@/lib/client/reading-model";
import {
  clearAll,
  forgetReading,
  INPUT_KEY,
  loadInput,
  loadRevisit,
  loadSession,
  openRevisit,
  REVISIT_KEY,
  rememberReading,
  SESSION_KEY,
  sameInput,
  saveInput,
  saveRevisit,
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

  it("clears input, token and the device's revisit entry together", () => {
    const storage = new MemoryStorage();
    const device = new MemoryStorage();
    device.setItem("paseo.theme", "dark");
    saveInput(BODY, storage);
    rememberReading({ id: "r1", token: "t", expiresAt: "2099-01-01T00:00:00Z" }, storage, device);
    clearAll(storage, device);
    expect(storage.data.size).toBe(0);
    expect([...device.data.keys()]).toEqual(["paseo.theme"]);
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

describe("24h revisit on this device (P18)", () => {
  afterEach(() => vi.useRealTimers());
  const session = { id: "r1", token: "t".repeat(43), expiresAt: "2026-11-30T06:00:00.000Z" };

  it("keeps only id, token and expiry on the device — never the birth data", () => {
    const tab = new MemoryStorage();
    const device = new MemoryStorage();
    saveInput(BODY, tab);
    rememberReading(session, tab, device);
    expect(loadSession(tab, Date.parse("2026-11-29T12:00:00Z"))).toEqual(session);
    expect(JSON.parse(device.getItem(REVISIT_KEY) ?? "{}")).toEqual(session);
    expect([...device.data.keys()]).toEqual([REVISIT_KEY]);
    const stored = [...device.data.values()].join("");
    for (const secret of [BODY.name, BODY.birthDate, "10:30", "female"]) expect(stored).not.toContain(secret);
    // 다른 칸이 섞여 와도 저장하지 않는다
    saveRevisit({ ...session, birthDate: BODY.birthDate } as typeof session, device);
    expect(JSON.parse(device.getItem(REVISIT_KEY) ?? "{}")).toEqual(session);
  });

  it("drops the entry once it expires or is broken", () => {
    const device = new MemoryStorage();
    saveRevisit(session, device);
    expect(loadRevisit(device, Date.parse("2026-11-30T05:59:59Z"))).toEqual(session);
    expect(loadRevisit(device, Date.parse("2026-11-30T06:00:01Z"))).toBeNull();
    expect(device.getItem(REVISIT_KEY)).toBeNull();
    device.setItem(REVISIT_KEY, "{broken");
    expect(loadRevisit(device)).toBeNull();
    expect(device.getItem(REVISIT_KEY)).toBeNull();
  });

  it("forgets a reading that answered 404 only when it is the one on the device", () => {
    // 만료 판단에 실제 시계를 쓰는 함수가 있어 고정된 만료 시각(2026-11-30) 전으로 시계를 맞춘다(날짜가 지나 깨졌던 테스트)
    vi.useFakeTimers({ now: new Date("2026-11-29T12:00:00Z") });
    const tab = new MemoryStorage();
    const device = new MemoryStorage();
    const now = Date.parse("2026-11-29T12:00:00Z");
    rememberReading(session, tab, device);
    forgetReading("other", tab, device);
    expect(loadSession(tab, now)).toBeNull();
    expect(loadRevisit(device, now)).toEqual(session);
    forgetReading("r1", tab, device);
    expect(loadRevisit(device, now)).toBeNull();
  });

  it("opens the remembered reading in a tab that holds other input, and keeps a tab that already shows it", () => {
    // 만료 판단에 실제 시계를 쓰는 함수가 있어 고정된 만료 시각(2026-11-30) 전으로 시계를 맞춘다(날짜가 지나 깨졌던 테스트)
    vi.useFakeTimers({ now: new Date("2026-11-29T12:00:00Z") });
    const now = Date.parse("2026-11-29T12:00:00Z");
    const tab = new MemoryStorage();
    saveInput(BODY, tab);
    openRevisit(session, tab);
    expect(loadInput(tab)).toBeNull();
    expect(loadSession(tab, now)).toEqual(session);

    const same = new MemoryStorage();
    saveInput(BODY, same);
    saveSession(session, same);
    openRevisit(session, same);
    expect(loadInput(same)).toEqual(BODY);
  });

  it("works when localStorage is blocked", () => {
    expect(loadRevisit(null)).toBeNull();
    expect(() => saveRevisit(session, null)).not.toThrow();
  });

  it("shows the deadline in Korean time as today or tomorrow", () => {
    const now = new Date("2026-11-29T03:00:00Z"); // 한국 낮 12시
    expect(formatRevisitUntil("2026-11-29T13:30:00Z", now)).toBe("오늘 22:30");
    expect(formatRevisitUntil("2026-11-30T00:05:00Z", now)).toBe("내일 09:05");
    expect(formatRevisitUntil("nope", now)).toBe("");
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
