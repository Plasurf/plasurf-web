import { test, expect } from "@playwright/test";
import { confirmAge } from "./signup-helpers";

// Sign-in methods (policy: 로그인 수단 연결, 비밀번호 재설정).

test("signing in with email and password, and resetting it from the mailed link", async ({ page }) => {
  await page.goto("/login");
  await page.waitForFunction(() => !!window.__plasurfStore);
  await page.evaluate(() => {
    window.__plasurfStore!.logout();
    window.__plasurfStore!.setDemoPassword();
  });
  await page.reload();
  await page.getByRole("textbox", { name: "이메일" }).fill("surfer@example.com");
  await page.getByLabel("비밀번호", { exact: true }).fill("wrong-password");
  await page.getByRole("button", { name: "로그인", exact: true }).click();
  await expect(page.locator("form").getByRole("alert")).toContainText("이메일 또는 비밀번호가 맞지 않아요");

  await page.getByRole("link", { name: "비밀번호를 잊으셨나요?" }).click();
  await expect(page.getByRole("heading", { name: "비밀번호를 다시 정해요." })).toBeVisible();
  await page.getByRole("textbox", { name: "이메일" }).fill("surfer@example.com");
  await page.getByRole("button", { name: "링크 받기" }).click();
  await expect(page.getByText("가입된 이메일이라면", { exact: false })).toBeVisible();
  await expect(page.getByText("Mock 패널 메일함에서 열 수 있어요", { exact: false })).toBeVisible();
  const link = await page.evaluate(() => window.__plasurfStore!.devSnapshot().outbox.find((mail) => mail.purpose === "passwordReset")?.link);
  // The token rides in the fragment (never sent to servers) and leaves the address once read.
  expect(link).toContain("/password/reset#token=");
  await page.goto(link!);
  await expect(page.getByLabel("새 비밀번호", { exact: true })).toBeVisible();
  expect(page.url()).not.toContain("token");
  await page.getByLabel("새 비밀번호", { exact: true }).fill("my new password");
  await page.getByLabel("새 비밀번호 확인").fill("my new password");
  await page.getByRole("button", { name: "비밀번호 바꾸기" }).click();
  await expect(page.getByRole("heading", { name: "비밀번호를 바꿨어요." })).toBeVisible();

  await page.getByRole("link", { name: "로그인하기" }).click();
  await expect(page.getByRole("heading", { name: /나의 다음 장소를/ })).toBeVisible();
  await page.getByRole("textbox", { name: "이메일" }).fill("surfer@example.com");
  await page.getByLabel("비밀번호", { exact: true }).fill("my new password");
  await page.getByRole("button", { name: "로그인", exact: true }).click();
  await expect(page).toHaveURL("/");
});

test("an email sign-up chooses a password and checks the username while typing", async ({ page }) => {
  await page.goto("/login");
  await page.waitForFunction(() => !!window.__plasurfStore);
  await page.evaluate(() => window.__plasurfStore!.logout());
  await page.reload();
  await page.getByRole("button", { name: "이메일로 가입하기" }).click();
  await expect(page).toHaveURL("/signup");
  await confirmAge(page);
  await page.getByPlaceholder("surfer@example.com").fill("mail.member@example.com");
  await page.getByRole("button", { name: "인증 코드 받기", exact: true }).click();
  // The fake server shows its code; how long and how often a code works is said either way (#107).
  await expect(page.getByText("화면 체험용 인증 코드")).toBeVisible();
  await expect(page.getByText("코드는 10분 동안, 10번까지 입력할 수 있어요.")).toBeVisible();
  await page.getByRole("textbox", { name: "이메일 인증 코드", exact: true }).fill("123456");
  await page.getByRole("button", { name: "인증 코드 확인", exact: true }).click();
  await page.getByRole("button", { name: "다음", exact: true }).click();

  await page.getByPlaceholder("my.surf").fill("slow.surfer");
  await expect(page.getByText("이미 쓰이고 있거나 잠시 쓸 수 없는 이름이에요.")).toBeVisible();
  await page.getByPlaceholder("my.surf").fill("mail.member");
  await expect(page.getByText("쓸 수 있는 이름이에요.")).toBeVisible();
  const [password, confirm] = [page.locator('input[autocomplete="new-password"]').nth(0), page.locator('input[autocomplete="new-password"]').nth(1)];
  await password.fill("short");
  await confirm.fill("short");
  await page.getByRole("button", { name: "다음", exact: true }).click();
  await expect(page.locator("form").getByRole("alert")).toContainText("10자 이상");
  await password.fill("long enough password");
  await confirm.fill("long enough password");
  await page.getByRole("button", { name: "다음", exact: true }).click();
  await page.getByRole("checkbox", { name: "필수 항목에 모두 동의해요" }).check();
  await page.getByRole("button", { name: /가입.*완료|시작하기/ }).click();
  await expect(page).toHaveURL("/");
});

test("account settings link another social account; an unlinked one can't sign in", async ({ page }) => {
  await page.goto("/login");
  await page.waitForFunction(() => !!window.__plasurfStore);
  await page.evaluate(() => window.__plasurfStore!.logout());
  await page.reload();
  // A social account no one linked yet goes on to sign up.
  await page.getByRole("button", { name: "네이버로 계속하기" }).click();
  await expect(page).toHaveURL(/\/signup/);

  // The mock takes a sign-in with an unlinked account for someone new in this
  // browser; start the demo person's visit afresh.
  await page.evaluate(() => { window.__plasurfStore!.reset(); window.__plasurfStore!.logout(); });
  await page.goto("/login");
  await page.getByRole("button", { name: "카카오로 계속하기" }).click();
  await expect(page).toHaveURL("/");
  await page.goto("/profile");
  await page.getByRole("button", { name: "프로필 설정", exact: true }).click();
  const settings = page.getByRole("dialog", { name: "설정", exact: true });
  await settings.getByRole("tab", { name: "계정 설정", exact: true }).click();
  const methods = settings.getByRole("region", { name: "로그인 수단" });
  await expect(methods.getByText("surfer@example.com")).toBeVisible();
  await methods.getByRole("listitem").filter({ hasText: "네이버" }).getByRole("button", { name: "연결하기" }).click();

  // Back in account settings, now linked.
  await expect(page).toHaveURL(/\/profile/);
  const again = page.getByRole("dialog", { name: "설정", exact: true }).getByRole("region", { name: "로그인 수단" });
  await expect(again.getByRole("listitem").filter({ hasText: "네이버" })).toContainText("연결됨");
});

test("a sign-up asks 만 14세 이상 before the email, keeps the answer nowhere, and asks again after a reload", async ({ page }) => {
  await page.goto("/login");
  await page.waitForFunction(() => !!window.__plasurfStore);
  await page.evaluate(() => window.__plasurfStore!.logout());
  await page.reload();
  // A social account no one linked yet: the sign-up opens on the age check.
  await page.getByRole("button", { name: "구글로 계속하기" }).click();
  await expect(page).toHaveURL("/signup");
  const age = page.getByRole("checkbox", { name: "만 14세 이상입니다", exact: true });
  await expect(age).not.toBeChecked();
  await expect(page.getByRole("button", { name: "계속하기", exact: true })).toBeDisabled();
  await expect(page.getByPlaceholder("surfer@example.com")).toHaveCount(0);

  const stored = () => page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }, document.cookie]));
  const before = await stored();
  const requests: string[] = [];
  page.on("request", (request) => requests.push(request.url()));
  await confirmAge(page);
  await expect(page.getByPlaceholder("surfer@example.com")).toBeVisible();
  // Nothing goes out (page prefetches aside) and nothing is kept.
  expect(requests.filter((url) => !url.includes("/_next/") && !url.includes("_rsc="))).toEqual([]);
  expect(await stored()).toBe(before);

  await page.reload();
  await expect(page.getByRole("checkbox", { name: "만 14세 이상입니다", exact: true })).not.toBeChecked();
  await expect(page.getByPlaceholder("surfer@example.com")).toHaveCount(0);
});
