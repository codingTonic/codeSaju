// 고민 '돈' + 글로 끝까지: 카드 5장 → 동의 → 영상 실제 렌더·MP4 저장 → 책 기본편·심화편
// → 탭을 닫고(이 기기 저장소만 옮긴 새 창) 다시 보기(P18) → 거기서 내 정보 지우기.
import { existsSync } from "node:fs";
import { stat } from "node:fs/promises";
import { join } from "node:path";
import { type BrowserContextOptions, expect, test } from "@playwright/test";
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

test("고민 '돈'으로 카드·영상·책·내 인생 이야기를 만들고, 탭을 닫은 뒤 다시 보고, 모두 지운다", async ({
  page,
  request,
  browser,
}) => {
  test.setTimeout(RENDER_TIMEOUT * 2 + 6 * 60_000);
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
    // 휴대폰에서는 카드 위에 영상·책 바로 가기(동의는 각 패널 버튼에서)
    const quick = page.getByRole("navigation", { name: "이어서 보기" });
    if (test.info().project.name === "mobile") {
      await expect(quick.getByRole("link", { name: "나의 사주 여행" })).toHaveAttribute("href", "#video");
      await expect(quick.getByRole("link", { name: "책으로 읽기" })).toHaveAttribute("href", "#book");
    } else {
      await expect(quick).toBeHidden();
    }
  });

  const video = page.getByRole("region", { name: "나의 사주 여행" });

  await test.step("동의 시트는 두 칸을 모두 골라야 열린다", async () => {
    await video.getByRole("button", { name: "영상 만들기" }).click();
    const sheet = page.getByRole("dialog", { name: /영상을 만들기 전에/ });
    await expect(sheet).toBeVisible();
    // 영상의 AI에는 고민 글·별명을 보내지 않는다(P11) — 문구가 실제와 같다
    await expect(
      sheet.getByText(
        "영상의 AI에는 계산 결과(쉬운 말로 바꾼 것), 고민 종류만 보내요. 별명·고민 글·생년월일·태어난 시각은 보내지 않아요.",
      ),
    ).toBeVisible();
    await expect(
      sheet.getByText(/이 기기에 24시간 동안 다시 보기 정보\(생년월일 아님\)를 저장해요/),
    ).toBeVisible();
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
    // 고민 글이 있으면 '마음에 걸린 질문'이 맨 위, '들어가며'는 그 아래 접혀 있다
    await expect(basic.first().getByRole("heading")).toHaveText("마음에 걸린 질문");
    const intro = book.locator("details").filter({ hasText: "바탕 먼저 읽기" });
    await expect(intro.locator("#chapter-basic-intro")).toBeHidden();
    await intro.locator("summary").click();
    await expect(intro.locator("#chapter-basic-intro")).toBeVisible();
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

  const story = page.getByRole("region", { name: "내 인생 이야기" });

  await test.step("영상 B(내 인생 이야기): 책 완성 뒤 자동 생성 → 심화편 판 미리보기와 MP4 저장", async () => {
    await expect(story.getByText("기본편·심화편 내용으로 만들었어요")).toBeVisible({
      timeout: RENDER_TIMEOUT,
    });
    const save = story.getByRole("button", { name: "MP4 저장" });
    await expect(save).toBeVisible({ timeout: RENDER_TIMEOUT });
    await expect(story.locator(".__remotion-player")).toBeVisible();

    const downloadPromise = page.waitForEvent("download");
    await save.click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe("story-video.mp4");
    const { size } = await stat(await download.path());
    expect(size).toBeGreaterThan(1024 * 1024);
  });

  await test.step("탭을 닫고 같은 기기에서 다시 보기 → 카드·완성 영상·책 → 거기서 내 정보 지우기", async () => {
    const saved = await page.evaluate(() => sessionStorage.getItem("paseo.reading"));
    expect(saved).not.toBeNull();
    const { id, token } = JSON.parse(saved as string) as { id: string; token: string };
    const renderDir = process.env.E2E_RENDER_DIR as string;
    expect(existsSync(join(renderDir, id))).toBe(true);

    // 이 기기(localStorage)에는 다시 보기 정보(id·토큰·만료 시각)만 있고 생년월일·별명·고민은 없다
    const storage = await page.context().storageState();
    const device = storage.origins.flatMap((origin) => origin.localStorage);
    const revisit = device.find((entry) => entry.name === "paseo.revisit");
    expect(revisit).toBeTruthy();
    expect(Object.keys(JSON.parse(revisit?.value ?? "{}")).sort()).toEqual(["expiresAt", "id", "token"]);
    for (const part of sensitiveParts(MONEY_INPUT)) expect(JSON.stringify(device)).not.toContain(part);

    // 탭을 닫는다 → 이 기기 저장소만 옮긴 새 창(sessionStorage는 비어 있다)
    await page.close();
    const use = test.info().project.use;
    const options: BrowserContextOptions = {
      storageState: storage,
      ...(use.baseURL ? { baseURL: use.baseURL } : {}),
      ...(use.viewport ? { viewport: use.viewport } : {}),
      ...(use.isMobile !== undefined ? { isMobile: use.isMobile } : {}),
      ...(use.hasTouch !== undefined ? { hasTouch: use.hasTouch } : {}),
      ...(use.deviceScaleFactor !== undefined ? { deviceScaleFactor: use.deviceScaleFactor } : {}),
      locale: "ko-KR",
      timezoneId: "Asia/Seoul",
      acceptDownloads: true,
    };
    const context = await browser.newContext(options);
    try {
      const again = await context.newPage();
      const againRequests = recordRequests(again);
      await again.goto("/");
      await again
        .getByRole("button", { name: /^최근 풀이 다시 보기 \((오늘|내일) \d{2}:\d{2}까지\)$/ })
        .click();
      await expect(again).toHaveURL(/\/result$/);
      await expect(again.getByRole("heading", { level: 1 })).toHaveText(`${MONEY_INPUT.name} 님의 사주`);
      await expect(cardSaveButtons(again)).toHaveCount(5);
      await expect(again.getByText(/· 돈 고민의 방향$/)).toBeVisible();
      const video2 = again.getByRole("region", { name: "나의 사주 여행" });
      await expect(video2.getByRole("button", { name: "MP4 저장" })).toBeVisible();
      const book2 = again.getByRole("region", { name: "책으로 읽기" });
      await expect(book2.locator('article[aria-labelledby^="chapter-deep-"]').first()).toBeVisible();
      await expect(book2.getByRole("button", { name: "더 깊이 읽기" })).toHaveCount(0);
      const story2 = again.getByRole("region", { name: "내 인생 이야기" });
      await expect(story2.getByText("기본편·심화편 내용으로 만들었어요")).toBeVisible();
      await expect(story2.getByRole("button", { name: "MP4 저장" })).toBeVisible();

      await again.getByRole("button", { name: "내 정보 지우기" }).click();
      await again.getByRole("button", { name: "네, 지울게요" }).click();
      await expect(again.getByRole("heading", { name: "모두 지웠어요" })).toBeVisible();
      expect(await again.evaluate(() => sessionStorage.length)).toBe(0);
      expect(await again.evaluate(() => localStorage.getItem("paseo.revisit"))).toBeNull();

      // 처음 화면에도 다시 보기 버튼이 더는 없다
      await again.goto("/");
      await expect(again.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(again.getByRole("button", { name: /최근 풀이 다시 보기/ })).toHaveCount(0);
      requests.push(...againRequests);
    } finally {
      await context.close();
    }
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
