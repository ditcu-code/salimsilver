import { generateOgImage } from "@/lib/og-generator"

export const runtime = "nodejs"
export const dynamic = "force-static"

export async function GET() {
  return await generateOgImage(
    "Handcrafted Javanese Jewelry",
    "Heritage silver pieces made by artisans in Kotagede, Yogyakarta. Rings, necklaces, and bracelets crafted with intention."
  )
}
