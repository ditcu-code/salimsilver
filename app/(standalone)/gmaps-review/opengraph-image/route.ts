import { generateOgImage } from "@/lib/og-generator"

export const runtime = "nodejs"
export const dynamic = "force-static"
export async function GET() {
  return await generateOgImage(
    "Review Salim Silver",
    "Share your experience visiting our workshop and showroom in Kotagede.",
    "public/images/salim-tells-old-design.webp"
  )
}
