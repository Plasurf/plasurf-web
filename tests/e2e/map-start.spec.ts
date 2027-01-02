import { test, expect, type Page } from "@playwright/test";
import { mapLoaded, startOverSamplePlaces } from "./map-helpers";

// Where maps start (plasurf-docs #154): the home map at Seoul City Hall, level 5,
// unless this tab kept a view; the search map at the link's place, else this
// tab's home map view, else City Hall, searching what is then in view.

const savedCamera = (page: Page) =>
  page.evaluate(() => JSON.parse(sessionStorage.getItem("plasurf.homeMap.camera") ?? "null") as
    { position: { latitude: number; longitude: number }; level: number } | null);

/** Sample places named 성수 are all in Seongsu: none near City Hall or in Busan. */
const SEARCH_MAP = `/explore?q=${encodeURIComponent("성수")}&display=map`;
const nothingHere = (page: Page) => page.getByText("이 지역에는 ‘성수’와 일치하는 장소가 없어요.", { exact: false });
const searching = (page: Page) => page.getByText("‘성수’ 찾는 중…");

test("a new home map opens at Seoul City Hall, level 5", async ({ page }) => {
  await page.goto("/");
  await mapLoaded(page, test.skip);
  await expect.poll(async () => (await savedCamera(page))?.level).toBe(5);
  const { position } = (await savedCamera(page))!;
  expect(position.latitude).toBeCloseTo(37.5666, 3);
  expect(position.longitude).toBeCloseTo(126.9784, 3);
});

test("the search map starts at City Hall without a home map view, and searches only what is in view", async ({ page }) => {
  await page.goto(SEARCH_MAP);
  await mapLoaded(page, test.skip);
  await expect(nothingHere(page)).toBeVisible();
  // Everywhere is one step away.
  await page.getByRole("button", { name: /전체 지역에서 찾기/ }).first().click();
  await expect(nothingHere(page)).toHaveCount(0);
});

test("the search map takes this tab's home map view, and a link's place comes first", async ({ page }) => {
  await startOverSamplePlaces(page);
  await page.goto(SEARCH_MAP);
  await mapLoaded(page, test.skip);
  await expect(searching(page)).toHaveCount(0);
  await expect(nothingHere(page)).toHaveCount(0);

  // A link's place wins over the home map view: far from every sample place named 성수.
  await page.goto(`${SEARCH_MAP}&at=35.1796,129.0756`);
  await mapLoaded(page, test.skip);
  await expect(nothingHere(page)).toBeVisible();
});
