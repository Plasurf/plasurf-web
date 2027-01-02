import { startOverSamplePlaces } from "./map-helpers";
import { test, expect, type Page } from "@playwright/test";
import { confirmAge } from "./signup-helpers";

// Flows changed in recent pull requests (#36, #42, #45, #54, #61), kept here
// so a later change can't quietly undo them.

async function signedOut(page: Page) {
  await page.goto("/login");
  await page.waitForFunction(() => !!window.__plasurfStore);
  await page.evaluate(() => window.__plasurfStore!.logout());
  await page.reload();
}

/** Google sign-in with an account no one linked yet: the sign-up opens. */
async function startSocialSignUp(page: Page) {
  await page.getByRole("button", { name: "구글로 계속하기" }).click();
  await expect(page).toHaveURL(/\/signup$/);
  await confirmAge(page);
}

/** From the sign-up's first step, through to its step `upTo` (2 or 3). */
async function signUpSteps(page: Page, username: string, upTo: 2 | 3) {
  await page.getByRole("textbox", { name: "이메일 주소", exact: true }).fill(`${username}@example.com`);
  await page.getByRole("button", { name: "인증 코드 받기", exact: true }).click();
  await page.getByRole("textbox", { name: "이메일 인증 코드", exact: true }).fill("123456");
  await page.getByRole("button", { name: "인증 코드 확인", exact: true }).click();
  await page.getByRole("button", { name: "다음", exact: true }).click();
  await expect(page).toHaveURL(/\/signup\?step=2$/);
  if (upTo === 2) return;
  await page.getByPlaceholder("my.surf").fill(username);
  await expect(page.getByText("쓸 수 있는 이름이에요.")).toBeVisible();
  await page.getByRole("button", { name: "다음", exact: true }).click();
  await expect(page).toHaveURL(/\/signup\?step=3$/);
}

const stepHeading = (page: Page, name: string) => page.getByRole("heading", { name, exact: true });

test("sign-up steps live in the address: Back, Forward and 이전 move between them", async ({ page }) => {
  await signedOut(page);
  await startSocialSignUp(page);
  await signUpSteps(page, "steps.back", 3);
  await expect(stepHeading(page, "마지막으로 확인해 주세요.")).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/signup\?step=2$/);
  await expect(stepHeading(page, "어떤 이름으로 만날까요?")).toBeVisible();
  // The typed username stays while moving between steps.
  await expect(page.getByPlaceholder("my.surf")).toHaveValue("steps.back");
  await page.goBack();
  await expect(page).toHaveURL(/\/signup$/);
  await expect(stepHeading(page, "이메일을 알려 주세요.")).toBeVisible();
  await page.goForward();
  await expect(page).toHaveURL(/\/signup\?step=2$/);
  await page.getByRole("button", { name: "다음", exact: true }).click();
  await expect(page).toHaveURL(/\/signup\?step=3$/);
  await page.getByRole("button", { name: "이전", exact: true }).click();
  await expect(page).toHaveURL(/\/signup\?step=2$/);

  // A spent attempt (Back to the provider and on again) goes on with the open sign-up.
  await page.goto("/auth/oauth/result?provider=google&result=restartRequired");
  await expect(page).toHaveURL(/\/signup$/);
  // A later step's address without its earlier steps goes back.
  await page.goto("/signup?step=3");
  await expect(page).toHaveURL(/\/signup\?step=2$/);
});

test("a sign-up left half way still browses public pages, and finishing it returns to the place", async ({ page }) => {
  await signedOut(page);
  await page.goto("/places/p3");
  await page.getByRole("link", { name: "로그인", exact: true }).first().click();
  await expect(page).toHaveURL(/\/login$/);
  await startSocialSignUp(page);

  await page.goto("/explore");
  await expect(page.getByRole("heading", { name: "장소 탐색" })).toBeVisible();
  await page.goto("/places/p1");
  await expect(page.getByRole("heading", { name: /오후의 여백/ })).toBeVisible();
  await page.goto("/profile");
  await expect(page).toHaveURL(/\/signup$/);
  // A new visit to the screen asks again.
  await confirmAge(page);

  await signUpSteps(page, "back.to.place", 3);
  await page.getByRole("checkbox", { name: "필수 항목에 모두 동의해요" }).check();
  await page.getByRole("button", { name: /가입.*완료|시작하기/ }).click();
  await expect(page).toHaveURL(/\/places\/p3$/);
  // Signed in now: the login page moves on instead of asking again.
  await page.goto("/login");
  await expect(page).not.toHaveURL(/\/login$/);
});

test("the home map keeps its view and card across a place's page, and its feed across widths", async ({ page }) => {
  await startOverSamplePlaces(page);
  const camera = () => page.evaluate(() => JSON.parse(sessionStorage.getItem("plasurf.homeMap.camera") ?? "null") as { level: number } | null);
  await page.goto("/");
  const zoomOut = page.getByRole("button", { name: "지도 축소" });
  // Kakao Maps loads only with a key allowed for this address (not in CI by default).
  await expect(zoomOut.or(page.getByText("지도를 불러오지 못했어요."))).toBeVisible({ timeout: 15_000 });
  test.skip(!(await zoomOut.isVisible()), "Kakao Maps is not available here (key or allowed domain)");
  await zoomOut.click();
  await expect.poll(async () => (await camera())?.level).toBeGreaterThan(0);
  const level = (await camera())!.level;

  // A NEW pin (a friend's recent review): its card opens the friends' reviews.
  const pin = page.getByRole("button", { name: /, NEW/ }).first();
  const name = (await pin.getAttribute("aria-label"))!.split(",")[0];
  await pin.click();
  await expect(page).toHaveURL(/[?&]place=p\d+/);
  const placeId = new URL(page.url()).searchParams.get("place")!;
  const card = page.getByRole("link", { name, exact: true });
  await card.click();
  await expect(page).toHaveURL(new RegExp(`/places/${placeId}$`));
  await page.goBack();
  await expect(page).toHaveURL(new RegExp(`[?&]place=${placeId}`));
  await expect(card).toBeVisible();
  expect((await camera())!.level).toBe(level);

  // The open feed lives in the address on every width.
  await page.getByRole("button", { name: /^리뷰( \d+개)? 보기$/ }).click();
  await expect(page).toHaveURL(new RegExp(`[?&]placeFeed=${placeId}`));
  await expect(page.getByRole("complementary", { name: "선택한 장소 피드" })).toBeVisible();
  const beforeResize = await page.evaluate(() => sessionStorage.getItem("plasurf.homeMap.camera"));
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page).toHaveURL(new RegExp(`[?&]placeFeed=${placeId}`));
  await expect(page.getByRole("heading", { name: new RegExp(name) }).first()).toBeVisible();
  await page.setViewportSize({ width: 1440, height: 1000 });
  await expect(page.getByRole("complementary", { name: "선택한 장소 피드" })).toBeVisible();
  // A width change lays the map out again: that is not a view to keep.
  expect(await page.evaluate(() => sessionStorage.getItem("plasurf.homeMap.camera"))).toBe(beforeResize);
  // Back closes the feed and leaves the card.
  await page.goBack();
  await expect(page).not.toHaveURL(/placeFeed=/);
  await expect(card).toBeVisible();
  // A view the user changes after the resize is kept again.
  await zoomOut.click();
  await expect.poll(async () => (await camera())?.level).toBe(level + 1);
});

test("a zoom made before the home map's pins arrive is kept when they do", async ({ page }) => {
  await startOverSamplePlaces(page);
  const camera = () => page.evaluate(() => sessionStorage.getItem("plasurf.homeMap.camera"));
  await page.goto("/");
  await page.waitForFunction(() => !!window.__plasurfStore);
  // Slow answers: the map is ready well before its pins.
  await page.evaluate(() => window.__plasurfStore!.setLatency(1500));
  await page.goto("/");
  const zoomOut = page.getByRole("button", { name: "지도 축소" });
  await expect(zoomOut.or(page.getByText("지도를 불러오지 못했어요."))).toBeVisible({ timeout: 15_000 });
  test.skip(!(await zoomOut.isVisible()), "Kakao Maps is not available here (key or allowed domain)");
  await expect(page.getByRole("button", { name: /, NEW/ })).toHaveCount(0);
  // Two levels out: farther than a fit to the first pins would choose.
  await zoomOut.click();
  await zoomOut.click();
  await expect.poll(async () => (JSON.parse((await camera()) ?? "null") as { level: number } | null)?.level).toBeGreaterThanOrEqual(5);
  const chosen = await camera();
  // The pins arrive; the view the user chose stays.
  await expect(page.getByRole("button", { name: /, NEW/ }).first()).toBeVisible({ timeout: 10_000 });
  await page.waitForTimeout(1000);
  expect(await camera()).toBe(chosen);
});

test("the home map's pin selection ends once its place is off screen; a pan that keeps it leaves the card", async ({ page }) => {
  await startOverSamplePlaces(page);
  await page.goto("/");
  const zoomOut = page.getByRole("button", { name: "지도 축소" });
  await expect(zoomOut.or(page.getByText("지도를 불러오지 못했어요."))).toBeVisible({ timeout: 15_000 });
  test.skip(!(await zoomOut.isVisible()), "Kakao Maps is not available here (key or allowed domain)");
  const pin = page.getByRole("button", { name: /, NEW/ }).first();
  await pin.click();
  await expect(page).toHaveURL(/[?&]place=p\d+/);
  const map = page.getByRole("region", { name: "장소 지도" });
  const box = (await map.boundingBox())!;
  const drag = async (dx: number) => {
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + dx, box.y + box.height / 2, { steps: 8 });
    await page.mouse.up();
  };
  // A small pan: the place is still on screen, so the card stays.
  await drag(30);
  await page.waitForTimeout(1500);
  await expect(page).toHaveURL(/[?&]place=p\d+/);
  // Far away: once the new area has loaded, the selection ends.
  for (let i = 0; i < 4; i += 1) await drag(-box.width * 0.9);
  await expect(page).not.toHaveURL(/[?&]place=/, { timeout: 10_000 });
});

test("editors go back where they were opened: closing a review editor does not reopen it on Back", async ({ page }) => {
  await page.goto("/explore");
  await page.goto("/places/p14");
  await page.getByRole("link", { name: "리뷰 쓰기" }).first().click();
  await expect(page).toHaveURL(/\/places\/p14\/review$/);
  await page.getByRole("button", { name: /작성을 닫고/ }).click();
  await expect(page).toHaveURL(/\/places\/p14$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/explore$/);

  // A post edited from the place's posts tab saves back to that tab.
  await page.evaluate(() => window.__plasurfStore!.createPost({ placeId: "p1", text: "고칠 글", photoIds: [], attemptKey: "e2e-edit" }));
  await page.goto("/places/p1");
  await page.getByRole("tab", { name: /게시글/ }).click();
  await expect(page).toHaveURL(/\/places\/p1\?tab=posts$/);
  await page.getByRole("button", { name: "내 게시글 메뉴" }).first().click();
  await page.getByRole("link", { name: "수정" }).first().click();
  await expect(page).toHaveURL(/\/edit$/);
  await page.getByLabel("게시글 내용").fill("고친 글");
  await page.getByRole("button", { name: "저장", exact: true }).click();
  await expect(page).toHaveURL(/\/places\/p1\?tab=posts$/);
  await expect(page.getByRole("tab", { name: /게시글/ })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByText("고친 글")).toBeVisible();
});

test("a writing key whose post is gone says so, keeps the text, and the next try uses a new key", async ({ page }) => {
  await page.goto("/places/p1/posts/new");
  await page.waitForFunction(() => !!window.__plasurfStore);
  await page.evaluate(() => {
    const store = window.__plasurfStore!;
    const keys: string[] = [];
    (window as unknown as { __keys: string[] }).__keys = keys;
    const create = store.createPost.bind(store);
    let first = true;
    // The first attempt's post is made, deleted before the answer, and the same key comes back.
    store.createPost = (input) => {
      keys.push(input.attemptKey);
      if (first) {
        first = false;
        store.deletePost(create(input).post.id);
      }
      return create(input);
    };
  });
  const text = page.getByLabel("게시글 내용");
  await text.fill("다시 올릴 글");
  await page.getByRole("button", { name: "공유하기" }).click();
  await expect(page.getByText("이미 올라간 뒤 삭제된 글이에요.")).toBeVisible();
  await expect(text).toHaveValue("다시 올릴 글");
  await page.getByRole("button", { name: "공유하기" }).click();
  await expect(page).toHaveURL(/\/places\/p1\?tab=posts$/);
  const keys = await page.evaluate(() => (window as unknown as { __keys: string[] }).__keys);
  // One key per attempt the screen made: the second is new.
  expect(keys).toHaveLength(2);
  expect(keys[1]).not.toBe(keys[0]);
});

test("a cursor the API refuses (INVALID_CURSOR) reloads the list from its first page", async ({ page }) => {
  await page.goto("/profile");
  await page.getByRole("button", { name: /^팔로워 .* 목록 보기$/ }).click();
  const followers = page.getByRole("dialog", { name: "팔로워", exact: true });
  await expect(followers.getByRole("listitem")).toHaveCount(20);
  // The next page's request is refused once, as when the list changed under its cursor.
  await page.evaluate(() => {
    let used = false;
    Object.defineProperty(window, "__plasurfFailures", {
      configurable: true,
      get: () => {
        if (used) return undefined;
        used = true;
        return { "profiles.connections": { code: "INVALID_CURSOR", message: "목록을 다시 불러와 주세요.", kind: "invalid" } };
      },
    });
  });
  await followers.getByRole("button", { name: "더 보기", exact: true }).click();
  // Read again from the first page: no error, and the rest still comes with 더 보기.
  await expect(followers.getByRole("listitem")).toHaveCount(20);
  await expect(followers.getByRole("alert")).toHaveCount(0);
  await followers.getByRole("button", { name: "더 보기", exact: true }).click();
  await expect(followers.getByRole("listitem")).toHaveCount(24);
});

test("addresses: lists show one line without the 시·도, a detail unfolds the lot-number address and shows 방문 안내", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/explore?q=신사 와인");
  const card = page.getByRole("link", { name: /신사 와인 셀러/ });
  await expect(card).toContainText("강남구 압구정로10길 5");
  await expect(card).not.toContainText("서울특별시");

  await page.goto("/places/p18");
  const road = page.getByRole("button", { name: "서울특별시 강남구 압구정로10길 5" });
  await expect(road).toBeVisible();
  const lot = page.getByRole("button", { name: /지번 서울특별시 강남구 신사동 535-12/ });
  await expect(lot).toBeHidden();
  const unfold = page.getByRole("button", { name: "지번주소 보기" });
  await unfold.click();
  await expect(unfold).toHaveAttribute("aria-expanded", "true");
  await lot.click();
  await expect(page.getByText("주소를 복사했어요.")).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("서울특별시 강남구 신사동 535-12");
  const guide = page.locator(".place-visit-guide");
  await expect(guide.getByRole("heading", { name: "방문 안내" })).toBeVisible();
  // Its line break stays (innerText follows the CSS white-space).
  expect(await guide.locator("p").innerText()).toBe("지하 1층\n건물 왼쪽 계단으로 내려오세요");

  // Neither address nor area: 주소 정보 없음 and nothing to copy.
  await page.goto("/places/p17");
  await expect(page.getByText("주소 정보 없음").first()).toBeVisible();
  await expect(page.getByRole("button", { name: /주소 정보 없음/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "지번주소 보기" })).toHaveCount(0);
});
