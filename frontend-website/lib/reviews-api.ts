import type { Review, RatingSummary } from "@/lib/tourism-types"
import { getBackendApiUrl, getBackendUrl, stripTrailingSlash } from "@/lib/backend"

const DEFAULT_APP_BASE_URL = "https://bluestarxc.dpdns.org"

const ensureAbsoluteUrl = (value?: string | null) => {
  const trimmed = value?.trim()
  if (!trimmed) return undefined
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed.replace(/\/+$/, "")
  }
  return `https://${trimmed.replace(/^\/+/, "")}`
}

const resolveAppBaseUrl = () =>
  stripTrailingSlash(process.env.NEXT_PUBLIC_APP_ORIGIN) ||
  stripTrailingSlash(process.env.NEXT_PUBLIC_APP_BASE_URL) ||
  stripTrailingSlash(process.env.NEXTAUTH_URL_INTERNAL) ||
  stripTrailingSlash(process.env.NEXTAUTH_URL) ||
  ensureAbsoluteUrl(process.env.VERCEL_URL) ||
  DEFAULT_APP_BASE_URL

const resolveBackendReviewsBase = () => {
  const backend = getBackendUrl()
  if (!backend) return ""
  const trimmed = backend.trim().replace(/\/+$/, "")
  const withoutApi = trimmed.replace(/\/api$/i, "")
  return withoutApi.endsWith("/reviews") ? withoutApi : `${withoutApi}/reviews`
}

const buildSearchParams = (params: Record<string, string | number | undefined>) => {
  const searchParams = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && String(value).trim()) {
      searchParams.append(key, String(value))
    }
  })
  return searchParams
}

const fetchBackendReviews = async (params: Record<string, string | number | undefined>) => {
  const qs = buildSearchParams(params).toString()
  const base = resolveBackendReviewsBase()
  if (!base) {
    throw new Error("Missing backend reviews base URL")
  }
  const url = `${base}${qs ? `?${qs}` : ""}`
  const response = await fetch(url, {
    headers: { "Content-Type": "application/json" },
    cache: "no-store",
  })
  if (!response.ok) {
    throw new Error(`Failed to fetch reviews: ${response.status}`)
  }
  const data = await response.json()
  if (Array.isArray(data)) {
    return data
  }
  if (Array.isArray(data.items)) {
    return data.items
  }
  if (Array.isArray(data.reviews)) {
    return data.reviews
  }
  return []
}

const fetchBackendApiReviews = async (params: Record<string, string | number | undefined>) => {
  const qs = buildSearchParams(params).toString()
  const url = `${getBackendApiUrl()}/reviews${qs ? `?${qs}` : ""}`
  const response = await fetch(url, {
    headers: { "Content-Type": "application/json" },
    cache: "no-store",
  })
  if (!response.ok) {
    throw new Error(`Failed to fetch reviews via API: ${response.status}`)
  }
  const data = await response.json()
  return Array.isArray(data.items) ? data.items : []
}

export const REVIEW_TARGET_TYPES: Review["target_type"][] = [
  "destination",
  "festival",
  "activity",
  "hotel",
  "restaurant",
]

export const normalizeReviews = (items: any[]): Review[] =>
  items
    .map((item) => {
      const rating = Number(item?.rating ?? item?.score)
      if (!Number.isFinite(rating)) {
        return null
      }

      let photos: any[] = []
      if (typeof item?.photos === "string") {
        try {
          photos = JSON.parse(item.photos)
        } catch {
          photos = []
        }
      } else if (Array.isArray(item?.photos)) {
        photos = item.photos
      }

      const rawTargetType = typeof item?.target_type === "string" ? item.target_type.toLowerCase() : undefined
      const targetType = REVIEW_TARGET_TYPES.includes(rawTargetType as Review["target_type"])
        ? (rawTargetType as Review["target_type"])
        : "destination"
      const rawTargetId = item?.target_id ?? item?.destination_id ?? item?.destinationId
      if (rawTargetId === undefined || rawTargetId === null || `${rawTargetId}`.trim() === "") {
        return null
      }
      const targetId = String(rawTargetId).trim()
      const destinationId = item?.destination_id ?? item?.destinationId
      const destinationNumeric = typeof destinationId === "number" ? destinationId : Number(destinationId)

      const review: Review = {
        id: String(item?.id ?? item?.reviewId ?? item?.review_id ?? targetId),
        destination_id: Number.isFinite(destinationNumeric) ? Number(destinationNumeric) : undefined,
        destinationId: Number.isFinite(destinationNumeric) ? Number(destinationNumeric) : undefined,
        target_type: targetType,
        target_id: targetId,
        target_name: item?.target_name ?? item?.destination ?? item?.name,
        rating,
        title: item?.title,
        comment: item?.comment ?? item?.content,
        user_id: item?.user_id ?? item?.source ?? "Traveler",
        source: item?.source ?? item?.user_id,
        photos,
        created_at: item?.created_at ?? new Date().toISOString(),
      }

      return review
    })
    .filter((review): review is Review => Boolean(review && review.id))

export const fetchReviewsForTarget = async (
  params: {
    targetId: string | number
    targetType: Review["target_type"]
    destinationId?: number
    limit?: number
  },
) => {
  const { targetId, targetType, destinationId, limit = 12 } = params
  const requestParams: Record<string, string | number | undefined> = {
    target_id: String(targetId),
    target_type: targetType,
    limit,
  }
  if (destinationId !== undefined) {
    requestParams.destination_id = destinationId
  }
  try {
    const items = await fetchBackendReviews(requestParams)
    return normalizeReviews(items)
  } catch (error) {
    console.error("[reviews] direct fetch failed, falling back", error)
    try {
      const items = await fetchBackendApiReviews(requestParams)
      return normalizeReviews(items)
    } catch (fallbackError) {
      console.error("[reviews] fallback fetch failed", fallbackError)
      return []
    }
  }
}

export const fetchReviewsByDestination = async (destinationId?: number) => {
  if (!destinationId) return []
  return fetchReviewsForTarget({
    targetId: destinationId,
    targetType: "destination",
    destinationId,
  })
}

export const fetchProxyReviews = async (params: Record<string, string | number | undefined>) => {
  const qs = buildSearchParams(params)
  const baseUrl = resolveAppBaseUrl()
  const url = `${baseUrl}/api/reviews${qs.toString() ? `?${qs.toString()}` : ""}`
  const response = await fetch(url, {
    headers: { "Content-Type": "application/json" },
    cache: "no-store",
  })
  if (!response.ok) {
    throw new Error("Failed to fetch reviews via proxy")
  }
  const data = await response.json()
  return Array.isArray(data) ? data : Array.isArray(data.items) ? data.items : []
}

export const buildRatingSummary = (reviews: Review[]): RatingSummary => {
  const distribution: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }
  let sum = 0
  let count = 0

  reviews.forEach((review) => {
    if (typeof review.rating !== "number" || Number.isNaN(review.rating)) return
    sum += review.rating
    count += 1
    const bucket = Math.max(1, Math.min(5, Math.round(review.rating)))
    distribution[bucket] = (distribution[bucket] ?? 0) + 1
  })

  return {
    average: count ? sum / count : 0,
    total: count,
    distribution,
  }
}
