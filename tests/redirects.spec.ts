import { expect, test } from "@playwright/test"

test.describe("legacy redirects", () => {
  for (const locale of ["id", "nl"]) {
    test(`preserves ${locale} and other query parameters for shared products`, async ({
      request
    }) => {
      const response = await request.get(
        `/${locale}/catalog?jewelry=triangle-monarch-1768810408463&source=share`,
        { maxRedirects: 0 }
      )
      expect(response.status()).toBe(308)
      const destination = new URL(response.headers().location, response.url())
      expect(destination.pathname).toBe(
        `/${locale}/product/triangle-monarch-1768810408463`
      )
      expect(destination.searchParams.get("source")).toBe("share")
      expect(destination.searchParams.has("jewelry")).toBe(false)
    })
  }

  test("unknown shared products leave the catalogue accessible", async ({
    request
  }) => {
    const response = await request.get(
      "/id/catalog?jewelry=missing-product-xyz",
      { maxRedirects: 0 }
    )
    expect(response.status()).toBe(200)
  })

  test("ambiguous shared product parameters keep the catalogue available", async ({ request }) => {
    const response = await request.get(
      "/id/catalog?jewelry=triangle-monarch-1768810408463&jewelry=other",
      { maxRedirects: 0 }
    )
    expect(response.status()).toBe(200)
  })

  test("shared collection links retain their locale", async ({ request }) => {
    const response = await request.get(
      "/nl/collections/earrings?jewelry=triangle-monarch-1768810408463",
      { maxRedirects: 0 }
    )
    expect(response.status()).toBe(308)
    expect(new URL(response.headers().location, response.url()).pathname).toBe(
      "/nl/product/triangle-monarch-1768810408463"
    )
  })

  for (const source of ["/product-catalog", "/product-catalog/"]) {
    test(`${source} permanently redirects to /catalog`, async ({ request }) => {
      let target = source

      for (
        let redirects = 0;
        redirects < 2 && target !== "/catalog";
        redirects++
      ) {
        const response = await request.get(target, { maxRedirects: 0 })
        expect(response.status()).toBe(308)

        const location = response.headers().location
        expect(location).toBeTruthy()
        target = new URL(location!, response.url()).pathname
      }

      expect(target).toBe("/catalog")
    })
  }
})
