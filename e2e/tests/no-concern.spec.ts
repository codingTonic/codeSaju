// 고민을 고르지 않은 입력: 고민 카드 없이 카드가 나오고, 카드만 볼 때는 서버로 아무것도 보내지 않는다.
import { expect, test } from "@playwright/test";
import { cardSaveButtons, fillForm, NO_CONCERN_INPUT, recordRequests, submitButton } from "./helpers";

test("고민 없이 카드만 보고 서버로 보내지 않는다", async ({ page }) => {
  const requests = recordRequests(page);
  await page.goto("/start");
  await fillForm(page, NO_CONCERN_INPUT);
  await submitButton(page).click();
  await expect(page).toHaveURL(/\/result$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(`${NO_CONCERN_INPUT.name} 님의 사주`);

  await expect(cardSaveButtons(page).first()).toBeVisible();
  const count = await cardSaveButtons(page).count();
  expect([4, 5]).toContain(count);
  await expect(page.getByText(/고민의 방향/)).toHaveCount(0);

  await expect(page.getByText("아직 서버로 보낸 정보는 없어요.", { exact: false })).toBeVisible();
  expect(requests.filter((r) => r.url.includes("/api/"))).toEqual([]);
});
