import { NextIntlClientProvider } from "next-intl"
import { getMessages, setRequestLocale } from "next-intl/server"
import { notFound } from "next/navigation"
import RootDocument from "@/components/layout/root-document"

export { metadata, viewport } from "@/components/layout/root-document"

export function generateStaticParams() {
  // Next 16.1's dev server writes its shared prerender manifest concurrently
  // when many localized routes are compiled at once. Prerender at build time.
  if (process.env.NODE_ENV === "development") return []
  return ["en", "id", "nl"].map((locale) => ({ locale }))
}

export default async function LocaleLayout({
  children,
  params
}: {
  children: React.ReactNode
  params: Promise<{ locale: string }>
}) {
  const { locale } = await params

  // Ensure that the incoming `locale` is valid
  if (!["en", "id", "nl"].includes(locale)) {
    notFound()
  }

  // Enable static rendering
  setRequestLocale(locale)

  // Providing all messages to the client
  // side is the easiest way to get started
  const messages = await getMessages()

  return (
    <RootDocument locale={locale}>
      <NextIntlClientProvider messages={messages} locale={locale}>
        {children}
      </NextIntlClientProvider>
    </RootDocument>
  )
}
