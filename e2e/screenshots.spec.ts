// `npm run screenshots` — saves the main screens to docs/screenshots/.

import { expect, test, type Page } from "@playwright/test";
import { fillDemo, openAdaptationSection, openFreshPage } from "./helpers";

const DIR = "docs/screenshots";

/** A few actions so weights, the log and «Почему здесь» have something to show. */
async function makeSomeSignals(page: Page) {
  const cards = page.getByTestId("news-card");
  await expect(cards.first()).toBeVisible();

  for (let i = 0; i < 2; i++) {
    const popup = page.waitForEvent("popup");
    await cards.nth(1).getByRole("link", { name: "Открыть", exact: true }).click();
    await (await popup).close();
  }
  await cards.nth(2).getByRole("button", { name: "Сохранить", exact: true }).click();
  await cards.last().getByRole("button", { name: "Не интересно" }).click();
  await page.getByTestId("habit-card").first().getByRole("button", { name: "Сделал" }).click();
}

async function hideToasts(page: Page) {
  await page.addStyleTag({ content: "[data-testid='toast'] { display: none !important; }" });
}

test.describe("screenshots", () => {
  test("desktop", async ({ page }) => {
    // Tall enough to show the calendar under the habits.
    await page.setViewportSize({ width: 1440, height: 1640 });
    await openFreshPage(page);
    await fillDemo(page);
    await makeSomeSignals(page);
    await hideToasts(page);
    await page.getByTestId("why-here").first().locator("summary").click();
    await page.mouse.move(0, 0);

    await page.screenshot({ path: `${DIR}/01-main-light.png` });

    await page.getByRole("button", { name: "Тёмная тема" }).click();
    await page.screenshot({ path: `${DIR}/02-main-dark.png` });
    await page.getByRole("button", { name: "Светлая тема" }).click();

    const today = await page.evaluate(() => {
      const d = new Date();
      const pad = (n: number) => String(n).padStart(2, "0");
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    });
    await page.locator(`[data-testid="calendar-day"][data-date="${today}"]`).click();
    await expect(page.locator("dialog[open]")).toBeVisible();
    await page.screenshot({ path: `${DIR}/03-day-panel.png` });
    await page.keyboard.press("Escape");

    await openAdaptationSection(page, "Журнал");
    const panel = page.getByRole("complementary", { name: "Адаптация" });
    await panel.screenshot({ path: `${DIR}/04-adaptation-log.png` });
  });

  test("mobile", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openFreshPage(page);
    await fillDemo(page);
    await hideToasts(page);
    await page.screenshot({ path: `${DIR}/05-mobile-today.png` });

    await page.getByRole("navigation", { name: "Разделы" }).getByRole("button", { name: "Новости" }).click();
    await expect(page.getByTestId("news-card").first()).toBeVisible();
    await page.screenshot({ path: `${DIR}/06-mobile-news.png` });
  });
});
