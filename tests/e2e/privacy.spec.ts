import { test, expect, type Locator, type Page } from "@playwright/test";
import { confirmAge } from "./signup-helpers";

// 개인정보 처리방침 (plasurf-docs: 회원 웹의 개인정보 처리방침): public, with its
// effective date and versions, and linked before any code or link is mailed.

/** The policy link, opening in a new tab so the form in progress stays. */
async function expectPolicyLink(scope: Locator | Page) {
  const link = scope.getByRole("link", { name: "개인정보 처리방침" });
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute("href", "/privacy");
  await expect(link).toHaveAttribute("target", "_blank");
}

test("guests read the policy in effect and each version by its date; other dates are 404", async ({ page }) => {
  await page.goto("/login");
  await page.waitForFunction(() => !!window.__plasurfStore);
  await page.evaluate(() => window.__plasurfStore!.logout());
  await page.goto("/privacy");
  await expect(page).toHaveURL(/\/privacy$/);
  await expect(page.getByRole("heading", { name: "개인정보 처리방침", level: 1 })).toBeVisible();
  const effective = page.locator("header time");
  await expect(effective).toHaveAttribute("datetime", /^\d{4}-\d{2}-\d{2}$/);
  await expect(page.getByText(/시행$/).first()).toBeVisible();
  // The footer links it from every shell page.
  await page.goto("/explore");
  await expect(page.locator("footer").getByRole("link", { name: "개인정보 처리방침" })).toHaveAttribute("href", "/privacy");

  await page.goto("/privacy");
  const date = await effective.getAttribute("datetime");
  await page.goto(`/privacy/${date}`);
  await expect(page.getByRole("heading", { name: "개인정보 처리방침", level: 1 })).toBeVisible();
  const missing = await page.goto("/privacy/2000-01-01");
  expect(missing?.status()).toBe(404);
});

test("the policy is linked before a sign-up code or a password link is mailed", async ({ page }) => {
  await page.goto("/login");
  await page.waitForFunction(() => !!window.__plasurfStore);
  await page.evaluate(() => window.__plasurfStore!.startNewSignup());
  await page.goto("/signup");
  await confirmAge(page);
  await expect(page.getByRole("button", { name: "인증 코드 받기", exact: true })).toBeVisible();
  await expectPolicyLink(page);

  await page.evaluate(() => window.__plasurfStore!.logout());
  await page.goto("/password/forgot");
  await expect(page.getByRole("button", { name: "링크 받기" })).toBeVisible();
  await expectPolicyLink(page);
});

test("the policy is linked before a password link, a profile deletion code or a withdrawal code is mailed", async ({ page }) => {
  await page.goto("/profile");
  await page.waitForFunction(() => !!window.__plasurfStore);
  // A second profile, so it can be deleted.
  await page.evaluate(() => window.__plasurfStore!.createProfile({ username: "weekend.surfer", nickname: null }));
  await page.reload();
  await page.getByRole("button", { name: "프로필 설정", exact: true }).click();
  const settings = page.getByRole("dialog", { name: "설정", exact: true });
  await settings.getByRole("tab", { name: "계정 설정", exact: true }).click();
  await expectPolicyLink(settings.getByRole("region", { name: "로그인 수단" }));

  await settings.getByRole("region", { name: "내 프로필" }).getByRole("listitem").filter({ hasText: "weekend.surfer" }).getByRole("button", { name: "삭제" }).click();
  const remove = page.getByRole("dialog", { name: "@weekend.surfer 프로필을 삭제할까요?" });
  await expect(remove.getByRole("button", { name: "인증 코드 받기" })).toBeVisible();
  await expectPolicyLink(remove);
  await remove.getByRole("button", { name: "취소" }).click();

  await settings.getByRole("button", { name: "계정 탈퇴", exact: true }).click();
  const withdrawal = page.getByRole("dialog", { name: "계정을 탈퇴할까요?" });
  await expect(withdrawal.getByRole("button", { name: "인증 코드 받기" })).toBeVisible();
  await expectPolicyLink(withdrawal);
});
