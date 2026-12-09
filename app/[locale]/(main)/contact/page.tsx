import type { Metadata } from "next"
import { getTranslations, setRequestLocale } from "next-intl/server"
import { Suspense } from "react"

import {
  constructCanonicalUrl,
  getAlternates,
  getOpenGraphLocale
} from "@/lib/seo"
import { BUSINESS_INFO } from "@/lib/structured-data"
import ContactFormSection from "./components/ContactFormSection"
import ContactHero from "./components/ContactHero"
import ContactInfo from "./components/ContactInfo"
import FAQSection from "./components/FAQSection"

export async function generateMetadata({
  params
}: {
  params: Promise<{ locale: string }>
}): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: "ContactPage.Metadata" })
  const canonicalUrl = constructCanonicalUrl(locale, "/contact")

  return {
    title: t("title"),
    description: t("description"),
    alternates: {
      canonical: canonicalUrl,
      languages: getAlternates("/contact")
    },
    openGraph: {
      type: "website",
      title: t("title"),
      description: t("description"),
      url: canonicalUrl,
      siteName: "Salim Silver",
      locale: getOpenGraphLocale(locale)
    },
    twitter: {
      card: "summary_large_image",
      title: t("title"),
      description: t("description")
    }
  }
}

export default async function ContactPage({
  params
}: {
  params: Promise<{ locale: string }>
}) {
  const { locale } = await params
  setRequestLocale(locale)
  const t = await getTranslations("ContactPage.Metadata")
  const tFaq = await getTranslations("ContactPage.FAQs")

  const faqItems = [
    {
      question: tFaq("items.custom.question"),
      answer: tFaq("items.custom.answer")
    },
    {
      question: tFaq("items.shipping.question"),
      answer: tFaq("items.shipping.answer")
    },
    {
      question: tFaq("items.care.question"),
      answer: tFaq("items.care.answer")
    },
    {
      question: tFaq("items.wholesale.question"),
      answer: tFaq("items.wholesale.answer")
    }
  ]

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "ContactPage",
        mainEntity: {
          "@type": "JewelryStore",
          name: BUSINESS_INFO.name,
          image: BUSINESS_INFO.image,
          telephone: BUSINESS_INFO.telephone,
          contactPoint: {
            "@type": "ContactPoint",
            telephone: BUSINESS_INFO.telephone,
            contactType: "customer service",
            areaServed: "ID",
            availableLanguage: ["English", "Indonesian"]
          },
          address: BUSINESS_INFO.address
        }
      },
      {
        "@type": "FAQPage",
        mainEntity: faqItems.map((item) => ({
          "@type": "Question",
          name: item.question,
          acceptedAnswer: {
            "@type": "Answer",
            text: item.answer
          }
        }))
      }
    ]
  }

  return (
    <div className="min-h-screen">
      <ContactHero />

      {/* Contact Section */}
      <section className="mx-auto max-w-7xl px-4 py-16 md:px-8 md:py-20">
        <div className="grid gap-12 md:grid-cols-2">
          <ContactInfo />
          <Suspense>
            <ContactFormSection />
          </Suspense>
        </div>
      </section>

      <FAQSection />

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd)
        }}
      />
    </div>
  )
}
