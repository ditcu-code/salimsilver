import { BlogGrid } from "@/components/blocks/blog-grid"
import { BlogHeaderSection } from "@/components/blocks/blog-header-section"
import { BlogHero } from "@/components/blocks/blog-hero"
import { getPostCards } from "@/lib/blog"
import {
  getCanonicalUrl,
  getSeoAlternates,
  getSeoOpenGraphLocale
} from "@/lib/seo-indexing"
import { Metadata } from "next"
import { getTranslations, setRequestLocale } from "next-intl/server"

export const revalidate = 3600

type Props = {
  params: Promise<{ locale: string }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: "JournalPage.Metadata" })
  const canonicalUrl = getCanonicalUrl("blog", locale, "/blog")

  return {
    title: t("title"),
    description: t("description"),
    alternates: {
      canonical: canonicalUrl,
      languages: getSeoAlternates("blog", "/blog")
    },
    openGraph: {
      type: "website",
      title: t("title"),
      description: t("description"),
      url: canonicalUrl,
      siteName: "Salim Silver",
      locale: getSeoOpenGraphLocale("blog", locale)
    },
    twitter: {
      card: "summary_large_image",
      title: t("title"),
      description: t("description")
    }
  }
}

export default async function BlogPage({ params }: Props) {
  const { locale } = await params
  setRequestLocale(locale)
  const t = await getTranslations("JournalPage")
  const posts = await getPostCards(locale)
  const featuredPost = posts.find((p) => p.featured)
  const remainingPosts = featuredPost
    ? posts.filter((p) => p.id !== featuredPost.id)
    : posts

  const canonicalUrl = getCanonicalUrl("blog", locale, "/blog")

  if (posts.length === 0) {
    return (
      <div className="text-muted-foreground border-border/50 border-y pt-32 pb-20 text-center">
        <p className="text-lg">{t("Fallback.noStories")}</p>
      </div>
    )
  }

  return (
    <div className="min-h-screen pt-24 pb-20 md:pt-32">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        {/* Page Header */}
        <BlogHeaderSection />

        {/* Featured Hero Section */}
        {featuredPost && <BlogHero post={featuredPost} />}

        {/* Divider */}
        {remainingPosts.length > 0 && (
          <div className="border-border/40 my-16 border-t" />
        )}

        {/* Grid for other posts */}
        <BlogGrid posts={remainingPosts} />
      </div>

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Blog",
            name: t("Metadata.title"),
            description: t("Metadata.description"),
            url: canonicalUrl,
            blogPost: posts.map((post) => ({
              "@type": "BlogPosting",
              headline: post.title,
              url: getCanonicalUrl("blog", locale, `/blog/${post.slug}`),
              datePublished: post.published_at,
              image: post.cover_image_url
            }))
          })
        }}
      />
    </div>
  )
}
