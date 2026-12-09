import { Metadata } from "next"
import { metadata as rootMetadata } from "@/components/layout/root-document"
import { LinksContent } from "./links-content"

export const metadata: Metadata = {
  title: "Quick Links",
  description: "Connect with Salim Silver - Handcrafted Javanese Jewelry",
  openGraph: {
    ...rootMetadata.openGraph,
    images: [
      {
        url: "/links/opengraph-image",
        width: 1200,
        height: 630,
        type: "image/jpeg"
      }
    ]
  },
  twitter: { ...rootMetadata.twitter, images: ["/links/opengraph-image"] }
}

export default function LinksPage() {
  return <LinksContent />
}
