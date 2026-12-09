import { generateOgImage } from "@/lib/og-generator"

export const runtime = "nodejs"
export const dynamic = "force-static"
export const size = {
  width: 1200,
  height: 630
}
export const contentType = "image/jpeg"

export default async function OpengraphImage() {
  return await generateOgImage(
    "Our Catalog",
    "Explore our complete collection of handcrafted silver jewelry. From intricate rings to statement necklaces, find your perfect piece."
  )
}
