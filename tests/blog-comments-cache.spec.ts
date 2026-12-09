import { loadEnvConfig } from "@next/env"
import { expect, test } from "@playwright/test"
import { execFileSync } from "node:child_process"
import { randomUUID } from "node:crypto"

loadEnvConfig(process.cwd())
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const isLocal =
  supabaseUrl &&
  ["localhost", "127.0.0.1"].includes(new URL(supabaseUrl).hostname)
const postSlug =
  "benarkah-budaya-kerajinan-perak-kotagede-dimulai-sejak-senopati"

test("a new comment refreshes cached articles in all three locales", async ({
  page,
  browser,
  baseURL
}) => {
  const localWeb =
    baseURL && ["localhost", "127.0.0.1"].includes(new URL(baseURL).hostname)
  test.skip(
    process.env.RUN_LOCAL_DB_TESTS !== "1" || !isLocal || !localWeb,
    "Requires explicit local web and Supabase test setup"
  )
  const text = `cache-regression-${randomUUID()}`
  const context = await browser.newContext()
  const indonesian = await context.newPage()
  const dutch = await context.newPage()
  try {
    await indonesian.goto(`/id/blog/${postSlug}`)
    await dutch.goto(`/nl/blog/${postSlug}`)
    await expect(indonesian.getByText(text)).toHaveCount(0)
    await page.goto(`/blog/${postSlug}`)
    await page.getByLabel("Name", { exact: true }).fill("Cache regression test")
    await page.getByLabel("Comment", { exact: true }).fill(text)
    await page.getByRole("button", { name: "Post Comment" }).click()
    await expect(
      page.getByText("Comment added successfully!", { exact: true })
    ).toBeVisible({ timeout: 20000 })
    await expect(page.getByText(text)).toBeVisible()
    await Promise.all([indonesian.reload(), dutch.reload()])
    await expect(indonesian.getByText(text)).toBeVisible()
    await expect(dutch.getByText(text)).toBeVisible()
  } finally {
    execFileSync(
      "docker",
      [
        "exec",
        "supabase_db_salimsilver.com",
        "psql",
        "-U",
        "postgres",
        "-v",
        "ON_ERROR_STOP=1",
        "-c",
        `DELETE FROM public.blog_comments WHERE content = '${text}' AND guest_name = 'Cache regression test'`
      ],
      { stdio: "ignore" }
    )
    if (process.env.REVALIDATION_SECRET) {
      const url = new URL("/api/revalidate", baseURL!)
      url.searchParams.set("tag", "posts")
      url.searchParams.set("secret", process.env.REVALIDATION_SECRET)
      await fetch(url, { method: "POST" })
    }
    await context.close()
  }
})
