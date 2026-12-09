import { generateOgImage } from "@/lib/og-generator"

export const runtime = "nodejs"
export const dynamic = "force-static"
export async function GET() {
  return await generateOgImage(
    "Share Your Salim Silver Experience",
    "Tell others about your visit to our workshop and showroom in Kotagede.",
    "public/images/salim-tells-old-design.webp"
  )
}
