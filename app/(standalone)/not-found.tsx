import LocalizedNotFound from "@/app/[locale]/not-found"
import enMessages from "@/dictionaries/en.json"
import { NextIntlClientProvider } from "next-intl"

export default function NotFound() {
  return (
    <NextIntlClientProvider locale="en" messages={enMessages}>
      <main>
        <LocalizedNotFound />
      </main>
    </NextIntlClientProvider>
  )
}
