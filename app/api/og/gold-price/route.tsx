import { getGoldPriceSummary } from "@/lib/gold-price"
import { generateOgImage } from "@/lib/og-generator"
import { unstable_cache } from "next/cache"

export const runtime = "nodejs"

// Encode the JPEG as a string so Next's JSON-backed cache preserves it.
const getCachedOgImageBuffer = unstable_cache(
  async (formattedPrice: string, date: string) => {
    const response = await generateOgImage(
      `Harga Emas Hari Ini: ${formattedPrice} per gram`,
      `Update Terbaru ${date}. Cek detail harga emas murni hari ini di Salim Silver.`
    )
    return Buffer.from(await response.arrayBuffer()).toString("base64")
  },
  ["gold-price-og-image"],
  {
    tags: ["gold-price"],
    revalidate: 3600 // Fallback
  }
)

export async function GET() {
  const summary = await getGoldPriceSummary()
  const price = summary?.price_idr || 0

  const formatter = new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  })

  const formattedPrice = formatter.format(price / 1000)

  // Use the update time from the summary if available, otherwise current date
  const updateTime = summary?.updated_at
    ? new Date(summary.updated_at)
    : new Date()

  const dateStr = updateTime.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric"
  })

  const imageBuffer = await getCachedOgImageBuffer(formattedPrice, dateStr)

  return new Response(Buffer.from(imageBuffer, "base64"), {
    headers: {
      "Content-Type": "image/jpeg",
      // Tell browsers/CDNs to check often (max-age=3600), but serve stale for a day if needed
      "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400"
    }
  })
}
