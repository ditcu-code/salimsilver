import { createClient } from "@/lib/supabase/server"
import type { Collection, Jewelry } from "./types"
import { unstable_cache } from "next/cache"
import { cache } from "react"

export const revalidate = 86400

const PUBLIC_JEWELRY_COLUMNS =
  "id, collection_id, slug, title, description, material, material_purity, weight_grams, crafting_time_hours, production_year, status, variants, created_at, updated_at, class_id, showcase, category, price, sku_code, purity_per_mille"

// --- Data Fetching Functions ---

async function fetchAllCollections(strict: boolean): Promise<Collection[]> {
  const supabase = await createClient()

  // 1. Fetch collections
  const { data: collections, error } = await supabase
    .from("collections")
    .select("*")
    .neq("slug", "unassigned") // Hide unassigned collection
    .order("title")

  if (error) {
    console.error("Error fetching collections:", error)
    if (strict) throw error
    return []
  }

  if (!collections || collections.length === 0) return []

  // 2. Fetch cover images manually
  const coverImageIds = collections.map((c) => c.cover_image_id).filter(Boolean)
  let coverImagesMap: Record<string, string> = {}

  if (coverImageIds.length > 0) {
    const { data: images, error: imagesError } = await supabase
      .from("jewelry_images")
      .select("id, src")
      .in("id", coverImageIds)

    if (imagesError && strict) throw imagesError

    if (images) {
      images.forEach((img: any) => {
        coverImagesMap[img.id] = img.src
      })
    }
  }

  // 3. To support Catalog page, we SHOULD fetch jewelry for these collections (or let catalog page fetch them separately?
  // The current CatalogPageClient expects `jewelryList` to be present on the collection)
  // We'll fetch all jewelry for these collections.
  const collectionIds = collections.map((c) => c.id)

  // Fetch jewelry
  const { data: allJewelry, error: jewelryError } = await supabase
    .from("jewelry")
    .select(PUBLIC_JEWELRY_COLUMNS)
    .in("collection_id", collectionIds)
    .eq("status", "available")
    .order("created_at", { ascending: false })

  if (jewelryError && strict) throw jewelryError

  // Fetch images for jewelry (needed for gallery)
  // We can fetch ALL images for these jewelry items
  let jewelryImagesMap: Record<string, any[]> = {}

  if (allJewelry && allJewelry.length > 0) {
    const jewelryIds = allJewelry.map((j) => j.id)
    const { data: jImages, error: imageError } = await supabase
      .from("jewelry_images")
      .select("*")
      .in("jewelry_id", jewelryIds)
      .order("display_order")

    if (imageError && strict) throw imageError

    if (jImages) {
      jImages.forEach((img: any) => {
        if (!jewelryImagesMap[img.jewelry_id]) {
          jewelryImagesMap[img.jewelry_id] = []
        }
        jewelryImagesMap[img.jewelry_id].push(img)
      })
    }
  }

  return collections.map((col: any) => {
    // Map jewelry for this collection
    const colJewelry = (allJewelry || [])
      .filter((j: any) => j.collection_id === col.id)
      .map((item: any) => {
        const itemImages = jewelryImagesMap[item.id] || []
        const cover = itemImages[0]?.src || ""

        return {
          id: item.id,
          collectionId: item.collection_id,
          slug: item.slug,
          title: item.title,
          description: item.description,
          material: item.material,
          materialPurity: item.material_purity,
          weightGrams: item.weight_grams,
          craftingTimeHours: item.crafting_time_hours,
          productionYear: item.production_year,
          status: item.status,
          variants: item.variants,
          images: itemImages.map((img: any) => ({
            id: img.id,
            jewelryId: item.id,
            src: img.src,
            displayOrder: img.display_order,
            createdBy: img.created_by
          })),
          coverImage: cover
        }
      })

    return {
      id: col.id,
      slug: col.slug,
      title: col.title,
      description: col.description,
      featured: col.featured,
      coverImageId: col.cover_image_id,
      coverImage: coverImagesMap[col.cover_image_id] || "",
      jewelryList: colJewelry,
      createdBy: col.created_by
    }
  })
}

const cachedAllCollections = unstable_cache(
  () => fetchAllCollections(true),
  ["all-collections"],
  { revalidate: 3600, tags: ["collections"] }
)
export async function getAllCollections(): Promise<Collection[]> {
  try {
    return await cachedAllCollections()
  } catch {
    return fetchAllCollections(false)
  }
}

const cachedCollectionCards = unstable_cache(
  async (): Promise<Collection[]> => {
    const supabase = await createClient()
    const { data: collections, error } = await supabase
      .from("collections")
      .select("id, slug, title, description, featured, cover_image_id")
      .neq("slug", "unassigned")
      .order("title")

    if (error) throw error
    const ids = collections
      .map((collection) => collection.cover_image_id)
      .filter(Boolean)
    const { data: images, error: imageError } = ids.length
      ? await supabase.from("jewelry_images").select("id, src").in("id", ids)
      : { data: [], error: null }
    if (imageError) throw imageError
    const covers = new Map((images || []).map((image) => [image.id, image.src]))
    return collections.map((collection) => ({
      id: collection.id,
      slug: collection.slug,
      title: collection.title,
      description: collection.description ?? undefined,
      featured: collection.featured ?? false,
      coverImageId: collection.cover_image_id ?? undefined,
      coverImage: covers.get(collection.cover_image_id) || ""
    }))
  },
  ["collection-cards"],
  { revalidate: 3600, tags: ["collections"] }
)
export async function getCollectionCards(): Promise<Collection[]> {
  try {
    return await cachedCollectionCards()
  } catch {
    return getAllCollections()
  }
}

async function fetchFeaturedCollections(
  strict: boolean
): Promise<Collection[]> {
  const supabase = await createClient()
  const { data: collections, error } = await supabase
    .from("collections")
    .select("*")
    .eq("featured", true)
    .neq("slug", "unassigned") // Hide unassigned from featured

  if (error) {
    console.error("Error fetching featured collections:", error)
    if (strict) throw error
    return []
  }

  if (!collections || collections.length === 0) return []

  const coverImageIds = collections.map((c) => c.cover_image_id).filter(Boolean)
  let coverImagesMap: Record<string, string> = {}

  if (coverImageIds.length > 0) {
    const { data: images, error: imagesError } = await supabase
      .from("jewelry_images")
      .select("id, src")
      .in("id", coverImageIds)

    if (imagesError && strict) throw imagesError

    if (images) {
      images.forEach((img: any) => {
        coverImagesMap[img.id] = img.src
      })
    }
  }

  return collections.map((col: any) => ({
    id: col.id,
    slug: col.slug,
    title: col.title,
    description: col.description,
    featured: col.featured,
    coverImageId: col.cover_image_id,
    coverImage: coverImagesMap[col.cover_image_id] || ""
  }))
}

const cachedFeaturedCollections = unstable_cache(
  () => fetchFeaturedCollections(true),
  ["featured-collections"],
  { revalidate: 3600, tags: ["collections"] }
)
export async function getFeaturedCollections(): Promise<Collection[]> {
  try {
    return await cachedFeaturedCollections()
  } catch {
    return fetchFeaturedCollections(false)
  }
}

async function fetchCollection(
  slug: string,
  strict: boolean
): Promise<Collection | undefined> {
  const supabase = await createClient()

  if (slug === "unassigned") return undefined // Explicitly hide

  const { data: collection, error } = await supabase
    .from("collections")
    .select("*")
    .eq("slug", slug)
    .single()

  if (error || !collection) {
    if (error && error.code !== "PGRST116" && strict) throw error
    console.error("Error fetching collection:", error)
    return undefined
  }

  // Fetch cover image
  let coverImage = ""
  if (collection.cover_image_id) {
    const { data: img, error: imageError } = await supabase
      .from("jewelry_images")
      .select("src")
      .eq("id", collection.cover_image_id)
      .single()
    if (imageError && imageError.code !== "PGRST116" && strict) throw imageError
    if (img) coverImage = img.src
  }

  // Fetch jewelry items
  const { data: jewelryItems, error: jewelryError } = await supabase
    .from("jewelry")
    .select(PUBLIC_JEWELRY_COLUMNS)
    .eq("collection_id", collection.id)
    .eq("status", "available")
    .order("created_at", { ascending: false })

  if (jewelryError) {
    console.error("Error fetching jewelry items:", jewelryError)
    if (strict) throw jewelryError
  }

  let mappedJewelry: Jewelry[] = []

  if (jewelryItems && jewelryItems.length > 0) {
    const jewelryIds = jewelryItems.map((j: any) => j.id)
    const { data: jImages, error: imageError } = await supabase
      .from("jewelry_images")
      .select("*")
      .in("jewelry_id", jewelryIds)

    if (imageError && strict) throw imageError

    let jewelryImagesMap: Record<string, any[]> = {}
    if (jImages) {
      jImages.forEach((img: any) => {
        if (!jewelryImagesMap[img.jewelry_id])
          jewelryImagesMap[img.jewelry_id] = []
        jewelryImagesMap[img.jewelry_id].push(img)
      })
    }

    mappedJewelry = jewelryItems.map((item: any) => {
      const itemImages = (jewelryImagesMap[item.id] || []).sort(
        (a: any, b: any) => a.display_order - b.display_order
      )
      const itemCover = itemImages[0]?.src || ""

      return {
        id: item.id,
        collectionId: item.collection_id,
        slug: item.slug,
        title: item.title,
        description: item.description,
        material: item.material,
        materialPurity: item.material_purity,
        weightGrams: item.weight_grams,
        craftingTimeHours: item.crafting_time_hours,
        productionYear: item.production_year,
        status: item.status,
        variants: item.variants,
        images: itemImages.map((img: any) => ({
          id: img.id,
          jewelryId: item.id,
          src: img.src,
          displayOrder: img.display_order,
          createdBy: img.created_by
        })),
        coverImage: itemCover
      }
    })
  }

  return {
    id: collection.id,
    slug: collection.slug,
    title: collection.title,
    description: collection.description,
    featured: collection.featured,
    coverImageId: collection.cover_image_id,
    coverImage: coverImage,
    jewelryList: mappedJewelry,
    createdBy: collection.created_by
  }
}

const cachedCollection = unstable_cache(
  (slug: string) => fetchCollection(slug, true),
  ["collection-detail"],
  { revalidate: 3600, tags: ["collections"] }
)
export const getCollection = cache(async (slug: string) => {
  try {
    return await cachedCollection(slug)
  } catch {
    return fetchCollection(slug, false)
  }
})

async function fetchJewelryBySlug(
  slug: string,
  strict: boolean
): Promise<Jewelry | undefined> {
  const supabase = await createClient()
  const { data: item, error } = await supabase
    .from("jewelry")
    .select(`${PUBLIC_JEWELRY_COLUMNS}, collections(slug)`)
    .eq("slug", slug)
    .eq("status", "available")
    .single()

  if (error || !item) {
    if (error && error.code !== "PGRST116" && strict) throw error
    console.error("Error fetching jewelry by slug:", error)
    return undefined
  }

  // Fetch images
  const { data: images, error: imageError } = await supabase
    .from("jewelry_images")
    .select("*")
    .eq("jewelry_id", item.id)
    .order("display_order")

  if (imageError && strict) throw imageError

  const itemImages = (images || []).map((img: any) => ({
    id: img.id,
    jewelryId: item.id,
    src: img.src,
    displayOrder: img.display_order,
    createdBy: img.created_by
  }))

  const cover = itemImages[0]?.src || ""

  return {
    id: item.id,
    collectionId: item.collection_id,
    slug: item.slug,
    title: item.title,
    description: item.description,
    material: item.material,
    materialPurity: item.material_purity,
    weightGrams: item.weight_grams,
    craftingTimeHours: item.crafting_time_hours,
    productionYear: item.production_year,
    status: item.status,
    variants: item.variants,
    images: itemImages,
    coverImage: cover,
    collectionSlug: Array.isArray(item.collections)
      ? item.collections[0]?.slug
      : (item.collections as { slug?: string } | null)?.slug
  }
}

const cachedJewelry = unstable_cache(
  (slug: string) => fetchJewelryBySlug(slug, true),
  ["jewelry-detail"],
  { revalidate: 3600, tags: ["collections"] }
)
export const getJewelryBySlug = cache(async (slug: string) => {
  try {
    return await cachedJewelry(slug)
  } catch {
    return fetchJewelryBySlug(slug, false)
  }
})

export async function getAllCollectionsMetadata(): Promise<
  { slug: string; updated_at: string }[]
> {
  const supabase = await createClient()
  const { data: collections, error } = await supabase
    .from("collections")
    .select("slug, updated_at, created_at")
    .neq("slug", "unassigned")
    .order("created_at", { ascending: false })

  if (error) {
    console.error("Error fetching collections metadata:", error)
    return []
  }

  return (collections || []).map((col: any) => ({
    slug: col.slug,
    updated_at: col.updated_at || col.created_at
  }))
}

export async function getAllJewelry(): Promise<
  { slug: string; updated_at: string }[]
> {
  const supabase = await createClient()
  const { data: jewelry, error } = await supabase
    .from("jewelry")
    .select("slug, updated_at, created_at")
    .eq("status", "available")
    .order("created_at", { ascending: false })

  if (error) {
    console.error("Error fetching all jewelry:", error)
    return []
  }

  return (jewelry || []).map((item: any) => ({
    slug: item.slug,
    updated_at: item.updated_at || item.created_at
  }))
}
