import { test, expect, devices } from "@playwright/test";

test("place save, memo and review stay consistent across detail, profile and reload", async ({
  page,
}) => {
  await page.goto("/places/p1");
  await page.getByRole("button", { name: "장소 저장", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "장소 저장 해제", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "메모 남기기", exact: true }).click();
  const memo = page.getByRole("dialog");
  await memo.locator("textarea").fill("다음엔 창가 자리");
  await memo.getByRole("button", { name: "저장", exact: true }).click();
  await expect(memo).not.toBeVisible();
  await expect(
    page.getByText("다음엔 창가 자리", { exact: true }),
  ).toBeVisible();
  await page.goto("/places/p1/review");
  await page.getByRole("button", { name: "사진 없이 글 쓰기" }).click();
  await page
    .getByPlaceholder("이곳에서의 이야기를 남겨보세요…")
    .fill("리팩토링 후에도 남는 장소 이야기");
  await page.getByRole("button", { name: "공유하기", exact: true }).click();
  await expect(page).toHaveURL(/\/places\/p1\?tab=my/);
  await expect(
    page.getByRole("button", { name: "내 리뷰 전체 보기" }),
  ).toContainText("리팩토링 후에도 남는 장소 이야기");
  await expect(
    page.getByText("다음엔 창가 자리", { exact: true }),
  ).toBeVisible();
  await page.goto("/profile");
  await expect(
    page.getByRole("link", { name: "오후의 여백 상세 보기" }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("link", { name: "오후의 여백 상세 보기" }),
  ).toBeVisible();
});

test("follow updates recommendation, profile summary and following feed together", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "하나 프로필 보기", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("link", { name: "프로필 보기", exact: true })
    .click();
  await expect(page).toHaveURL(/\/profiles\/suggested-hana/);
  await page
    .getByRole("button", { name: "hana.coffee 팔로우", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "hana.coffee 팔로우 해제", exact: true }),
  ).toBeVisible();
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "팔로우 추천", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "하나 프로필 보기", exact: true }),
  ).toHaveCount(0);
  await page.goto("/feed");
  await page.getByRole("button", { name: /hana\.coffee.*11월/ }).click();
  const summary = page.getByRole("dialog");
  await summary
    .getByRole("button", { name: "hana.coffee 팔로우 해제", exact: true })
    .click();
  await expect(
    summary.getByRole("button", { name: "hana.coffee 팔로우", exact: true }),
  ).toBeVisible();
  await summary.getByRole("button", { name: "닫기", exact: true }).click();
  await expect(
    page.locator(".ig-post-author").filter({ hasText: "hana.coffee" }),
  ).toHaveCount(0);
});

test("profile photo preview, cancel and persisted save keep the centered design", async ({
  page,
}) => {
  await page.goto("/profile");
  await page.getByRole("button", { name: "프로필 편집", exact: true }).click();
  let dialog = page.getByRole("dialog", { name: "프로필 편집" });
  const trigger = dialog.getByRole("button", {
    name: "프로필 사진 변경",
    exact: true,
  });
  await expect(trigger).toHaveCSS("width", "160px");
  await expect(trigger.locator(".avatar")).toHaveCSS("width", "160px");
  const chosen = page.waitForEvent("filechooser");
  await trigger.click();
  const chooser = await chosen;
  await chooser.setFiles({
    name: "avatar.png",
    mimeType: "image/png",
    buffer: Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a2ioAAAAASUVORK5CYII=",
      "base64",
    ),
  });
  await expect(trigger.locator("img")).toBeVisible();
  await dialog.getByPlaceholder("나를 부르는 이름").fill("테스트 서퍼");
  await dialog
    .getByRole("button", { name: "변경 사항 저장", exact: true })
    .click();
  await expect(dialog).not.toBeVisible();
  await expect(page.locator(".ig-profile-description > strong")).toHaveText(
    "테스트 서퍼",
  );
  const image = page.locator(".ig-profile-header .avatar img");
  await expect(image).toHaveAttribute("src", /^data:image\/jpeg;base64,/);
  const src = await image.getAttribute("src");
  await page.reload();
  await expect(image).toHaveAttribute("src", src!);
  await page.getByRole("button", { name: "프로필 편집", exact: true }).click();
  dialog = page.getByRole("dialog", { name: "프로필 편집" });
  await dialog.getByRole("button", { name: "사진 삭제", exact: true }).click();
  await dialog.getByRole("button", { name: "취소", exact: true }).click();
  await expect(image).toHaveAttribute("src", src!);
});

test("signup replaces cached demo data with an empty new account", async ({
  page,
}) => {
  await page.goto("/profile");
  await expect(
    page.getByRole("link", { name: "파운드 서울 상세 보기" }),
  ).toBeVisible();
  await page.goto("/login");
  await page
    .getByRole("button", { name: "새 계정 가입 체험", exact: true })
    .click();
  await expect(page).toHaveURL(/\/signup/);
  await page.getByPlaceholder("surfer@example.com").fill("new@example.com");
  await page
    .getByRole("button", { name: "인증 코드 받기", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "이메일 인증 코드", exact: true })
    .fill("123456");
  await page
    .getByRole("button", { name: "인증 코드 확인", exact: true })
    .click();
  await page.getByRole("button", { name: "다음", exact: true }).click();
  await page.getByPlaceholder("my.surf").fill("fresh.surfer");
  await page.getByRole("button", { name: "다음", exact: true }).click();
  await page
    .getByRole("checkbox", { name: "필수 항목에 모두 동의해요" })
    .check();
  await page.getByRole("button", { name: /가입.*완료|시작하기/ }).click();
  await expect(page).toHaveURL("/");
  await page.goto("/profile");
  await expect(
    page.getByRole("heading", { name: "fresh.surfer", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("아직 저장한 장소가 없어요", { exact: true }),
  ).toBeVisible();
  await expect(page.locator(".place-card")).toHaveCount(0);
});

test("both profile card grids share default metadata and desktop hover behavior", async ({
  page,
}) => {
  for (const path of ["/profile", "/profiles/friend-1"]) {
    await page.goto(path);
    const card = page.locator(".ig-profile .place-card").first();
    const metadata = card.locator(".place-card-body");
    await page.mouse.move(0, 0);
    await expect(metadata).toHaveCSS("opacity", "1");
    await card.hover();
    await expect(metadata).toHaveCSS("opacity", "0");
    await page.mouse.move(0, 0);
    await expect(metadata).toHaveCSS("opacity", "1");
  }
});

test("mobile keeps profile information visible and shell tools open correctly", async ({
  browser,
}) => {
  const context = await browser.newContext({
    ...devices["iPhone 13"],
    baseURL: "http://127.0.0.1:3010",
  });
  const page = await context.newPage();
  try {
    await page.goto("/profile");
    await expect(
      page.locator(".ig-profile .place-card-body").first(),
    ).toHaveCSS("opacity", "1");
    await page.getByRole("button", { name: "장소 검색", exact: true }).click();
    await expect(
      page.getByRole("dialog", { name: "검색", exact: true }),
    ).toBeVisible();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "닫기", exact: true })
      .click();
    await page.getByRole("button", { name: "리뷰 쓰기", exact: true }).click();
    await expect(
      page.getByRole("dialog", { name: "어느 장소의 이야기를 남길까요?" }),
    ).toBeVisible();
  } finally {
    await context.close();
  }
});
