// 고민 '돈' + 글로 끝까지: 카드 5장 → 동의 → 영상 실제 렌더·MP4 저장 → 책 기본편·심화편 → 내 정보 지우기.
import { existsSync } from "node:fs";
import { stat } from "node:fs/promises";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import {
  cardSaveButtons,
  fillForm,
  MONEY_INPUT,
  recordRequests,
  sensitiveParts,
  submitButton,
} from "./helpers";

/** 렌더는 worker가 한 번에 한 편씩 한다. 두 화면 크기 검사가 겹치면 뒤 차례는 앞 렌더를 기다린다. */
const RENDER_TIMEOUT = 12 * 60_000;
const WRITE_TIMEOUT = 3 * 60_000;

test("고민 '돈'으로 카드·영상·책을 만들고 모두 지운다", async ({ page, request }) => {
  test.setTimeout(RENDER_TIMEOUT + 6 * 60_000);
  const requests = recordRequests(page);
  const posts = () => requests.filter((r) => r.method === "POST" && r.url.includes("/api/readings"));

  await test.step("입력 → 카드 5장(고민 카드 포함)", async () => {
    await page.goto("/start");
    await fillForm(page, MONEY_INPUT);
    await submitButton(page).click();
    await expect(page).toHaveURL(/\/result$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(`${MONEY_INPUT.name} 님의 사주`);
    await expect(cardSaveButtons(page)).toHaveCount(5);
    await expect(page.getByText(/· 돈 고민의 방향$/)).toBeVisible();
    expect(posts()).toEqual([]);
  });

  const video = page.getByRole("region", { name: "짧은 영상" });

  await test.step("동의 시트는 두 칸을 모두 골라야 열린다", async () => {
    await video.getByRole("button", { name: "영상 만들기" }).click();
    const sheet = page.getByRole("dialog", { name: /영상을 만들기 전에/ });
    await expect(sheet).toBeVisible();
    const confirm = sheet.getByRole("button", { name: "동의하고 만들기" });
    await expect(confirm).toBeDisabled();
    await sheet.getByRole("checkbox", { name: /AI에 보내/ }).check();
    await expect(confirm).toBeDisabled();
    await sheet.getByRole("checkbox", { name: /만 18세 이상/ }).check();
    // 동의 전에는 서버로 아무것도 보내지 않았다
    expect(posts()).toEqual([]);
    await expect(confirm).toBeEnabled();
    await confirm.click();
    await expect(sheet).toBeHidden();
  });

  await test.step("영상: 자막 → 렌더 → 완성, 미리보기와 MP4 저장", async () => {
    const steps = video.getByRole("list", { name: "영상 만드는 단계" });
    await expect(steps).toBeVisible();
    await expect(steps.getByRole("listitem")).toHaveText([/자막 쓰는 중/, /영상 그리는 중/, /완성/]);
    const save = video.getByRole("button", { name: "MP4 저장" });
    await expect(save).toBeVisible({ timeout: RENDER_TIMEOUT });
    await expect(steps.getByRole("listitem").last()).toHaveText("✓ 완성");
    await expect(video.locator(".__remotion-player")).toBeVisible();

    const downloadPromise = page.waitForEvent("download");
    await save.click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe("saju-video.mp4");
    const { size } = await stat(await download.path());
    expect(size).toBeGreaterThan(1024 * 1024);
  });

  const book = page.getByRole("region", { name: "책으로 읽기" });

  await test.step("책 기본편: 한 장 이상", async () => {
    // 같은 풀이 안에서는 동의를 다시 묻지 않는다
    await book.getByRole("button", { name: "책으로 읽기", exact: true }).click();
    await expect(page.getByRole("dialog")).toBeHidden();
    await expect(book.getByRole("button", { name: "더 깊이 읽기" })).toBeVisible({ timeout: WRITE_TIMEOUT });
    const basic = book.locator('article[aria-labelledby^="chapter-basic-"]');
    expect(await basic.count()).toBeGreaterThanOrEqual(1);
    await expect(basic.first().locator("p").nth(1)).not.toBeEmpty();
    await expect(book.getByText("이 장을 쓰고 있어요…")).toHaveCount(0);
  });

  await test.step("더 깊이 읽기 → 심화편", async () => {
    await book.getByRole("button", { name: "더 깊이 읽기" }).click();
    const deep = book.locator('article[aria-labelledby^="chapter-deep-"]');
    await expect(deep.first()).toBeVisible({ timeout: WRITE_TIMEOUT });
    await expect(book.getByText(/심화편을 (쓰는 중|쓸 차례)/)).toHaveCount(0, { timeout: WRITE_TIMEOUT });
    await expect(book.getByText("이 장을 쓰고 있어요…")).toHaveCount(0);
    await expect(book.getByText(/쓰지 못했어요/)).toHaveCount(0);
    await expect(deep.first().locator("p").nth(1)).not.toBeEmpty();
  });

  await test.step("내 정보 지우기 → 서버·탭 모두 비움", async () => {
    const saved = await page.evaluate(() => sessionStorage.getItem("paseo.reading"));
    expect(saved).not.toBeNull();
    const { id, token } = JSON.parse(saved as string) as { id: string; token: string };
    const renderDir = process.env.E2E_RENDER_DIR as string;
    expect(existsSync(join(renderDir, id))).toBe(true);

    await page.getByRole("button", { name: "내 정보 지우기" }).click();
    await page.getByRole("button", { name: "네, 지울게요" }).click();
    await expect(page.getByRole("heading", { name: "모두 지웠어요" })).toBeVisible();

    expect(await page.evaluate(() => sessionStorage.length)).toBe(0);
    const after = await request.get(`/api/readings/${id}`, { headers: { Authorization: `Bearer ${token}` } });
    expect(after.status()).toBe(404);
    expect(existsSync(join(renderDir, id))).toBe(false);
  });

  await test.step("입력은 주소에 실리지 않았다", async () => {
    const urls = requests.map((r) => r.url);
    for (const part of sensitiveParts(MONEY_INPUT)) {
      expect(
        urls.filter((url) => url.includes(part)),
        `URL에 "${part}"`,
      ).toEqual([]);
    }
    expect(posts().filter((r) => r.url.endsWith("/api/readings"))).toHaveLength(1);
  });
});
