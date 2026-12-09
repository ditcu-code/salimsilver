import createMiddleware from "next-intl/middleware"
import { NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

const intlMiddleware = createMiddleware({
  // A list of all locales that are supported
  locales: ["en", "id", "nl"],

  // Used when no locale matches
  defaultLocale: "en",

  // The default locale is not prefixed
  localePrefix: "as-needed"
})

const NON_LOCALIZED_PATHNAMES = [
  "/links",
  "/review",
  "/gmaps-review",
  "/maintenance"
]

const JEWELRY_QUERY_ROUTE_RE =
  /^(?:\/(?:en|id|nl))?\/(?:catalog|collections\/[^/]+)\/?$/

export default async function proxy(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl

  const jewelryValues = searchParams.getAll("jewelry")
  const jewelrySlug =
    jewelryValues.length === 1 ? jewelryValues[0].trim() : undefined
  if (
    (request.method === "GET" || request.method === "HEAD") &&
    jewelrySlug &&
    JEWELRY_QUERY_ROUTE_RE.test(pathname)
  ) {
    try {
      const supabase = await createClient()
      const { data, error } = await supabase
        .from("jewelry")
        .select("slug")
        .eq("slug", jewelrySlug)
        .eq("status", "available")
        .maybeSingle()

      if (!error && data) {
        const locale = pathname.match(/^\/(en|id|nl)(?=\/|$)/)?.[1]
        const redirectUrl = request.nextUrl.clone()
        redirectUrl.pathname = `${locale ? `/${locale}` : ""}/product/${encodeURIComponent(data.slug)}`
        redirectUrl.searchParams.delete("jewelry")
        return NextResponse.redirect(redirectUrl, 308)
      }
    } catch (error) {
      console.error("Unable to resolve shared jewelry:", error)
    }
  }

  // Detect locale
  const locale = pathname.match(/^\/(id|en|nl)/)?.[1] || "en"

  // Clone request headers and set X-Locale
  const requestHeaders = new Headers(request.headers)
  requestHeaders.set("X-Locale", locale)

  // Create a new request with updated headers
  const localizedRequest = new NextRequest(request, {
    headers: requestHeaders
  })

  // Skip next-intl for API routes and non-localized paths
  if (
    pathname.startsWith("/api") ||
    NON_LOCALIZED_PATHNAMES.some((path) => pathname.startsWith(path))
  ) {
    return NextResponse.next()
  }

  return intlMiddleware(localizedRequest)
}

export const config = {
  // Match all pathnames except for
  // - … if they start with `/api`, `/_next` or `/_vercel`
  // - … the ones containing a dot (e.g. `favicon.ico`)
  matcher: [
    "/((?!api|_next|_vercel|opengraph-image|twitter-image|icon|.*\\..*).*)",
    "/product/:path*",
    "/id/product/:path*",
    "/en/product/:path*",
    "/nl/product/:path*"
  ]
}
