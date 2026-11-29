// 보안 헤더(04 2.5)와 페이지별 콘솔 오류 없음.
import { expect, test } from "@playwright/test";

const PAGES = ["/", "/start", "/result", "/privacy"];
const NONCE = /script-src [^;]*'nonce-([A-Za-z0-9+/=]+)'/;

for (const path of PAGES) {
  test(`${path}: nonce를 넣은 CSP·nosniff, 콘솔 오류 없음`, async ({ page }) => {
    const problems: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error") problems.push(`console: ${message.text()}`);
    });
    page.on("pageerror", (error) => problems.push(`pageerror: ${error.message}`));

    const response = await page.goto(path, { waitUntil: "networkidle" });
    expect(response?.status()).toBe(200);
    const headers = response?.headers() ?? {};
    const csp = headers["content-security-policy"] ?? "";
    const nonce = NONCE.exec(csp)?.[1];
    expect(nonce, "script-src에 nonce").toBeTruthy();
    expect(csp).not.toMatch(/script-src [^;]*'unsafe-inline'/);
    expect(csp).toContain("frame-ancestors 'none'");
    expect(headers["x-content-type-options"]).toBe("nosniff");

    // nonce는 요청마다 새로 만든다
    const again = await page.request.get(path);
    expect(NONCE.exec(again.headers()["content-security-policy"] ?? "")?.[1]).not.toBe(nonce);

    expect(problems).toEqual([]);
  });
}

test("시안 페이지(/design*)는 운영 빌드에서 404", async ({ request }) => {
  for (const path of ["/design", "/design/content", "/design/video"]) {
    expect((await request.get(path)).status(), path).toBe(404);
  }
});
