import { startOverSamplePlaces } from "./map-helpers";
import { test, expect, devices } from "@playwright/test";
import { confirmAge } from "./signup-helpers";

test("profile settings preserve draft edits between tabs and keep logout inside account settings", async ({ page }) => {
  await page.goto("/profile");
  await expect(page.locator(".profile-page > .logout-button")).toHaveCount(0);
  await page.getByRole("button", { name: "프로필 설정", exact: true }).click();
  let dialog = page.getByRole("dialog", { name: "설정", exact: true });
  const profileTab = dialog.getByRole("tab", { name: "프로필 편집", exact: true });
  const accountTab = dialog.getByRole("tab", { name: "계정 설정", exact: true });
  await expect(profileTab).toHaveAttribute("aria-selected", "true");
  await dialog.getByPlaceholder("나를 부르는 이름").fill("설정에서 편집 중");
  await accountTab.click();
  await expect(dialog.getByRole("button", { name: "로그아웃", exact: true })).toBeVisible();
  await profileTab.click();
  await expect(dialog.getByPlaceholder("나를 부르는 이름")).toHaveValue("설정에서 편집 중");
  await profileTab.focus();
  await page.keyboard.press("ArrowRight");
  await expect(dialog.getByRole("tab", { name: "친한 친구", exact: true })).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("End");
  await expect(accountTab).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("ArrowRight");
  await expect(profileTab).toHaveAttribute("aria-selected", "true");
  await dialog.getByRole("button", { name: "취소", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await page.getByRole("button", { name: "프로필 설정", exact: true }).click();
  dialog = page.getByRole("dialog", { name: "설정", exact: true });
  await expect(dialog.getByPlaceholder("나를 부르는 이름")).toHaveValue("서퍼");
  await dialog.getByRole("tab", { name: "계정 설정", exact: true }).click();
  await dialog.getByRole("button", { name: "로그아웃", exact: true }).click();
  await dialog.getByRole("button", { name: "취소", exact: true }).click();
  await expect(dialog.getByText("로그아웃할까요?", { exact: true })).toHaveCount(0);
  await dialog.getByRole("button", { name: "로그아웃", exact: true }).click();
  await dialog.getByRole("button", { name: "로그아웃", exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
});

test("profile image filters match their collections and keep saved and recorded places distinct", async ({ page }) => {
  await page.goto("/profile");
  const filters = page.getByRole("group", { name: "내 장소 모아보기" });
  await expect(filters.getByRole("button")).toHaveCount(7);
  await expect(page.getByRole("tablist", { name: "프로필 장소 목록" })).toHaveCount(0);
  await expect(filters.getByRole("button", { name: "방문 미설정", exact: true }).locator("img"))
    .toHaveAttribute("src", "/brand/place-default.svg");
  // Prepare records in the mock store (records.update in lib/data).
  await page.waitForFunction(() => !!window.__plasurfStore);
  await page.evaluate(() => {
    window.__plasurfStore!.updatePlaceRecord("p1", { memo: "기록만 남긴 장소" });
    window.__plasurfStore!.updatePlaceRecord("p4", { saved: true });
  });
  await page.reload();
  const recordedOnly = page.getByRole("article", { name: "오후의 여백", exact: true });
  const savedOnly = page.getByRole("article", { name: "리틀 가든", exact: true });
  await expect(recordedOnly).toBeVisible();
  await expect(savedOnly).toBeVisible();
  for (const name of ["전체", "저장한 곳", "기록 남긴 곳", "가고 싶은 곳", "다녀온 곳", "방문 미설정", "나만 보기"]) {
    const filter = filters.getByRole("button", { name, exact: true });
    await filter.click();
    await expect(filter).toHaveAttribute("aria-pressed", "true");
    const cover = await page.locator(".profile-page .place-card img").first().getAttribute("src");
    await expect(filter.locator("img")).toHaveAttribute("src", cover!);
    if (name === "저장한 곳") {
      await expect(savedOnly).toBeVisible();
      await expect(recordedOnly).toHaveCount(0);
    } else if (name === "기록 남긴 곳") {
      await expect(recordedOnly).toBeVisible();
      await expect(savedOnly).toHaveCount(0);
    }
  }
  await filters.getByRole("button", { name: "전체", exact: true }).click();
  await page.getByRole("textbox", { name: "프로필의 장소 이름 검색" }).fill("오후");
  await expect(filters.getByRole("button", { name: "다녀온 곳", exact: true }).locator("img"))
    .toHaveAttribute("src", "/brand/place-default.svg");
  await expect(filters.getByRole("button", { name: "전체", exact: true }).locator("img"))
    .toHaveAttribute("src", "/images/cafe-1.jpg");
  await page.goto("/profile?view=recorded");
  await expect(filters.getByRole("button", { name: "기록 남긴 곳", exact: true }))
    .toHaveAttribute("aria-pressed", "true");
  await expect(recordedOnly).toBeVisible();
  await expect(savedOnly).toHaveCount(0);
});

test("profile connection lists keep unfollowed rows until close and open profile summaries", async ({ page }) => {
  await page.goto("/profile");
  await page.getByRole("button", { name: /^팔로워 .* 목록 보기$/ }).click();
  const followers = page.getByRole("dialog", { name: "팔로워", exact: true });
  await expect(followers.getByRole("listitem")).toHaveCount(20);
  await followers.getByRole("button", { name: "더 보기", exact: true }).click();
  await expect(followers.getByRole("listitem")).toHaveCount(24);
  await followers.getByRole("button", { name: "닫기", exact: true }).click();
  await page.getByRole("button", { name: /^팔로잉 .* 목록 보기$/ }).click();
  const following = page.getByRole("dialog", { name: "팔로잉", exact: true });
  await expect(following.getByRole("listitem")).toHaveCount(3);
  await following.getByRole("button", { name: "지윤 프로필 보기", exact: true }).click();
  const summary = page.getByRole("dialog", { name: "jiyoon.zip", exact: true });
  const photoTrigger = summary.getByRole("button", { name: "지윤 프로필 사진 보기", exact: true });
  await photoTrigger.click();
  const photoDialog = page.getByRole("dialog", { name: "프로필 사진", exact: true });
  await expect(photoDialog.getByRole("img", { name: "지윤 프로필 사진", exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(photoDialog).toHaveCount(0);
  await expect(summary).toBeVisible();
  await expect(photoTrigger).toBeFocused();
  await summary.getByRole("button", { name: "닫기", exact: true }).click();
  const unfollow = following.getByRole("button", { name: "jiyoon.zip 팔로우 해제", exact: true });
  const follow = following.getByRole("button", { name: "jiyoon.zip 팔로우", exact: true });
  // Newest follow first (API); the unfollowed row keeps its place until the list closes.
  const rows = following.getByRole("listitem");
  const place = (await rows.allTextContents()).findIndex((row) => row.includes("@jiyoon.zip"));
  await unfollow.click();
  await expect(follow).toBeEnabled();
  await expect(rows).toHaveCount(3);
  await expect(rows.nth(place)).toContainText("@jiyoon.zip");
  await follow.click();
  await expect(unfollow).toBeEnabled();
  await unfollow.click();
  await expect(follow).toBeEnabled();
  await following.getByRole("button", { name: "닫기", exact: true }).click();
  await expect(page.getByRole("button", { name: "팔로잉 2명 목록 보기", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "팔로잉 2명 목록 보기", exact: true }).click();
  await expect(following.getByRole("listitem")).toHaveCount(2);
  await expect(follow).toHaveCount(0);
  await following.getByRole("button", { name: "닫기", exact: true }).click();
  await page.getByRole("button", { name: /^팔로워 .* 목록 보기$/ }).click();
  await followers.getByRole("button", { name: "jiyoon.zip 팔로우", exact: true }).click();
  await expect(followers.getByRole("button", { name: "jiyoon.zip 팔로우 해제", exact: true })).toBeEnabled();
  await followers.getByRole("button", { name: "지윤 프로필 보기", exact: true }).click();
  await summary.getByRole("link", { name: "프로필 보기", exact: true }).click();
  await expect(page).toHaveURL(/\/profiles\/friend-1$/);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button", { name: /^팔로잉 .* 목록 보기$/ }).click();
  await expect(following.getByRole("listitem")).toHaveCount(20);
  await expect(following.getByRole("button", { name: /^slow\.surfer 팔로우/ })).toHaveCount(0);
  // Newest follow first: my own row may be on a later page.
  const mine = following.getByRole("link", { name: /slow\.surfer/ });
  const more = following.getByRole("button", { name: "더 보기", exact: true });
  while (!(await mine.count()) && (await more.count())) {
    const shown = await following.getByRole("listitem").count();
    await more.click();
    await expect(following.getByRole("listitem")).not.toHaveCount(shown);
  }
  await expect(following.getByRole("button", { name: /^slow\.surfer 팔로우/ })).toHaveCount(0);
  await mine.click();
  await expect(page).toHaveURL(/\/profile$/);
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("the shell search finds people by username and keeps place search available", async ({ page }) => {
  await page.goto("/");
  const openSearch = page.getByRole("button", { name: "검색", exact: true });
  await openSearch.click();
  const search = page.getByRole("dialog", { name: "검색", exact: true });
  const places = search.getByRole("button", { name: "장소", exact: true });
  const people = search.getByRole("button", { name: "프로필", exact: true });
  await expect(places).toHaveAttribute("aria-pressed", "true");
  const placeField = search.getByRole("textbox", { name: "장소 이름 검색", exact: true });
  await placeField.fill("오후");
  await people.click();
  const personField = search.getByRole("textbox", { name: "사용자명 검색", exact: true });
  const results = search.getByRole("list", { name: "프로필 검색 결과" });
  await personField.fill("surfer.0");
  await expect(results.getByRole("listitem")).toHaveCount(20);
  await search.getByRole("button", { name: "더 보기", exact: true }).click();
  await expect(results.getByRole("listitem")).toHaveCount(40);
  await personField.fill("@JIYOON");
  const match = results.getByRole("button", { name: "지윤 프로필 보기", exact: true });
  await expect(match).toContainText("@jiyoon.zip");
  await match.click();
  const preview = page.getByRole("dialog", { name: "jiyoon.zip", exact: true });
  await expect(preview.getByRole("link", { name: "프로필 보기", exact: true })).toHaveAttribute("href", "/profiles/friend-1");
  await preview.getByRole("button", { name: "닫기", exact: true }).click();
  await expect(personField).toHaveValue("@JIYOON");
  await expect(match).toBeVisible();
  await personField.fill("no-such-user");
  await expect(search.getByText("검색 결과가 없어요.", { exact: true })).toBeVisible();
  await places.click();
  await expect(placeField).toHaveValue("오후");
  await placeField.press("Enter");
  await expect(page).toHaveURL(/\/explore\?q=/);
  await expect(page.getByRole("article", { name: "오후의 여백", exact: true })).toBeVisible();
  await openSearch.click();
  await people.click();
  await personField.fill("slow.surfer");
  await results.getByRole("link", { name: /slow\.surfer/ }).click();
  await expect(page).toHaveURL(/\/profile$/);
  await expect(search).toHaveCount(0);
});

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
    page.getByRole("button", { name: "오후의 여백 내 기록 보기" }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("button", { name: "오후의 여백 내 기록 보기" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "오후의 여백 내 기록 보기" }).click();
  await expect(page.getByRole("dialog", { name: "내 기록", exact: true }))
    .toContainText("리팩토링 후에도 남는 장소 이야기");
  await expect(page.getByRole("dialog", { name: "내 기록", exact: true }))
    .toContainText("다음엔 창가 자리");
  await expect(page).toHaveURL(/\/profile$/);
  const placeInfo = page.getByRole("dialog", { name: "내 기록", exact: true })
    .getByRole("link", { name: "장소 정보 보기", exact: true });
  await expect(placeInfo).toHaveAttribute("href", "/places/p1");
  await placeInfo.click();
  await expect(page).toHaveURL(/\/places\/p1$/);
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("follow updates recommendation, profile summary and following feed together", async ({
  page,
}) => {
  await page.goto("/feed");
  await expect(page.locator(".home-tabs")).toHaveCount(0);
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
  const following = page.getByRole("button", { name: "hana.coffee 팔로잉", exact: true });
  const unfollow = page.getByRole("button", { name: "팔로우 해제", exact: true });
  await expect(following).toBeEnabled();
  await expect(unfollow).toBeHidden();
  await following.click();
  await expect(unfollow).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(unfollow).toBeHidden();
  await expect(following).toBeFocused();
  await page.goto("/feed");
  await expect(
    page.getByRole("heading", { name: "팔로우 추천", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "하나 프로필 보기", exact: true }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: /hana\.coffee/ }).first().click();
  const summary = page.getByRole("dialog");
  await summary.getByRole("button", { name: "hana.coffee 팔로잉", exact: true }).click();
  await summary.getByRole("button", { name: "팔로우 해제", exact: true }).click();
  await expect(
    summary.getByRole("button", { name: "hana.coffee 팔로우", exact: true }),
  ).toBeVisible();
  await summary.getByRole("button", { name: "닫기", exact: true }).click();
  await expect(
    page.locator(".feed-card-author").filter({ hasText: "hana.coffee" }),
  ).toHaveCount(0);
});

test("home opens on the map and switches to the following feed", async ({ page }) => {
  await page.goto("/");
  const navigation = page.getByRole("navigation", { name: "홈 보기" });
  const map = navigation.getByRole("link", { name: "지도", exact: true });
  const feed = navigation.getByRole("link", { name: "피드", exact: true });

  await expect(navigation.getByRole("link")).toHaveText(["지도", "피드"]);
  await expect(map).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("region", { name: "장소 지도" })).toBeVisible();
  await expect(page.locator(".feed-card")).toHaveCount(0);
  const mapNavigation = (await navigation.boundingBox())!;

  await feed.click();
  await expect(page).toHaveURL(/\/feed$/);
  await expect(feed).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("article", { name: "장소 리뷰", exact: true })).toHaveCount(8);
  await expect(page.getByRole("article", { name: "게시글", exact: true })).toHaveCount(3);
  await expect(page.locator(".feed-card").first()).toHaveAttribute("aria-label", "게시글");
  const textOnly = page.locator(".feed-card").filter({ hasText: "평일 오전이라 한산했어요." });
  await expect(textOnly).toHaveCount(1);
  await expect(textOnly.locator(".feed-card-photo")).toHaveCount(0);
  await expect(page.locator(".feed-card-photo")).toHaveCount(6);
  await expect(page.getByRole("heading", { name: "팔로우 추천", exact: true })).toBeVisible();
  // The menu stays in place between the two views.
  const feedNavigation = (await navigation.boundingBox())!;
  expect(feedNavigation.x).toBeCloseTo(mapNavigation.x, 0);
  expect(feedNavigation.width).toBeCloseTo(mapNavigation.width, 0);

  await map.click();
  await expect(page).toHaveURL(/\/$/);
  await expect(map).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("region", { name: "장소 지도" })).toBeVisible();
  // An old link to the map still opens it.
  await page.goto("/?view=map");
  await expect(map).toHaveAttribute("aria-current", "page");
});

test("an empty home map points to explore", async ({ page }) => {
  // Far from every seeded place (they are around Seongsu).
  await page.goto("/?at=35.1796,129.0756");
  const zoomOut = page.getByRole("button", { name: "지도 축소" });
  await expect(zoomOut.or(page.getByText("지도를 불러오지 못했어요."))).toBeVisible({ timeout: 15_000 });
  test.skip(!(await zoomOut.isVisible()), "Kakao Maps is not available here (key or allowed domain)");
  const empty = page.getByRole("status").filter({ hasText: "이 지역에는 표시할 장소가 없어요." });
  await expect(empty).toBeVisible();
  await expect(empty.getByRole("link", { name: "팔로우할 사람 찾기" })).toHaveAttribute("href", "/feed");
  await empty.getByRole("link", { name: "장소 탐색하기" }).click();
  await expect(page).toHaveURL(/\/explore$/);
});

test("an open place feed moves between the mobile screen and desktop map overlay", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/?placeFeed=p1");
  const screen = page.getByRole("main", { name: "장소 피드", exact: true });
  await expect(screen.getByRole("heading", { name: "오후의 여백" })).toBeVisible();
  await expect(screen.getByRole("article")).toHaveCount(2);
  await expect(screen.getByRole("article", { name: /의 게시글$/ })).toHaveCount(0);
  await expect(screen.getByRole("img", { name: /리뷰 사진 \d+$/ })).toHaveCount(1);
  await expect(page.getByRole("dialog", { name: "장소 피드" })).toHaveCount(0);
  await expect(page.getByRole("navigation", { name: "모바일 주요 메뉴" })).toHaveCount(0);

  await page.setViewportSize({ width: 1440, height: 1000 });
  const mapSection = page.getByRole("region", { name: "주변 지인의 장소", exact: true });
  const overlay = mapSection.getByRole("complementary", { name: "선택한 장소 피드", exact: true });
  await expect(screen).toHaveCount(0);
  await expect(mapSection).toBeVisible();
  await expect(overlay.getByRole("heading", { name: "오후의 여백" })).toBeVisible();
  await expect(overlay.getByRole("article")).toHaveCount(2);
  const map = mapSection.getByRole("region", { name: "장소 지도" });
  const mapBounds = (await map.boundingBox())!;
  const overlayBounds = (await overlay.boundingBox())!;
  expect(overlayBounds.x).toBeGreaterThan(mapBounds.x);
  expect(overlayBounds.x + overlayBounds.width).toBeLessThan(mapBounds.x + mapBounds.width);
  expect(overlayBounds.y).toBeGreaterThan(mapBounds.y);

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(overlay).toHaveCount(0);
  await expect(screen.getByRole("article")).toHaveCount(2);
  await screen.getByRole("button", { name: "지도로 돌아가기", exact: true }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(screen).toHaveCount(0);
  await expect(map).toBeVisible();
  await page.setViewportSize({ width: 1440, height: 1000 });
  expect((await map.boundingBox())?.width).toBeCloseTo(mapBounds.width, 0);
});

test("the place feed shows the place's posts in its own tab, kept in the address, without repeating the place", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/?placeFeed=p1");
  const overlay = page.getByRole("complementary", { name: "선택한 장소 피드", exact: true });
  const records = overlay.getByRole("tab", { name: "지인의 기록" });
  const postsTab = overlay.getByRole("tab", { name: "게시글" });
  await expect(records).toHaveAttribute("aria-selected", "true");
  const review = overlay.getByRole("article", { name: "@jiyoon.zip의 리뷰" });
  await expect(review.getByLabel("별점 4.5점")).toBeVisible();
  // The place is the pane's own: saved once at the top, never per entry.
  await expect(overlay.getByRole("button", { name: "장소 저장" })).toHaveCount(1);
  await expect(review.getByRole("link")).toHaveCount(0);

  await postsTab.click();
  await expect(page).toHaveURL(/[?&]feedTab=posts/);
  const post = overlay.getByRole("article", { name: "@jiyoon.zip의 게시글" });
  await expect(post).toContainText("책 한 권이랑 노트만 챙겨");
  await expect(overlay.getByRole("link", { name: "게시글 쓰기" })).toHaveAttribute("href", "/places/p1/posts/new");
  await expect(post.getByRole("img", { name: "@jiyoon.zip의 게시글 사진 1" })).toBeVisible();

  // Several photos: full width, swiped or stepped with the arrows.
  await page.evaluate(() => {
    const store = window.__plasurfStore as unknown as { db: { posts: object[] }; persist: () => void };
    const now = new Date().toISOString();
    store.db.posts.push({ id: "three-photos", profileId: "friend-2", placeId: "p1", text: "사진 세 장", photoIds: ["post-photo-seongsu", "photo-p1", "photo-p3"], createdAt: now, updatedAt: now, version: 1 });
    store.persist();
  });
  await page.reload();
  const photos = overlay.getByRole("group", { name: "@min.seoul의 게시글 사진" });
  await expect(photos.getByText("1 / 3")).toBeVisible();
  await photos.getByRole("button", { name: "다음 사진" }).click();
  await expect(photos.getByText("2 / 3")).toBeVisible();

  // The tab survives a reload and a width change.
  await page.reload();
  await expect(postsTab).toHaveAttribute("aria-selected", "true");
  await page.setViewportSize({ width: 390, height: 844 });
  const screen = page.getByRole("main", { name: "장소 피드", exact: true });
  await expect(screen.getByRole("tab", { name: "게시글" })).toHaveAttribute("aria-selected", "true");
  await screen.getByRole("tab", { name: "지인의 기록" }).click();
  await expect(page).not.toHaveURL(/feedTab=/);
});

test("every pin card opens the place feed: 피드 보기 where the main button is not 리뷰 보기", async ({ page }) => {
  await startOverSamplePlaces(page);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/");
  const zoomOut = page.getByRole("button", { name: "지도 축소" });
  await expect(zoomOut.or(page.getByText("지도를 불러오지 못했어요."))).toBeVisible({ timeout: 15_000 });
  test.skip(!(await zoomOut.isVisible()), "Kakao Maps is not available here (key or allowed domain)");
  await page.getByRole("button", { name: /, HOT/ }).first().click();
  const card = page.getByRole("article", { name: /미리보기$/ });
  await expect(card.getByRole("link", { name: "장소 보기" })).toHaveCount(0);
  await card.getByRole("button", { name: "피드 보기" }).click();
  await expect(page).toHaveURL(/[?&]placeFeed=p\d+/);
  await expect(page.getByRole("complementary", { name: "선택한 장소 피드" }).getByRole("tablist", { name: "장소 피드 보기" })).toBeVisible();
});

test("with a place feed open, another pin switches it on the same tab, and closing leaves that pin's card", async ({ page }) => {
  await startOverSamplePlaces(page);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/");
  const zoomOut = page.getByRole("button", { name: "지도 축소" });
  await expect(zoomOut.or(page.getByText("지도를 불러오지 못했어요."))).toBeVisible({ timeout: 15_000 });
  test.skip(!(await zoomOut.isVisible()), "Kakao Maps is not available here (key or allowed domain)");
  await page.getByRole("button", { name: /, NEW/ }).first().click();
  await page.getByRole("button", { name: /^리뷰( \d+개)? 보기$/ }).click();
  const overlay = page.getByRole("complementary", { name: "선택한 장소 피드" });
  await overlay.getByRole("tab", { name: "게시글" }).click();

  const hot = page.getByRole("button", { name: /, HOT/ }).first();
  const name = (await hot.getAttribute("aria-label"))!.split(",")[0];
  await hot.click();
  await expect(overlay.getByRole("heading", { name })).toBeVisible();
  await expect(overlay.getByRole("tab", { name: "게시글" })).toHaveAttribute("aria-selected", "true");
  const placeId = new URL(page.url()).searchParams.get("placeFeed")!;
  await overlay.getByRole("button", { name: "장소 피드 닫기" }).click();
  await expect(page).not.toHaveURL(/placeFeed=/);
  await expect(page).toHaveURL(new RegExp(`[?&]place=${placeId}`));
  await expect(page.getByRole("article", { name: `${name} 미리보기` })).toBeVisible();
});

test("narrower screens suggest people to follow above the feed; wide ones keep them in the side rail", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/feed");
  const row = page.getByRole("region", { name: "팔로우 추천" });
  await expect(row.getByRole("button", { name: "yujin.pages 팔로우" })).toBeVisible();
  // A private profile's follower count stays hidden.
  await expect(row.getByRole("listitem").filter({ hasText: "taeo.walks" })).not.toContainText("팔로워");
  await row.getByRole("button", { name: "yujin.pages 팔로우" }).click();
  await expect(page.getByText("팔로우했어요.")).toBeVisible();
  await expect(row.getByRole("button", { name: "yujin.pages 팔로우" })).toHaveCount(0);
  await row.getByRole("button", { name: /프로필 보기$/ }).first().click();
  await expect(page.getByRole("dialog").first()).toBeVisible();
  await page.keyboard.press("Escape");

  await page.setViewportSize({ width: 1440, height: 1000 });
  await expect(row).toBeHidden();
  await expect(page.getByRole("complementary", { name: "팔로우와 장소 추천" })).toBeVisible();
});

test("a place is chosen before publishing posts, and each place shows its own posts", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "새로 만들기", exact: true }).click();
  const menu = page.getByRole("dialog", { name: "새로 만들기", exact: true });
  await menu.getByRole("button", { name: "게시글 쓰기", exact: true }).click();
  const places = page.getByRole("dialog", { name: "게시글을 남길 장소", exact: true });
  await expect(places).toBeVisible();
  await expect(page.getByRole("heading", { name: "새 게시글", exact: true })).toHaveCount(0);
  await places.getByRole("textbox", { name: "장소 이름 검색" }).fill("오후");
  await places.getByRole("button", { name: "검색", exact: true }).click();
  await places.getByRole("button", { name: /오후의 여백/ }).click();
  await expect(page).toHaveURL(/\/places\/p1\/posts\/new$/);
  await expect(page.getByRole("heading", { name: "새 게시글", exact: true })).toBeVisible();
  await expect(page.getByText("오후의 여백", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "공유하기", exact: true })).toBeDisabled();

  await page.getByRole("button", { name: "사진 없이 글 쓰기" }).click();
  await page.getByRole("textbox", { name: "게시글 내용" }).fill("오후의 여백 첫 번째 게시글");
  await page.getByRole("button", { name: "공유하기", exact: true }).click();
  await expect(page).toHaveURL(/\/places\/p1\?tab=posts$/);
  const simple = page.getByRole("article", { name: "게시글", exact: true }).filter({ hasText: "오후의 여백 첫 번째 게시글" });
  await expect(simple).toBeVisible();
  await expect(simple.getByRole("link", { name: "오후의 여백 장소 정보 보기" })).toHaveAttribute("href", "/places/p1");

  await page.getByRole("link", { name: "게시글 쓰기", exact: true }).click();
  await page.getByRole("textbox", { name: "게시글 내용" }).fill("오후의 여백에서 보낸 하루");
  await page.getByLabel("게시글 사진 선택", { exact: true }).setInputFiles(["public/images/cafe-1.jpg", "public/images/books.jpg"]);
  await expect(page.getByRole("img", { name: "게시물 사진 1" })).toBeVisible();
  await page.getByRole("button", { name: "공유하기", exact: true }).click();
  const attached = page.getByRole("article", { name: "게시글", exact: true }).filter({ hasText: "오후의 여백에서 보낸 하루" });
  await expect(attached.getByRole("link", { name: "오후의 여백 장소 정보 보기" })).toHaveAttribute("href", "/places/p1");
  await attached.getByRole("button", { name: "다음 사진", exact: true }).click();
  await expect(attached.getByRole("img", { name: "게시글 사진 2", exact: true })).toBeVisible();
  await page.reload();
  await expect(simple).toBeVisible();
  await expect(attached).toBeVisible();
  await expect(page.getByRole("tabpanel").getByRole("article", { name: "게시글", exact: true })).toHaveCount(3);
  await expect(page.getByRole("link", { name: "리뷰 쓰기", exact: true })).toBeVisible();

  // The home feed shows the profiles I follow, not my own posts (scenario: 홈 피드).
  await page.getByRole("link", { name: "홈", exact: true }).click();
  await page.getByRole("navigation", { name: "홈 보기" }).getByRole("link", { name: "피드", exact: true }).click();
  const reviews = page.getByRole("article", { name: "장소 리뷰", exact: true });
  await expect(reviews).toHaveCount(8);
  await expect(reviews.first().getByTitle("장소 리뷰")).toBeVisible();
  await expect(reviews.first().getByText("장소 리뷰", { exact: true })).toHaveCount(0);
  await expect(simple).toHaveCount(0);
  await expect(attached).toHaveCount(0);
});

test("my post can be edited at the same place, shows 수정됨, and can be deleted", async ({ page }) => {
  await page.goto("/places/p1/posts/new");
  await page.getByRole("button", { name: "사진 없이 글 쓰기" }).click();
  await page.getByRole("textbox", { name: "게시글 내용" }).fill("고치기 전 게시글");
  await page.getByRole("button", { name: "공유하기", exact: true }).click();
  await expect(page).toHaveURL(/\/places\/p1\?tab=posts$/);
  const mine = page.getByRole("article", { name: "게시글", exact: true }).filter({ hasText: "고치기 전 게시글" });
  await expect(mine.getByText("수정됨")).toHaveCount(0);

  await mine.getByRole("button", { name: "내 게시글 메뉴", exact: true }).click();
  const menu = page.getByRole("dialog", { name: "게시글 메뉴", exact: true });
  await expect(menu.getByRole("button", { name: "게시글 신고" })).toHaveCount(0);
  await menu.getByRole("link", { name: "수정", exact: true }).click();
  await expect(page).toHaveURL(/\/places\/p1\/posts\/[^/]+\/edit$/);
  await expect(page.getByRole("heading", { name: "게시글 수정", exact: true })).toBeVisible();
  // The place is fixed: shown, not chosen.
  await expect(page.getByText("오후의 여백", { exact: true })).toBeVisible();
  const caption = page.getByRole("textbox", { name: "게시글 내용" });
  await expect(caption).toHaveValue("고치기 전 게시글");
  await caption.fill("고친 게시글");
  await page.getByRole("button", { name: "저장", exact: true }).click();
  await expect(page).toHaveURL(/\/places\/p1\?tab=posts$/);
  const edited = page.getByRole("article", { name: "게시글", exact: true }).filter({ hasText: "고친 게시글" });
  await expect(edited.getByText("수정됨")).toBeVisible();
  await page.reload();
  await expect(edited.getByText("수정됨")).toBeVisible();

  await edited.getByRole("button", { name: "내 게시글 메뉴", exact: true }).click();
  await page.getByRole("dialog", { name: "게시글 메뉴", exact: true }).getByRole("button", { name: "삭제", exact: true }).click();
  const confirm = page.getByRole("dialog", { name: "게시글을 삭제할까요?", exact: true });
  await confirm.getByRole("button", { name: "삭제", exact: true }).click();
  await expect(confirm).toHaveCount(0);
  await expect(edited).toHaveCount(0);
});

test("profile photo preview, cancel and persisted save keep the centered design", async ({
  page,
}) => {
  await page.goto("/profile");
  await page.getByRole("button", { name: "프로필 설정", exact: true }).click();
  let dialog = page.getByRole("dialog", { name: "설정", exact: true });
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
  await expect(page.getByRole("heading", { name: "테스트 서퍼", exact: true })).toBeVisible();
  const image = page.locator(".profile-header .avatar img");
  await expect(image).toHaveAttribute("src", /^data:image\/jpeg;base64,/);
  const src = await image.getAttribute("src");
  await page.reload();
  await expect(image).toHaveAttribute("src", src!);
  const photoTrigger = page.getByRole("button", { name: "테스트 서퍼 프로필 사진 보기", exact: true });
  await photoTrigger.click();
  const photoDialog = page.getByRole("dialog", { name: "프로필 사진", exact: true });
  await expect(photoDialog.getByRole("img", { name: "테스트 서퍼 프로필 사진", exact: true })).toHaveAttribute("src", src!);
  await expect(photoDialog.getByRole("img", { name: "테스트 서퍼 프로필 사진", exact: true })).toHaveCSS("object-fit", "contain");
  await page.keyboard.press("Escape");
  await expect(photoDialog).toHaveCount(0);
  await expect(photoTrigger).toBeFocused();
  await page.getByRole("button", { name: "프로필 설정", exact: true }).click();
  dialog = page.getByRole("dialog", { name: "설정", exact: true });
  await dialog.getByRole("button", { name: "사진 삭제", exact: true }).click();
  await dialog.getByRole("button", { name: "취소", exact: true }).click();
  await expect(image).toHaveAttribute("src", src!);
});

test("signup replaces cached demo data with an empty new account", async ({
  page,
}) => {
  await page.goto("/profile");
  await expect(
    page.getByRole("button", { name: "파운드 서울 내 기록 보기" }),
  ).toBeVisible();
  // A new person finishes social sign-in (the Mock panel's "새 사람으로 가입 시작").
  await page.evaluate(() => window.__plasurfStore!.startNewSignup());
  await page.goto("/signup");
  await confirmAge(page);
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
    page.getByText("아직 모아둔 장소가 없어요", { exact: true }),
  ).toBeVisible();
  await expect(page.locator(".place-card")).toHaveCount(0);
});

test("both profile card grids share default metadata and desktop hover behavior", async ({
  page,
}) => {
  for (const path of ["/profile", "/profiles/friend-1"]) {
    await page.goto(path);
    const card = page.locator(".profile-page .place-card").first();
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
  baseURL,
}) => {
  const context = await browser.newContext({
    ...devices["iPhone 13"],
    baseURL,
  });
  const page = await context.newPage();
  try {
    await page.goto("/profile");
    await expect(
      page.locator(".profile-page .place-card-body").first(),
    ).toHaveCSS("opacity", "1");
    await page.getByRole("button", { name: "검색", exact: true }).click();
    const search = page.getByRole("dialog", { name: "검색", exact: true });
    await search.getByRole("button", { name: "프로필", exact: true }).click();
    await search.getByRole("textbox", { name: "사용자명 검색", exact: true }).fill("soom.days");
    await expect(search.getByRole("button", { name: "soom.days 프로필 보기", exact: true })).toBeVisible();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "닫기", exact: true })
      .click();
    await page.getByRole("button", { name: "새로 만들기", exact: true }).click();
    await page.getByRole("dialog", { name: "새로 만들기", exact: true })
      .getByRole("button", { name: "장소 리뷰 쓰기", exact: true }).click();
    await expect(
      page.getByRole("dialog", { name: "어느 장소의 이야기를 남길까요?" }),
    ).toBeVisible();
  } finally {
    await context.close();
  }
});

test("record collection failures do not hide the shell or the place, and related failures remain local", async ({ page }) => {
  // Make the record lists and friends' reviews fail (lib/data/mock.ts).
  await page.addInitScript(() => {
    const failure = { code: "UNAVAILABLE", message: "목록을 잠시 불러올 수 없어요." };
    window.__plasurfFailures = { "records.mine": failure, "records.friendsReviews": failure };
  });
  await page.goto("/places/p1");
  await expect(page.getByRole("heading", { name: "오후의 여백", exact: true })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "주요 메뉴", exact: true })).toBeVisible();
  await page.getByRole("tab", { name: /^지인의 리뷰/ }).click();
  await expect(page.getByRole("tabpanel").getByRole("alert")).toContainText("목록을 잠시 불러올 수 없어요.");
  await expect(page.getByRole("heading", { name: "오후의 여백", exact: true })).toBeVisible();
});

test("private profiles take follow requests, and blocking hides a profile until unblocked in settings", async ({ page }) => {
  await page.goto("/profiles/suggested-taeo");
  await expect(page.getByRole("heading", { name: "비공개 프로필이에요" })).toBeVisible();
  await page.getByRole("button", { name: "taeo.walks 팔로우", exact: true }).click();
  await page.getByRole("button", { name: "taeo.walks 요청됨", exact: true }).click();
  await page.getByRole("button", { name: "요청 취소", exact: true }).click();
  await expect(page.getByRole("button", { name: "taeo.walks 팔로우", exact: true })).toBeVisible();

  await page.goto("/profiles/friend-1");
  await page.getByRole("button", { name: "jiyoon.zip 팔로잉", exact: true }).click();
  await page.getByRole("button", { name: "친한 친구로 지정", exact: true }).click();
  await expect(page.getByLabel("친한 친구", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "@jiyoon.zip 더 보기", exact: true }).click();
  await page.getByRole("button", { name: "차단하기", exact: true }).click();
  await page.getByRole("button", { name: "차단", exact: true }).click();
  await expect(page.getByRole("heading", { name: "차단한 프로필이에요" })).toBeVisible();
  await expect(page.getByRole("button", { name: /jiyoon\.zip 팔로/ })).toHaveCount(0);

  await page.goto("/profile");
  await page.getByRole("button", { name: "프로필 설정", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "설정", exact: true });
  await dialog.getByRole("tab", { name: "차단 관리", exact: true }).click();
  await dialog.getByRole("button", { name: "차단 해제", exact: true }).click();
  await page.getByRole("dialog", { name: "차단 해제", exact: true }).getByRole("button", { name: "차단 해제", exact: true }).click();
  await expect(dialog.getByText("차단한 사람이 없어요.")).toBeVisible();
  await page.goto("/profiles/friend-1");
  // Unblocking restores neither the follow nor the close friend designation.
  await expect(page.getByRole("button", { name: "jiyoon.zip 팔로우", exact: true })).toBeVisible();
});

test("guests browse explore and a place's public page, and login brings them back", async ({ page }) => {
  await page.goto("/login");
  // Log out in the in-browser mock store (accounts.logout in lib/data).
  await page.waitForFunction(() => !!window.__plasurfStore);
  await page.evaluate(() => window.__plasurfStore!.logout());
  await page.goto("/explore");
  // Guests get no recommendations (API: 추천 장소): browsing starts with the categories.
  await expect(page.getByRole("heading", { name: "유형별로 둘러보기" })).toBeVisible();
  await expect(page.getByRole("heading", { name: /인기 장소|많이 모은 장소/ })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "지인이 저장한 곳" })).toHaveCount(0);
  await page.goto("/explore?q=뚝섬");
  await expect(page.getByRole("heading", { name: /뚝섬 피크닉 마당/ })).toContainText("휴업");

  await page.goto("/places/p1");
  await expect(page.getByRole("heading", { name: "오후의 여백", level: 1 })).toBeVisible();
  await expect(page.locator(".place-saved-count")).toHaveCount(0);
  await expect(page.getByRole("tab")).toHaveCount(0);
  await page.getByRole("button", { name: "장소 저장" }).click();
  const prompt = page.getByRole("dialog", { name: "로그인이 필요해요" });
  await expect(prompt.getByText("로그인하고 장소를 저장할까요?")).toBeVisible();
  await prompt.getByRole("link", { name: "로그인" }).click();
  await page.getByRole("button", { name: /카카오로/ }).click();
  await expect(page).toHaveURL(/\/places\/p1$/);
  await expect(page.getByRole("tab", { name: /지인의 리뷰/ })).toBeVisible();
});

test("authors see their own restricted review and profile with the restriction status", async ({ page }) => {
  await page.goto("/places/p1");
  await page.waitForFunction(() => !!window.__plasurfStore);
  await page.evaluate(() => {
    const store = window.__plasurfStore!;
    store.updatePlaceRecord("p1", { representativeReview: { rating: 4, text: "제한될 리뷰" }, expectedReview: null });
    store.setRestriction({ kind: "review", placeId: "p1" }, true);
    store.setRestriction({ kind: "profile" }, true);
  });
  await page.reload();
  const summary = page.getByRole("button", { name: "내 리뷰 전체 보기" });
  await expect(summary.getByText("노출 제한", { exact: true })).toBeVisible();
  await summary.click();
  await expect(page.getByRole("dialog").getByText(/이 리뷰는 다른 회원에게 보이지 않아요/)).toBeVisible();
  await page.goto("/profile");
  await expect(page.getByText(/내 프로필이 다른 회원에게 보이지 않아요/)).toBeVisible();
});

test("notifications stay unread until one is opened, and the bell counts them", async ({ page }) => {
  await page.goto("/");
  const bell = page.getByRole("button", { name: /^알림/ }).first();
  await expect(bell).toHaveAccessibleName(/읽지 않은 알림 2개/);
  await bell.click();
  const panel = page.getByRole("dialog", { name: "알림" });
  await expect(panel.getByText("(읽지 않음)")).toHaveCount(2);
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
  await expect(bell).toHaveAccessibleName(/읽지 않은 알림 2개/);
  await bell.click();
  await panel.getByRole("link", { name: /나를 팔로우하기 시작했어요/ }).click();
  await expect(page).toHaveURL(/\/profiles\//);
  await expect(bell).toHaveAccessibleName(/읽지 않은 알림 1개/);
  // The read is saved, not only shown.
  await page.waitForFunction(() => window.__plasurfStore!.notifications().unreadCount === 1);
  await page.reload();
  await expect(bell).toHaveAccessibleName(/읽지 않은 알림 1개/);
});

test("friends' reviews on a place can be reported", async ({ page }) => {
  await page.goto("/places/p1");
  await page.getByRole("tab", { name: /지인의 리뷰/ }).click();
  await page.getByRole("button", { name: /님의 리뷰 신고$/ }).first().click();
  const dialog = page.getByRole("dialog", { name: /신고/ });
  await expect(dialog.getByText(/오후의 여백 리뷰/)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
});
