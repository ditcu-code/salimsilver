import { generateOgImage } from "@/lib/og-generator"

export const runtime = "nodejs"
export const dynamic = "force-static"
export async function GET() {
  return await generateOgImage(
    "Connect with Salim Silver",
    "Visit our website, shop collections, book a workshop, or find us in Kotagede. Handcrafted Javanese silver jewelry."
  )
}
