import { describe, expect, it, vi } from "vitest";
import { ApiError, createApiClient, errorMessage, FALLBACK_MESSAGES } from "@/lib/client/api";
import { BODY, readingState } from "./fixtures";

function jsonResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

describe("API client", () => {
  it("creates a reading with a JSON body and no token", async () => {
    const fetcher = vi.fn(async () => jsonResponse(201, { id: "r1", token: "tok", expiresAt: "x" }));
    const client = createApiClient(fetcher);
    await expect(client.createReading({ ...BODY, consent: true, adult: true })).resolves.toEqual({
      id: "r1",
      token: "tok",
      expiresAt: "x",
    });
    const [url, init] = fetcher.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("/api/readings");
    expect(init.method).toBe("POST");
    expect(JSON.parse(String(init.body))).toMatchObject({
      consent: true,
      adult: true,
      birthDate: "1995-03-15",
    });
    expect(new Headers(init.headers).has("Authorization")).toBe(false);
  });

  it("sends the token only in the Authorization header", async () => {
    const fetcher = vi.fn(async () => jsonResponse(200, readingState()));
    const client = createApiClient(fetcher);
    await client.getState("r1", "secret-token");
    await client.startVideo("r1", "secret-token");
    await client.startBook("r1", "secret-token", "deep");
    const calls = fetcher.mock.calls as unknown as [string, RequestInit][];
    expect(calls.map(([url, init]) => `${init.method} ${url}`)).toEqual([
      "GET /api/readings/r1",
      "POST /api/readings/r1/video",
      "POST /api/readings/r1/book",
    ]);
    for (const [url, init] of calls) {
      expect(url).not.toContain("secret-token");
      expect(new Headers(init.headers).get("Authorization")).toBe("Bearer secret-token");
      expect(init.cache).toBe("no-store");
    }
    expect(JSON.parse(String(calls[2]?.[1].body))).toEqual({ part: "deep" });
  });

  it("downloads the MP4 as a blob and deletes with the header", async () => {
    const fetcher = vi.fn(async (_url: string, init?: RequestInit) =>
      init?.method === "DELETE"
        ? new Response(null, { status: 204 })
        : new Response(new Blob(["mp4"]), { status: 200 }),
    );
    const client = createApiClient(fetcher);
    const blob = await client.downloadVideo("r1", "tok");
    expect(await blob.text()).toBe("mp4");
    await expect(client.deleteReading("r1", "tok")).resolves.toBeUndefined();
    const del = fetcher.mock.calls[1] as unknown as [string, RequestInit];
    expect(del[1].method).toBe("DELETE");
    expect(new Headers(del[1].headers).get("Authorization")).toBe("Bearer tok");
  });

  it("shows the server's Korean message as-is", async () => {
    const client = createApiClient(async () =>
      jsonResponse(429, {
        error: { code: "rate_limited", message: "지금은 요청이 많아요. 잠시 뒤에 다시 시도해주세요." },
      }),
    );
    const error = await client.startVideo("r1", "tok").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 429, code: "rate_limited" });
    expect(errorMessage(error)).toBe("지금은 요청이 많아요. 잠시 뒤에 다시 시도해주세요.");
  });

  it("falls back by status when the body is not an error response", async () => {
    const client = createApiClient(async () => new Response("<html>", { status: 404 }));
    await expect(client.getState("r1", "tok")).rejects.toMatchObject({
      code: "not_found",
      message: FALLBACK_MESSAGES.not_found,
    });
    const busy = createApiClient(async () => new Response("", { status: 503 }));
    await expect(busy.startBook("r1", "tok", "basic")).rejects.toMatchObject({ code: "unavailable" });
  });

  it("maps a network failure to a Korean message and hides internal errors", async () => {
    const client = createApiClient(async () => {
      throw new TypeError("Failed to fetch");
    });
    await expect(client.getState("r1", "tok")).rejects.toMatchObject({ code: "network", status: 0 });
    expect(errorMessage(new Error("stack details"))).toBe(FALLBACK_MESSAGES.internal);
  });

  it("encodes the id in the path", async () => {
    const fetcher = vi.fn(async () => jsonResponse(200, readingState()));
    await createApiClient(fetcher).getState("a/b", "tok");
    expect((fetcher.mock.calls[0] as unknown as [string])[0]).toBe("/api/readings/a%2Fb");
  });
});
