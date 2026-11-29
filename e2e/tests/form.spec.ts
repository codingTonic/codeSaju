// 입력 화면: 칸별 오류 문구와, 입력이 주소(URL)에 실리지 않는지.
import { expect, test } from "@playwright/test";
import {
  choice,
  fillForm,
  koreanToday,
  MONEY_INPUT,
  recordRequests,
  sensitiveParts,
  submitButton,
} from "./helpers";

test("입력 오류를 칸마다 알려 주고 입력은 주소에 넣지 않는다", async ({ page }) => {
  const requests = recordRequests(page);
  await page.goto("/start");

  await test.step("빈 별명", async () => {
    await submitButton(page).click();
    await expect(page.locator("form").getByRole("alert")).toHaveText("이름(별명)을 1~20자로 적어주세요.");
    await expect(page.getByLabel("별명", { exact: true })).toBeFocused();
  });

  await test.step("오늘 뒤의 생년월일 → 범위 문구", async () => {
    const nextYear = String(Number(koreanToday().slice(0, 4)) + 1);
    await fillForm(page, { ...MONEY_INPUT, year: nextYear, concern: null });
    await submitButton(page).click();
    await expect(page.locator("form").getByRole("alert")).toHaveText(
      "생년월일은 1900-01-01부터 오늘 사이여야 합니다.",
    );
    await expect(page.getByRole("textbox", { name: "년", exact: true })).toHaveAttribute(
      "aria-invalid",
      "true",
    );
  });

  await test.step("짧은 고민 글", async () => {
    await page.getByRole("textbox", { name: "년", exact: true }).fill(MONEY_INPUT.year);
    await choice(page, "돈").click();
    await page.getByLabel(/고민 글/).fill("돈 걱정");
    await submitButton(page).click();
    await expect(page.locator("form").getByRole("alert")).toHaveText("고민을 10자 이상 적어주세요.");
    await expect(page.getByLabel(/고민 글/)).toBeFocused();
  });

  await test.step("입력은 주소창에도 요청 주소에도 없다", async () => {
    await expect(page).toHaveURL(/\/start$/);
    const urls = [page.url(), ...requests.map((r) => r.url)];
    for (const part of sensitiveParts(MONEY_INPUT)) {
      expect(
        urls.filter((url) => url.includes(part)),
        `URL에 "${part}"`,
      ).toEqual([]);
    }
    // 카드 보기 전까지 서버 API를 부르지 않는다(카드는 브라우저에서 계산, 결정 P8)
    expect(requests.filter((r) => r.url.includes("/api/"))).toEqual([]);
  });
});
