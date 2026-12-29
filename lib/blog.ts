import { createClient } from "@/lib/supabase/server"
import type { Post } from "./types"
import { unstable_cache } from "next/cache"
import { cache } from "react"

/**
 * Dynamically overrides standard fields with localized versions if they exist
 * and the requested locale is not Indonesian (id).
 */
export function localizePost(post: Post, locale?: string): Post {
  if (locale === "id") return post

  const title = post.title_en || post.title
  const excerpt = post.excerpt_en || post.excerpt
  const content = post.content_en || post.content
  const meta_title = post.meta_title_en || post.meta_title || title
  const meta_description =
    post.meta_description_en || post.meta_description || excerpt

  return {
    ...post,
    title,
    excerpt: excerpt || undefined,
    content: content || undefined,
    meta_title: meta_title || undefined,
    meta_description: meta_description || undefined
  }
}

export async function getAllPosts(
  localeOrIncludeDrafts?: string | boolean,
  includeDrafts = false
): Promise<Post[]> {
  const supabase = await createClient()
  let locale: string | undefined = undefined
  let drafts = includeDrafts

  if (typeof localeOrIncludeDrafts === "boolean") {
    drafts = localeOrIncludeDrafts
  } else {
    locale = localeOrIncludeDrafts
  }

  let query = supabase
    .from("posts")
    .select("*")
    .order("published_at", { ascending: false })

  if (!drafts) {
    query = query.eq("published", true)
  }

  const { data, error } = await query

  if (error) {
    console.error("Error fetching posts:", error)
    return []
  }

  const posts = data as Post[]
  return posts.map((post) => localizePost(post, locale))
}

const cachedPostCards = unstable_cache(
  async (locale: string): Promise<Post[]> => {
    const supabase = await createClient()
    const { data, error } = await supabase
      .from("posts")
      .select(
        "id, slug, title, excerpt, title_en, excerpt_en, cover_image_url, published, published_at, created_at, updated_at, featured"
      )
      .eq("published", true)
      .order("published_at", { ascending: false })
    if (error) throw error
    return (data as Post[]).map((post) => localizePost(post, locale))
  },
  ["post-cards"],
  { revalidate: 3600, tags: ["posts"] }
)

export async function getPostCards(locale: string): Promise<Post[]> {
  try {
    return await cachedPostCards(locale)
  } catch {
    return getAllPosts(locale, false)
  }
}

async function fetchPostBySlug(
  slug: string,
  locale?: string
): Promise<Post | undefined> {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from("posts")
    .select("*, author:public_authors(id, full_name, avatar_url)")
    .eq("slug", slug)
    .single()

  if (error) {
    console.error(
      "Error fetching post by slug:",
      JSON.stringify(error, null, 2)
    )
    if (error.code !== "PGRST116") throw error
    return undefined
  }

  return localizePost(data as Post, locale)
}

const cachedPostBySlug = unstable_cache(fetchPostBySlug, ["post-detail"], {
  revalidate: 3600,
  tags: ["posts"]
})
export const getPostBySlug = cache(async (slug: string, locale?: string) => {
  try {
    return await cachedPostBySlug(slug, locale)
  } catch {
    try {
      return await fetchPostBySlug(slug, locale)
    } catch {
      return undefined
    }
  }
})

export async function getRecentPosts(
  limitOrLocale?: number | string,
  locale?: string
): Promise<Post[]> {
  const supabase = await createClient()
  let limit = 3
  let activeLocale = locale

  if (typeof limitOrLocale === "string") {
    activeLocale = limitOrLocale
  } else if (typeof limitOrLocale === "number") {
    limit = limitOrLocale
  }

  const { data, error } = await supabase
    .from("posts")
    .select("*")
    .eq("published", true)
    .order("published_at", { ascending: false })
    .limit(limit)

  if (error) {
    console.error("Error fetching recent posts:", error)
    return []
  }

  const posts = data as Post[]
  return posts.map((post) => localizePost(post, activeLocale))
}
