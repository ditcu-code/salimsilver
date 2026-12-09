import { expect, test } from "@playwright/test"
import sharp from "sharp"

test("opengraph image is accessible and has correct content type", async ({
  request
}) => {
  const response = await request.get("/opengraph-image")

  // Verify status is 200 OK
  expect(response.status()).toBe(200)

  // Verify content type is image/jpeg
  const contentType = response.headers()["content-type"]
  expect(contentType).toBe("image/jpeg")

  // Verify content length is greater than 0
  const body = await response.body()
  expect(body.length).toBeGreaterThan(0)
})

for (const metal of ["gold", "silver"]) {
  test(`${metal} price image remains a valid JPEG on repeated requests`, async ({
    request
  }) => {
    for (let i = 0; i < 2; i++) {
      const response = await request.get(`/api/og/${metal}-price`)
      expect(response.status()).toBe(200)
      expect(response.headers()["content-type"]).toContain("image/jpeg")
      const body = await response.body()
      expect(body.length).toBeGreaterThan(1000)
      expect(body.subarray(0, 2).toString("hex")).toBe("ffd8")
      const metadata = await sharp(body).metadata()
      expect(metadata.format).toBe("jpeg")
      expect(metadata.width).toBe(1200)
      expect(metadata.height).toBe(630)
    }
  })
}

test("links page keeps its inherited social metadata", async ({ page }) => {
  await page.goto("/links")
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
    "content",
    "Salim Silver | Handcrafted Javanese Jewelry"
  )
  await expect(page.locator('meta[property="og:description"]')).toHaveAttribute(
    "content",
    "Discover the elegance of handcrafted silver jewelry from Kotagede, Yogyakarta. Rings, necklaces, and bracelets made with tradition and passion."
  )
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
    "content",
    "https://salimsilver.com/links/opengraph-image"
  )
})
