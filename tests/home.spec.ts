import { expect, test } from "@playwright/test"

for (const [path, locale] of [
  ["/about", "en"],
  ["/id/about", "id"],
  ["/nl/about", "nl"]
] as const) {
  test(`${path} renders its document language`, async ({ page }) => {
    await page.goto(path)
    await expect(page.locator("html")).toHaveAttribute("lang", locale)
  })
}

for (const [path, locale] of [
  ["/missing-test-page", "en"],
  ["/id/missing-test-page", "id"],
  ["/nl/missing-test-page", "nl"]
] as const) {
  test(`${path} keeps its language on a 404`, async ({ page }) => {
    const response = await page.goto(path)
    expect(response?.status()).toBe(404)
    await expect(page.locator("html")).toHaveAttribute("lang", locale)
  })
}

test("has title", async ({ page }) => {
  await page.goto("/")

  // Expect a title "to contain" a substring.
  await expect(page).toHaveTitle(/Salim Silver/)
})

test("catalog link navigation", async ({ page }) => {
  await page.goto("/")

  // Click the catalog link.
  await page.getByRole("link", { name: "Catalog" }).first().click()

  // Expects page to have a heading with the name of Catalog.
  await expect(page.getByRole("heading", { name: /Catalog/ })).toBeVisible()
})
