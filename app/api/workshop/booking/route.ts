import { extractClientIp } from "@/lib/contact-form-security"
import { createClient } from "@supabase/supabase-js"
import { NextResponse } from "next/server"
import * as z from "zod"

const RATE_LIMIT_WINDOW_MS = 1000 * 60 * 10
const RATE_LIMIT_MAX_REQUESTS = 5

declare global {
  var __workshopBookingRateLimitStore: Map<string, number[]> | undefined
}

const rateLimitStore =
  globalThis.__workshopBookingRateLimitStore ?? new Map<string, number[]>()

if (!globalThis.__workshopBookingRateLimitStore) {
  globalThis.__workshopBookingRateLimitStore = rateLimitStore
}

function consumeRateLimit(ip: string): boolean {
  const now = Date.now()
  const recent = (rateLimitStore.get(ip) ?? []).filter(
    (ts) => now - ts < RATE_LIMIT_WINDOW_MS
  )
  if (recent.length >= RATE_LIMIT_MAX_REQUESTS) {
    rateLimitStore.set(ip, recent)
    return false
  }
  recent.push(now)
  rateLimitStore.set(ip, recent)
  return true
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/

function isValidRealDate(iso: string): boolean {
  if (!ISO_DATE_RE.test(iso)) return false
  const [y, m, d] = iso.split("-").map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d))
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  )
}

function getTodayJakartaIso(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(new Date())
}

const workshopInquirySchema = z.object({
  name: z.string().trim().min(2).max(120),
  date: z.string().trim().refine(isValidRealDate, {
    message: "Invalid date format"
  }),
  session: z.enum(["morning", "afternoon", "fullday"]),
  participantCount: z.number().int().min(1).max(30),
  locale: z.enum(["id", "en"]).optional(),
  website: z.string().optional()
})

const SESSION_MAP = {
  morning: "MORNING",
  afternoon: "AFTERNOON",
  fullday: "FULL_DAY"
} as const

function computeBaseFee(
  sessionType: "MORNING" | "AFTERNOON" | "FULL_DAY",
  guestCount: number
): number {
  if (sessionType === "FULL_DAY") return guestCount * 1_000_000
  return guestCount === 1 ? 550_000 : guestCount * 500_000
}

export async function POST(request: Request) {
  let rawBody: unknown
  try {
    rawBody = await request.json()
  } catch {
    return NextResponse.json({ message: "Invalid JSON body" }, { status: 400 })
  }

  const parsed = workshopInquirySchema.safeParse(rawBody)
  if (!parsed.success) {
    return NextResponse.json(
      { message: "Invalid workshop booking data" },
      { status: 400 }
    )
  }

  const { name, date, session, participantCount, locale, website } = parsed.data

  // Silent honeypot for bots
  if (website && website.trim().length > 0) {
    return NextResponse.json({ ok: true })
  }

  const clientIp = extractClientIp(request.headers)
  if (!consumeRateLimit(clientIp)) {
    return NextResponse.json(
      { message: "Too many booking requests. Please try again later." },
      { status: 429 }
    )
  }

  const todayJakarta = getTodayJakartaIso()
  if (date < todayJakarta) {
    return NextResponse.json(
      { message: "Workshop date cannot be in the past" },
      { status: 400 }
    )
  }

  const [y, m, d] = date.split("-").map(Number)
  if (new Date(Date.UTC(y, m - 1, d)).getUTCDay() === 0) {
    return NextResponse.json(
      { message: "Workshop is closed on Sundays" },
      { status: 400 }
    )
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!supabaseUrl || !serviceRoleKey) {
    return NextResponse.json(
      { message: "Workshop booking storage is not configured" },
      { status: 503 }
    )
  }

  const sessionType = SESSION_MAP[session]
  const freeQuotaPerGuestG = sessionType === "FULL_DAY" ? 10 : 5
  const baseFeeIdr = computeBaseFee(sessionType, participantCount)

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false
    }
  })

  const { data, error } = await supabase
    .schema("finance")
    .from("workshop_bookings")
    .insert({
      booking_date: date,
      session_type: sessionType,
      booking_status: "PENDING",
      pic_name: name,
      guest_count: participantCount,
      booking_source: "Web",
      base_fee_idr: baseFeeIdr,
      free_quota_per_guest_g: freeQuotaPerGuestG,
      extra_rate_per_gram_idr: 70_000,
      platform_commission_idr: 0,
      notes: `Inquiry via salimsilver.com/workshop${locale ? ` (${locale.toUpperCase()})` : ""}`
    })
    .select("id")
    .single()

  if (error || !data) {
    console.error("Failed to save web workshop inquiry:", error)
    return NextResponse.json(
      { message: "Failed to save booking inquiry" },
      { status: 500 }
    )
  }

  return NextResponse.json({ ok: true, id: data.id }, { status: 201 })
}
