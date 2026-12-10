import { expect, test } from "@playwright/test";
import {
  categoryWeight,
  fillDemo,
  openAdaptationSection,
  openFreshPage,
} from "./helpers";

test("main scenario: demo → habit → news signals → adaptation → reset", async ({ page }) => {
  await openFreshPage(page);

  // 1. Empty screen offers the demo.
  await fillDemo(page);
  await expect(page.getByTestId("today-progress")).toContainText("0 из 4");

  // 2. Mark a habit as done.
  await page.getByTestId("habit-card").first().getByRole("button", { name: "Сделал" }).click();
  await expect(page.getByTestId("today-progress")).toContainText("1 из 4");

  // 3. Sample news is shown honestly.
  await expect(page.getByTestId("sample-banner")).toBeVisible();
  const firstCard = page.getByTestId("news-card").first();
  await expect(firstCard).toBeVisible();
  const category = (await firstCard.getAttribute("data-category"))!;

  // 4. «Открыть» raises the category weight and writes the log.
  await openAdaptationSection(page, "Веса");
  expect(await categoryWeight(page, category)).toBe(1);

  const popup = page.waitForEvent("popup");
  await firstCard.getByRole("link", { name: "Открыть", exact: true }).click();
  await (await popup).close();

  await expect(page.getByTestId("toast").last()).toContainText("повышен");
  await expect
    .poll(() => categoryWeight(page, category))
    .toBeCloseTo(1.15, 2);

  let panel = await openAdaptationSection(page, "Журнал");
  await expect(panel.getByTestId("log-entry").first()).toContainText("открыли новость");

  // 5. «Не интересно» lowers the weight and hides the news.
  const target = page.getByTestId("news-card").first();
  const targetId = (await target.getAttribute("data-news-id"))!;
  const targetCategory = (await target.getAttribute("data-category"))!;
  await openAdaptationSection(page, "Веса");
  const before = await categoryWeight(page, targetCategory);

  await target.getByRole("button", { name: "Не интересно" }).click();

  await expect(page.locator(`[data-news-id="${targetId}"]`)).toHaveCount(0);
  await expect.poll(() => categoryWeight(page, targetCategory)).toBeLessThan(before);
  panel = await openAdaptationSection(page, "Журнал");
  await expect(panel.getByTestId("log-entry").first()).toContainText("Не интересно");

  // 6. «Сбросить адаптацию» brings every weight back to 1.00; data stays.
  panel = await openAdaptationSection(page, "Данные");
  await panel.getByRole("button", { name: "Сбросить адаптацию" }).click();
  await openAdaptationSection(page, "Веса");
  expect(await categoryWeight(page, category)).toBe(1);
  expect(await categoryWeight(page, targetCategory)).toBe(1);
  await expect(page.getByTestId("habit-card")).toHaveCount(4);
  await expect(page.getByTestId("today-progress")).toContainText("1 из 4");
});

test("state survives a reload", async ({ page }) => {
  await openFreshPage(page);
  await fillDemo(page);
  await page.getByTestId("habit-card").first().getByRole("button", { name: "Сделал" }).click();
  await page.reload();
  await expect(page.getByTestId("habit-card")).toHaveCount(4);
  await expect(page.getByTestId("today-progress")).toContainText("1 из 4");
});
