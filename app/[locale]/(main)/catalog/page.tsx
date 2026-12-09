import { getAllCollections } from "@/lib/collections"
import type { Metadata } from "next"
import { getTranslations, setRequestLocale } from "next-intl/server"
import { Suspense } from "react"
export const revalidate = 86400

import CatalogPageClient from "./page.client"

import {
  getCanonicalUrl,
  getSeoAlternates,
  getSeoOpenGraphLocale
} from "@/lib/seo-indexing"

type Props = {
  params: Promise<{ locale: string }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: "CatalogPage.Metadata" })

  const canonicalUrl = getCanonicalUrl("product", locale, "/catalog")

  return {
    title: t("title"),
    description: t("description"),
    alternates: {
      canonical: canonicalUrl,
      languages: getSeoAlternates("product", "/catalog")
    },
    openGraph: {
      type: "website",
      title: t("title"),
      description: t("description"),
      url: canonicalUrl,
      siteName: "Salim Silver",
      locale: getSeoOpenGraphLocale("product", locale)
    },
    twitter: {
      card: "summary_large_image",
      title: t("title"),
      description: t("description")
    }
  }
}

export default async function CatalogPage({ params }: Props) {
  const { locale } = await params
  setRequestLocale(locale)
  const t = await getTranslations("CatalogPage.Metadata")
  const collections = await getAllCollections()
  return (
    <>
      <Suspense>
        <CatalogPageClient collections={collections} />
      </Suspense>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "CollectionPage",
            name: t("title"),
            description: t("description"),
            url: getCanonicalUrl("product", locale, "/catalog")
          })
        }}
      />
    </>
  )
}
