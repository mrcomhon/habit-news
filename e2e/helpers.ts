import { expect, type Page } from "@playwright/test";

/** News links lead to real sites; tests never leave localhost. */
export async function blockExternalRequests(page: Page) {
  await page.context().route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (route) => route.abort());
}

/** Fresh start: empty localStorage, page loaded and hydrated. */
export async function openFreshPage(page: Page) {
  await blockExternalRequests(page);
  await page.goto("/");
  await page.evaluate(() => window.localStorage.clear());
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
}

export async function fillDemo(page: Page) {
  await page.getByRole("button", { name: "Заполнить примером" }).click();
  await expect(page.getByTestId("habit-card")).toHaveCount(4);
}

/** Switches the «Адаптация» panel to a section: «Веса», «Журнал», «Привычки», «Данные». */
export async function openAdaptationSection(page: Page, name: string) {
  const panel = page.getByRole("complementary", { name: "Адаптация" });
  await panel.getByRole("button", { name: new RegExp(`^${name}`) }).click();
  return panel;
}

export async function categoryWeight(page: Page, category: string): Promise<number> {
  const panel = page.getByRole("complementary", { name: "Адаптация" });
  const text = await panel
    .getByTestId(`weight-category-${category}`)
    .getByTestId("weight-value")
    .textContent();
  return Number(text);
}
