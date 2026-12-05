import { test, expect } from "@playwright/test";

// Several profiles on one account (policy: 여러 프로필 사용, 개별 프로필 삭제).

test("make a second profile, switch between them, set the default and delete one", async ({ page }) => {
  await page.goto("/profile");
  await page.getByRole("button", { name: "프로필 전환" }).click();
  let switcher = page.getByRole("dialog", { name: "프로필 전환" });
  await expect(switcher.getByText("@slow.surfer · 기본 프로필")).toBeVisible();
  await switcher.getByRole("button", { name: "새 프로필 만들기" }).click();

  const create = page.getByRole("dialog", { name: "새 프로필 만들기" });
  await create.getByPlaceholder("my.other.surf").fill("slow.surfer");
  await expect(create.getByText("이미 쓰이고 있거나 잠시 쓸 수 없는 이름이에요.")).toBeVisible();
  await create.getByPlaceholder("my.other.surf").fill("weekend.surfer");
  await expect(create.getByText("쓸 수 있는 이름이에요.")).toBeVisible();
  await create.getByPlaceholder("어떻게 불러 드릴까요?").fill("주말 서퍼");
  await create.getByRole("button", { name: "만들기" }).click();

  // The tab now acts as the new, empty profile.
  await expect(page.getByText("@weekend.surfer 프로필로 전환했어요.")).toBeVisible();
  await expect(page.getByText("weekend.surfer").first()).toBeVisible();

  await page.getByRole("button", { name: "프로필 전환" }).click();
  switcher = page.getByRole("dialog", { name: "프로필 전환" });
  await switcher.getByRole("button", { name: /slow\.surfer/ }).click();
  await expect(page.getByText("@slow.surfer 프로필로 전환했어요.")).toBeVisible();

  // Settings: make the new one the default, then delete it (the default moves back).
  await page.getByRole("button", { name: "프로필 설정", exact: true }).click();
  const settings = page.getByRole("dialog", { name: "설정", exact: true });
  await settings.getByRole("tab", { name: "계정 설정", exact: true }).click();
  const mine = settings.getByRole("region", { name: "내 프로필" });
  await mine.getByRole("listitem").filter({ hasText: "weekend.surfer" }).getByRole("button", { name: "기본으로" }).click();
  await expect(mine.getByRole("listitem").filter({ hasText: "weekend.surfer" })).toContainText("기본 프로필");

  await mine.getByRole("listitem").filter({ hasText: "weekend.surfer" }).getByRole("button", { name: "삭제" }).click();
  const remove = page.getByRole("dialog", { name: "@weekend.surfer 프로필을 삭제할까요?" });
  await expect(remove.getByRole("radio", { name: /slow\.surfer/ })).toBeChecked();
  await remove.getByRole("button", { name: "인증 코드 받기" }).click();
  await remove.getByRole("textbox", { name: "인증 코드" }).fill("123456");
  await remove.getByRole("button", { name: "프로필 삭제" }).click();
  await expect(page.getByText("@weekend.surfer 프로필을 삭제했어요.")).toBeVisible();
  await expect(mine.getByRole("listitem")).toHaveCount(1);
  await expect(mine.getByRole("listitem").first()).toContainText("기본 프로필");
});
