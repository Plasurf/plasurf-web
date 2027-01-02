import { test, expect, type Page } from "@playwright/test";

// 현재 위치 이용 (plasurf-docs #148): a map asks for no location when it opens;
// 현재 위치로 이동 offers guests login, and asks members for the location terms
// in effect before the browser is asked. Account settings withdraw it.

declare global {
  interface Window {
    __geolocationCalls?: number;
  }
}

/** The browser's location, counted: every call answers at once with Seoul City Hall. */
async function stubGeolocation(page: Page) {
  await page.addInitScript(() => {
    window.__geolocationCalls = 0;
    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: {
        getCurrentPosition(success: PositionCallback) {
          window.__geolocationCalls = (window.__geolocationCalls ?? 0) + 1;
          success({ coords: { latitude: 37.5665, longitude: 126.978 } } as GeolocationPosition);
        },
      },
    });
  });
}

const geolocationCalls = (page: Page) => page.evaluate(() => window.__geolocationCalls ?? 0);

/**
 * Opens the home map (members) or a search on the map (guests' only map);
 * skips where Kakao Maps can't load (key or allowed address).
 */
async function openMap(page: Page, path = "/") {
  await page.goto(path);
  const zoomOut = page.getByRole("button", { name: "지도 축소" });
  await expect(zoomOut.or(page.getByText("지도를 불러오지 못했어요."))).toBeVisible({ timeout: 15_000 });
  test.skip(!(await zoomOut.isVisible()), "Kakao Maps is not available here (key or allowed domain)");
}

const locate = (page: Page) => page.getByRole("button", { name: "현재 위치로 이동" }).click();

test("a guest's map asks for no location, and 현재 위치로 이동 offers login", async ({ page }) => {
  await stubGeolocation(page);
  await page.goto("/login");
  await page.waitForFunction(() => !!window.__plasurfStore);
  await page.evaluate(() => window.__plasurfStore!.logout());
  await openMap(page, `/explore?q=${encodeURIComponent("카페")}&display=map`);
  await locate(page);
  await expect(page.getByRole("dialog", { name: "로그인이 필요해요" })).toBeVisible();
  expect(await geolocationCalls(page)).toBe(0);
});

test("a member consents before the location is asked, and asks again after withdrawing in settings", async ({ page }) => {
  await stubGeolocation(page);
  await openMap(page);
  expect(await geolocationCalls(page), "opening the map asks nothing").toBe(0);

  await locate(page);
  const dialog = page.getByRole("dialog", { name: "위치정보 이용 동의" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText("위치정보 이용약관 · 2026-11 버전")).toBeVisible();
  await expect(dialog.getByRole("region", { name: "위치정보 이용약관 원문" })).toContainText("위치정보의 이용");
  expect(await geolocationCalls(page), "not before consenting").toBe(0);

  // Declining keeps the map as it was.
  await dialog.getByRole("button", { name: "동의하지 않음" }).click();
  await expect(dialog).toBeHidden();
  expect(await geolocationCalls(page)).toBe(0);

  await locate(page);
  await dialog.getByRole("button", { name: "동의하고 현재 위치 보기" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("img", { name: "현재 위치" })).toBeVisible();
  expect(await geolocationCalls(page)).toBe(1);

  // Consented: the next time goes straight to the browser.
  await locate(page);
  await expect.poll(() => geolocationCalls(page)).toBe(2);
  await expect(dialog).toBeHidden();

  await page.goto("/profile");
  await page.getByRole("button", { name: "프로필 설정", exact: true }).click();
  const settings = page.getByRole("dialog", { name: "설정", exact: true });
  await settings.getByRole("tab", { name: "계정 설정", exact: true }).click();
  const section = settings.getByRole("region", { name: "위치정보 이용" });
  await expect(section.getByText("2026-11 버전에 동의함")).toBeVisible();
  await section.getByRole("button", { name: "동의 철회" }).click();
  await expect(section.getByText("동의하지 않음")).toBeVisible();
  // A view the device location led to isn't reopened: the tab's home map view is gone.
  expect(await page.evaluate(() => sessionStorage.getItem("plasurf.homeMap.camera"))).toBeNull();

  await openMap(page);
  await locate(page);
  await expect(dialog).toBeVisible();
  expect(await geolocationCalls(page), "a new page load counts from zero").toBe(0);
});

test("terms changed while the dialog was open: the new text is shown and consented to", async ({ page }) => {
  await stubGeolocation(page);
  await openMap(page);
  await locate(page);
  const dialog = page.getByRole("dialog", { name: "위치정보 이용 동의" });
  await expect(dialog.getByText("위치정보 이용약관 · 2026-11 버전")).toBeVisible();
  await page.evaluate(() => window.__plasurfStore!.setLocationTerms("2027-01"));
  await dialog.getByRole("button", { name: "동의하고 현재 위치 보기" }).click();
  await expect(dialog.getByRole("alert")).toHaveText("약관이 바뀌었어요. 바뀐 내용을 확인하고 다시 동의해 주세요.");
  await expect(dialog.getByText("위치정보 이용약관 · 2027-01 버전")).toBeVisible();
  expect(await geolocationCalls(page)).toBe(0);
  await dialog.getByRole("button", { name: "동의하고 현재 위치 보기" }).click();
  await expect(dialog).toBeHidden();
  expect(await geolocationCalls(page)).toBe(1);
});

test("no location terms in effect: the map says so and keeps going", async ({ page }) => {
  await stubGeolocation(page);
  await openMap(page);
  await page.evaluate(() => window.__plasurfStore!.setLocationTerms(null));
  await locate(page);
  const notice = page.getByRole("dialog", { name: "현재 위치를 쓸 수 없어요" });
  await expect(notice).toBeVisible();
  await notice.getByRole("button", { name: "확인" }).click();
  await expect(notice).toBeHidden();
  expect(await geolocationCalls(page)).toBe(0);
});
