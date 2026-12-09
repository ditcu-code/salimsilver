import type { Metadata } from "next"
import { getTranslations, setRequestLocale } from "next-intl/server"
import { notFound } from "next/navigation"

import ProductDetail from "@/components/blocks/product-detail"
import { getJewelryBySlug } from "@/lib/collections"
import {
  getCanonicalUrl,
  getSeoAlternates,
  getSeoOpenGraphLocale
} from "@/lib/seo-indexing"
export const revalidate = 86400

export function generateStaticParams() {
  return []
}

interface Props {
  params: Promise<{
    slug: string
    locale: string
  }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, locale } = await params
  const t = await getTranslations({ locale, namespace: "ProductPage.Metadata" })
  const product = await getJewelryBySlug(slug)

  if (!product) {
    return {
      title: t("notFound")
    }
  }

  const title = `${product.title}`
  const description = product.description || t("fallbackDescription")
  const images =
    product.images && product.images.length > 0
      ? [product.images[0].src]
      : ["/opengraph-image"]

  const productPath = `/product/${slug}`
  const canonicalUrl = getCanonicalUrl("product", locale, productPath)

  return {
    title,
    description,
    alternates: {
      canonical: canonicalUrl,
      languages: getSeoAlternates("product", productPath)
    },
    openGraph: {
      title,
      description,
      images,
      url: canonicalUrl,
      type: "website",
      locale: getSeoOpenGraphLocale("product", locale)
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images
    }
  }
}

export default async function ProductPage({ params }: Props) {
  const { slug, locale } = await params
  setRequestLocale(locale)
  const t = await getTranslations("ProductPage.Breadcrumbs")
  const product = await getJewelryBySlug(slug)

  if (!product) {
    notFound()
  }

  const productUrl = getCanonicalUrl(
    "product",
    locale,
    `/product/${product.slug}`
  )
  const collectionsUrl = getCanonicalUrl("collection", locale, "/collections")

  return (
    <>
      <ProductDetail product={product} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Product",
            name: product.title,
            description: product.description,
            image: product.images?.map((img) => img.src) || [],
            weight: product.weightGrams
              ? {
                  "@type": "QuantitativeValue",
                  value: product.weightGrams,
                  unitCode: "GRM"
                }
              : undefined,
            material: product.material,
            sku: product.slug,
            itemCondition: "https://schema.org/NewCondition",
            brand: {
              "@type": "Brand",
              name: "Salim Silver"
            },
            offers: {
              "@type": "Offer",
              availability:
                product.status === "sold"
                  ? "https://schema.org/SoldOut"
                  : product.status === "reserved"
                    ? "https://schema.org/LimitedAvailability"
                    : "https://schema.org/PreOrder",
              itemCondition: "https://schema.org/NewCondition",
              url: productUrl
            }
          })
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            itemListElement: [
              {
                "@type": "ListItem",
                position: 1,
                name: t("collections"),
                item: collectionsUrl
              },
              ...(product.collectionSlug
                ? [
                    {
                      "@type": "ListItem",
                      position: 2,
                      name: product.collectionSlug
                        .split("-")
                        .map(
                          (word) => word.charAt(0).toUpperCase() + word.slice(1)
                        )
                        .join(" "),
                      item: getCanonicalUrl(
                        "collection",
                        locale,
                        `/collections/${product.collectionSlug}`
                      )
                    },
                    {
                      "@type": "ListItem",
                      position: 3,
                      name: product.title,
                      item: productUrl
                    }
                  ]
                : [
                    {
                      "@type": "ListItem",
                      position: 2,
                      name: product.title,
                      item: productUrl
                    }
                  ])
            ]
          })
        }}
      />
    </>
  )
}
