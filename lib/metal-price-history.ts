import { unstable_cache } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import type { PriceHistoryItem } from "@/lib/types"

type Metal = "gold" | "silver"

async function fetchHistory(
  metal: Metal,
  from: string,
  to: string | null,
  aggregate: boolean
): Promise<PriceHistoryItem[]> {
  const supabase = await createClient()
  const result: PriceHistoryItem[] = []
  const end = to ?? new Date().toISOString()
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await supabase
      .rpc("metal_price_history", {
        metal,
        from_time: from,
        to_time: end,
        aggregate_six_hours: aggregate
      })
      .order("updated_at", { ascending: true })
      .range(offset, offset + 999)
    if (error) throw error
    const rows = data as { updated_at: string; price_idr: number }[]
    result.push(
      ...rows.map((row) => ({
        date: row.updated_at,
        price: metal === "silver" ? row.price_idr / 1000 : row.price_idr
      }))
    )
    if (rows.length < 1000) return result
  }
}

const getOlderHistory = unstable_cache(
  fetchHistory,
  ["metal-history-older-v1"],
  { revalidate: 3600 }
)
const getRecentGoldHistory = unstable_cache(
  fetchHistory,
  ["metal-history-recent-gold-v1"],
  { revalidate: 3600, tags: ["gold-price"] }
)
const getRecentSilverHistory = unstable_cache(
  fetchHistory,
  ["metal-history-recent-silver-v1"],
  { revalidate: 3600, tags: ["silver-price"] }
)

export async function getAggregatedMetalHistory(
  metal: Metal,
  days: number
): Promise<PriceHistoryItem[]> {
  const now = Date.now()
  const anchor = Math.floor(now / 3600000) * 3600000
  const fromMs = anchor - days * 86400000
  const recentFromMs = anchor - Math.min(days, 30) * 86400000
  const firstBucketEnd = Math.min(
    Math.ceil(fromMs / 21600000) * 21600000,
    recentFromMs
  )
  const from = new Date(fromMs).toISOString()
  const recentFrom = new Date(recentFromMs).toISOString()
  const getRecentHistory =
    metal === "gold" ? getRecentGoldHistory : getRecentSilverHistory
  const [firstBucket, older, recent] = await Promise.all([
    firstBucketEnd > fromMs
      ? getOlderHistory(
          metal,
          from,
          new Date(firstBucketEnd).toISOString(),
          false
        )
      : Promise.resolve([]),
    firstBucketEnd < recentFromMs
      ? getOlderHistory(
          metal,
          new Date(firstBucketEnd).toISOString(),
          recentFrom,
          true
        )
      : Promise.resolve([]),
    getRecentHistory(metal, recentFrom, null, false)
  ])
  const earliest = now - days * 86400000
  const detailedSince = now - 30 * 86400000
  const result: PriceHistoryItem[] = []
  let previousBucket: number | undefined
  for (const item of [...firstBucket, ...older, ...recent]) {
    const timestamp = new Date(item.date).getTime()
    if (timestamp < earliest) continue
    if (timestamp < detailedSince) {
      const bucket = Math.floor(timestamp / 21600000)
      if (bucket === previousBucket) continue
      previousBucket = bucket
    }
    result.push(item)
  }
  return result
}
