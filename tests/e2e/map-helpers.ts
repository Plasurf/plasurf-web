import { expect, type Page } from "@playwright/test";

/** The sample places' area (Seongsu); new maps open at Seoul City Hall, away from them. */
export const SAMPLE_VIEW = { position: { latitude: 37.5445, longitude: 127.045 }, level: 5 };

/**
 * Starts the home map over the sample places, as if this tab had last looked
 * there: set before each page load unless the tab already keeps a view, so
 * tests of keeping the view still see their own.
 */
export async function startOverSamplePlaces(page: Page) {
  await page.addInitScript((view) => {
    if (!sessionStorage.getItem("plasurf.homeMap.camera")) sessionStorage.setItem("plasurf.homeMap.camera", JSON.stringify(view));
  }, SAMPLE_VIEW);
}

/** Skips where Kakao Maps can't load (key or allowed address); else waits for it. */
export async function mapLoaded(page: Page, skip: (condition: boolean, reason: string) => void) {
  const zoomOut = page.getByRole("button", { name: "지도 축소" });
  await expect(zoomOut.or(page.getByText("지도를 불러오지 못했어요."))).toBeVisible({ timeout: 15_000 });
  skip(!(await zoomOut.isVisible()), "Kakao Maps is not available here (key or allowed domain)");
}
