import { expect, type Page } from "@playwright/test";

/** The sign-up's first screen: tick 만 14세 이상입니다 and go on to the email step. */
export async function confirmAge(page: Page) {
  await page.getByRole("checkbox", { name: "만 14세 이상입니다", exact: true }).check();
  await page.getByRole("button", { name: "계속하기", exact: true }).click();
  await expect(page.getByRole("heading", { name: "이메일을 알려 주세요.", exact: true })).toBeVisible();
}
