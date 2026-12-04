import { test, expect } from "@playwright/test";

// Account withdrawal and taking it back (policy: 계정 탈퇴와 복구).
const CODE = "123456";

test("a member schedules withdrawal, signs in again and cancels it with one button", async ({ page }) => {
  await page.goto("/profile");
  await page.getByRole("button", { name: "프로필 설정", exact: true }).click();
  const settings = page.getByRole("dialog", { name: "설정", exact: true });
  await settings.getByRole("tab", { name: "계정 설정", exact: true }).click();
  await settings.getByRole("button", { name: "계정 탈퇴", exact: true }).click();

  const dialog = page.getByRole("dialog", { name: "계정을 탈퇴할까요?" });
  await expect(dialog.getByText("surfer@example.com")).toBeVisible();
  await dialog.getByRole("button", { name: "인증 코드 받기" }).click();
  const code = dialog.getByRole("textbox", { name: "인증 코드" });
  await code.fill("000000");
  await dialog.getByRole("button", { name: "탈퇴 예약" }).click();
  await expect(dialog.getByRole("alert")).toContainText("인증 코드가 맞지 않아요");
  await code.fill(CODE);
  await dialog.getByRole("button", { name: "탈퇴 예약" }).click();

  // Signed out; the page says until when signing in again can cancel it.
  await expect(page).toHaveURL(/\/account\/recovery\?scheduled=/);
  await expect(page.getByRole("heading", { name: "탈퇴가 예약됐어요." })).toBeVisible();
  await expect(page.getByText("까지 다시 로그인하면 계정 삭제를 취소할 수 있어요", { exact: false })).toBeVisible();

  // Signing in again offers to cancel; one button does it and continues signed in.
  await page.goto("/login");
  await page.getByRole("button", { name: "카카오로 계속하기" }).click();
  await expect(page.getByRole("heading", { name: "계정 삭제를 취소할까요?" })).toBeVisible();
  await page.getByRole("button", { name: "계정 삭제 취소" }).click();
  await page.waitForURL((url) => url.pathname === "/");
  await page.goto("/profile");
  await expect(page.getByText("slow.surfer").first()).toBeVisible();
});

test("after the cancel time runs out the page asks to sign in again", async ({ page }) => {
  await page.goto("/login");
  await page.waitForFunction(() => !!window.__plasurfStore);
  await page.evaluate(() => {
    const store = window.__plasurfStore!;
    store.scheduleMyWithdrawalNow();
    store.loginAsDemo();
    store.expireWithdrawalRecovery();
  });
  await page.goto("/account/recovery");
  await expect(page.getByRole("heading", { name: "다시 로그인해 주세요." })).toBeVisible();
  await expect(page.getByText("탈퇴 취소 시간이 지났어요.", { exact: false })).toBeVisible();
});
