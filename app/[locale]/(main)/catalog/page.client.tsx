"use client"

import { useTranslations } from "next-intl"
import { usePathname, useSearchParams } from "next/navigation"
import { useMemo } from "react"

import type { Collection } from "@/lib/types"

import { JewelryGallery } from "@/components/blocks/jewelry-gallery"
import CategoryFilters from "./components/CategoryFilters"

interface CatalogPageClientProps {
  collections: Collection[]
}

export default function CatalogPageClient({
  collections
}: CatalogPageClientProps) {
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const allJewelry = useMemo(
    () => collections.flatMap((collection) => collection.jewelryList || []),
    [collections]
  )

  const activeCategory = searchParams.get("category") || "all"

  const t = useTranslations("CatalogPage.Filters")

  const categories = useMemo(
    () => [
      { id: "all", label: t("all") },
      ...collections.map((c) => ({ id: c.slug, label: c.title }))
    ],
    [collections, t]
  )

  const filteredJewelry = useMemo(() => {
    if (activeCategory === "all") return allJewelry
    const collection = collections.find(
      (collection) => collection.slug === activeCategory
    )
    return collection ? collection.jewelryList || [] : []
  }, [activeCategory, allJewelry, collections])

  const handleCategoryChange = (categoryId: string) => {
    const params = new URLSearchParams(searchParams.toString())
    if (categoryId === "all") {
      params.delete("category")
    } else {
      params.set("category", categoryId)
    }
    const queryString = params.toString()
    const url = queryString ? `${pathname}?${queryString}` : pathname
    window.history.pushState(null, "", url)
  }

  return (
    <div className="mx-auto max-w-7xl">
      <CategoryFilters
        categories={categories}
        activeCategory={activeCategory}
        onCategoryChange={handleCategoryChange}
      />
      <JewelryGallery jewelryList={filteredJewelry} />
    </div>
  )
}
