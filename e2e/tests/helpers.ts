// 검사들이 함께 쓰는 입력 채우기·관찰 도구. 선택자는 화면의 한국어 문구(라벨·버튼 이름)를 쓴다.
import type { Locator, Page } from "@playwright/test";

export interface TestInput {
  name: string;
  year: string;
  month: string;
  day: string;
  /** "HH:MM", null이면 '몰라요' */
  time: string | null;
  gender: "여성" | "남성";
  /** 고민 종류 라벨(예: "돈"), null이면 고르지 않음 */
  concern: string | null;
  concernText?: string;
}

export const MONEY_INPUT: TestInput = {
  name: "검사별명",
  year: "1990",
  month: "5",
  day: "15",
  time: "09:30",
  gender: "여성",
  concern: "돈",
  concernText: "요즘 돈 관리가 잘 안 돼서 다음 달 생활비가 걱정이에요.",
};

export const NO_CONCERN_INPUT: TestInput = {
  name: "고민없음",
  year: "1985",
  month: "11",
  day: "3",
  time: null,
  gender: "남성",
  concern: null,
};

/** 오늘(한국 시각) "YYYY-MM-DD" — 화면도 한국 날짜로 범위를 검사한다. */
export function koreanToday(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Seoul" });
}

/** 숨겨진(sr-only) 라디오 대신 보이는 라벨을 누른다. */
export function choice(page: Page, label: string): Locator {
  return page.locator("label").filter({ hasText: new RegExp(`^${label}$`) });
}

export async function fillForm(page: Page, input: TestInput): Promise<void> {
  await page.getByLabel("별명", { exact: true }).fill(input.name);
  await page.getByRole("textbox", { name: "년", exact: true }).fill(input.year);
  await page.getByRole("combobox", { name: "월", exact: true }).selectOption(input.month);
  await page.getByRole("combobox", { name: "일", exact: true }).selectOption(input.day);
  if (input.time === null) await page.getByLabel("몰라요").check();
  else await page.locator("#f-time").fill(input.time);
  await choice(page, input.gender).click();
  if (input.concern !== null) {
    await choice(page, input.concern).click();
    if (input.concernText !== undefined) await page.getByLabel(/고민 글/).fill(input.concernText);
  }
}

export function submitButton(page: Page): Locator {
  return page.getByRole("button", { name: "카드 보기" });
}

/** 카드마다 하나씩 있는 '그림으로 저장' 버튼으로 카드 수를 센다. */
export function cardSaveButtons(page: Page): Locator {
  return page.getByRole("button", { name: /그림으로 저장$/ });
}

/** 이 페이지가 보낸 모든 요청의 URL(디코딩해서)과 메서드를 모은다. */
export function recordRequests(page: Page): { method: string; url: string }[] {
  const seen: { method: string; url: string }[] = [];
  page.on("request", (request) => {
    let url = request.url();
    try {
      url = decodeURIComponent(url);
    } catch {
      // 디코딩할 수 없는 URL은 원문 그대로 본다
    }
    seen.push({ method: request.method(), url });
  });
  return seen;
}

/** 입력값이 URL(주소창·요청 주소)에 들어가지 않았는지 볼 조각들 */
export function sensitiveParts(input: TestInput): string[] {
  const mm = input.month.padStart(2, "0");
  const dd = input.day.padStart(2, "0");
  return [
    input.name,
    `${input.year}-${mm}-${dd}`,
    `${input.year}${mm}${dd}`,
    ...(input.time ? [input.time] : []),
    ...(input.concernText ? [input.concernText.slice(0, 8)] : []),
  ];
}
