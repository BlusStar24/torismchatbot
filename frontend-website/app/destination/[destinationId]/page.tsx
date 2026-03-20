import Link from "next/link"
import { notFound } from "next/navigation"

import { Header } from "@/components/header"
import { Footer } from "@/components/footer"
import { ProvinceMap, type ProvinceMapPoint } from "@/components/province-map"
import { ExperienceCard } from "@/components/experience-card"
import { ReviewSection } from "@/components/review-section"
import { ResourceImageCarousel } from "@/components/resource-image-carousel"

import { VIETNAM_PROVINCES } from "@/lib/provinces"
import { getBackendApiUrl } from "@/lib/backend"
import type { Activity, Destination, Hotel, Restaurant, Review, RatingSummary } from "@/lib/tourism-types"
import { extractImageUrlsFromItem, mergeResourceImagesWithReviews } from "@/lib/image-utils"
import { fetchReviewsByDestination, buildRatingSummary } from "@/lib/reviews-api"

export const dynamic = "force-dynamic"
export const revalidate = 0

const BACKEND_API_BASE = getBackendApiUrl()

const toNumber = (value: unknown): number | undefined => {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value
  }
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value)
    return Number.isFinite(parsed) ? parsed : undefined
  }
  return undefined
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

const DEFAULT_APP_BASE_URL = "https://bluestarxc.dpdns.org"

const stripTrailingSlash = (value?: string | null) => {
  if (!value) return undefined
  const trimmed = value.trim()
  if (!trimmed) return undefined
  return trimmed.replace(/\/+$/, "")
}

const ensureAbsoluteUrl = (value?: string | null) => {
  const stripped = stripTrailingSlash(value)
  if (!stripped) return undefined
  if (/^https?:\/\//i.test(stripped)) {
    return stripped
  }
  return `https://${stripped.replace(/^\/+/, "")}`
}

const resolveAppBaseUrl = () =>
  stripTrailingSlash(process.env.NEXT_PUBLIC_APP_ORIGIN) ||
  stripTrailingSlash(process.env.NEXT_PUBLIC_APP_BASE_URL) ||
  stripTrailingSlash(process.env.NEXTAUTH_URL_INTERNAL) ||
  stripTrailingSlash(process.env.NEXTAUTH_URL) ||
  ensureAbsoluteUrl(process.env.VERCEL_URL) ||
  DEFAULT_APP_BASE_URL

const fetchDestinationsViaProxy = async (params: Record<string, string | number | undefined>) => {
  const searchParams = buildSearchParams(params)
  const queryString = searchParams.toString()
  const baseUrl = resolveAppBaseUrl()
  const url = `${baseUrl}/api/destinations${queryString ? `?${queryString}` : ""}`

  console.log("[destination detail] proxy fetch", url, params)

  const response = await fetch(url, {
    headers: { "Content-Type": "application/json" },
    cache: "no-store",
  })

  if (!response.ok) {
    throw new Error("Failed to fetch destinations via proxy")
  }

  const data = await response.json()
  if (Array.isArray(data.destinations)) {
    return data.destinations
  }
  if (Array.isArray(data.items)) {
    return data.items
  }
  return []
}

const fetchList = async (
  endpoint: string,
  params: Record<string, string | number | undefined>,
) => {
  const searchParams = buildSearchParams(params)
  const qs = searchParams.toString()
  const url =
    endpoint === "destinations"
      ? `${BACKEND_API_BASE}/destinations${qs ? `?${qs}` : ""}`
      : `${BACKEND_API_BASE}/${endpoint}${qs ? `?${qs}` : ""}`

  console.log(`[destination detail] fetching ${endpoint}`, url, params)

  const response = await fetch(url, {
    headers: { "Content-Type": "application/json" },
    cache: "no-store",
  })

  if (!response.ok) {
    throw new Error(`Failed to fetch ${endpoint}`)
  }

  const data = await response.json()
  return Array.isArray(data.items) ? data.items : []
}

const normalizeDestination = (item: any): Destination => ({
  id: String(item.id ?? item.destinationId ?? item.destination_id ?? ""),
  name: item.name ?? "Destination",
  description: item.description,
  category: item.category,
  address: item.address,
  addressNew: item.address_new ?? item.addressNew,
  province: item.province,
  region: item.region,
  provinceId: toNumber(item.provinceId ?? item.province_id),
  latitude: toNumber(item.latitude),
  longitude: toNumber(item.longitude),
  imageUrls: extractImageUrlsFromItem(item),
})

const normalizeActivities = (items: any[]): Activity[] =>
  items
    .map((item) => ({
      id: String(item.id ?? item.activityId ?? item.activity_id ?? ""),
      name: item.name ?? "Experience",
      description: item.description,
      destination: item.destination,
      province: item.province,
      destinationId: toNumber(item.destinationId ?? item.destination_id),
      provinceId: toNumber(item.provinceId ?? item.province_id),
      latitude: toNumber(item.latitude ?? item.lat ?? item.destinationLatitude ?? item.destination_latitude),
      longitude: toNumber(item.longitude ?? item.lng ?? item.destinationLongitude ?? item.destination_longitude),
      imageUrls: extractImageUrlsFromItem(item),
    }))
    .filter((activity) => Boolean(activity.id))

const normalizeRestaurants = (items: any[]): Restaurant[] =>
  items
    .map((item) => ({
      id: String(item.id ?? item.restaurantId ?? item.restaurant_id ?? ""),
      name: item.name ?? "Restaurant",
      description: item.description,
      cuisine: item.cuisine,
      category: item.category,
      address: item.address,
      city: item.city,
      averageRating: toNumber(item.averageRating ?? item.average_rating),
      averagePrice: toNumber(item.averagePrice ?? item.average_price),
      destination: item.destination,
      destinationId: toNumber(item.destinationId ?? item.destination_id),
      province: item.province,
      provinceId: toNumber(item.provinceId ?? item.province_id),
      imageUrls: extractImageUrlsFromItem(item),
    }))
    .filter((restaurant) => Boolean(restaurant.id))

const normalizeHotels = (items: any[]): Hotel[] =>
  items
    .map((item) => ({
      id: String(item.id ?? item.hotelId ?? item.hotel_id ?? ""),
      name: item.name ?? "Hotel",
      address: item.address,
      latitude: toNumber(item.latitude ?? item.lat ?? item.locationLatitude ?? item.location_latitude),
      longitude: toNumber(item.longitude ?? item.lng ?? item.locationLongitude ?? item.location_longitude),
      averageRating: toNumber(item.averageRating ?? item.average_rating),
      averagePrice: toNumber(item.averagePrice ?? item.average_price),
      destination: item.destination,
      destinationId: toNumber(item.destinationId ?? item.destination_id),
      province: item.province,
      provinceId: toNumber(item.provinceId ?? item.province_id),
    }))
    .filter((hotel) => Boolean(hotel.id))

const fetchDestinationDetail = async (destinationIdParam?: string): Promise<Destination | null> => {
  const normalizedParam = destinationIdParam?.trim()
  if (!normalizedParam) return null

  const numericId = Number(normalizedParam)
  const params: Record<string, string | number | undefined> = { limit: 1 }

  if (!Number.isNaN(numericId)) {
    params.destination_id = numericId
  } else {
    params.q = normalizedParam
  }

  let items: any[] = []

  try {
    items = await fetchDestinationsViaProxy(params)
    console.log(
      "[destination detail] retrieved proxy items",
      params.destination_id ?? params.q,
      items?.length ?? 0,
    )
  } catch (proxyError) {
    console.error("[destination detail] proxy fetch failed", proxyError)
  }

  if (!items?.length) {
    try {
      items = await fetchList("destinations", params)
      console.log("[destination detail] retrieved items", params.destination_id ?? params.q, items?.length ?? 0)
    } catch (error) {
      console.error("[destination detail] fetch failed", error)
    }
  }

  const destination = items[0]
  return destination ? normalizeDestination(destination) : null
}

const fetchActivities = async (destinationId?: number) => {
  if (!destinationId) return []
  const items = await fetchList("activities", { destination_id: destinationId, limit: 6 })
  return normalizeActivities(items)
}

const fetchRestaurants = async (destinationId?: number, provinceId?: number) => {
  if (!destinationId && !provinceId) return []
  const params: Record<string, string | number | undefined> = { limit: 6 }
  if (destinationId) {
    params.destination_id = destinationId
  } else if (provinceId) {
    params.province_id = provinceId
  }
  const items = await fetchList("restaurants", params)
  return normalizeRestaurants(items)
}

const fetchHotels = async (destinationId?: number, provinceId?: number) => {
  if (!destinationId && !provinceId) return []
  const params: Record<string, string | number | undefined> = { limit: 5 }
  if (destinationId) {
    params.destination_id = destinationId
  } else if (provinceId) {
    params.province_id = provinceId
  }
  const items = await fetchList("hotels", params)
  return normalizeHotels(items)
}

const fetchReviews = async (destinationId?: number) => fetchReviewsByDestination(destinationId)

const buildMapPoints = (destination: Destination, hotels: Hotel[]): ProvinceMapPoint[] => {
  const points: ProvinceMapPoint[] = []
  const destinationAddress = destination.addressNew?.trim() || destination.address?.trim()

  if (destination.latitude && destination.longitude) {
    points.push({
      id: `destination-${destination.id}`,
      name: destination.name,
      latitude: destination.latitude,
      longitude: destination.longitude,
      address: destinationAddress,
      category: destination.category,
    })
  }

  hotels.forEach((hotel) => {
    if (hotel.latitude && hotel.longitude) {
      points.push({
        id: `hotel-${hotel.id}`,
        name: hotel.name,
        latitude: hotel.latitude,
        longitude: hotel.longitude,
        address: hotel.address,
        category: "Hotel",
      })
    }
  })

  return points
}

const resolveDestinationParam = (value: string | string[] | undefined) => {
  if (!value) return undefined
  const rawValue = Array.isArray(value) ? value[value.length - 1] : value
  const trimmedValue = rawValue?.trim()
  return trimmedValue || undefined
}

type DestinationParams = { destinationId?: string | string[] }

interface DestinationPageProps {
  params: Promise<DestinationParams>
}

export default async function DestinationDetailPage({ params }: DestinationPageProps) {
  const resolvedParams = await params
  const destinationIdParam = resolveDestinationParam(resolvedParams?.destinationId)
  if (!destinationIdParam) {
    console.error("[destination detail page] missing destinationIdParam", resolvedParams)
    notFound()
  }

  const destination = await fetchDestinationDetail(destinationIdParam)
  if (!destination) {
    console.error("[destination detail page] destination not found", destinationIdParam)
    notFound()
  }

  const numericDestinationId = Number(destination.id)
  const hasNumericId = Number.isFinite(numericDestinationId)
  const provinceId = destination.provinceId
  const [activities, restaurants, hotels, reviews] = await Promise.all([
    hasNumericId ? fetchActivities(numericDestinationId) : [],
    fetchRestaurants(hasNumericId ? numericDestinationId : undefined, provinceId),
    fetchHotels(hasNumericId ? numericDestinationId : undefined, provinceId),
    fetchReviews(hasNumericId ? numericDestinationId : undefined),
  ])

  const ratingSummary = buildRatingSummary(reviews)
  const heroImages = mergeResourceImagesWithReviews(destination.imageUrls, reviews)
  const mapPoints = buildMapPoints(destination, hotels)
  const topRestaurants = restaurants.slice(0, 3)
  const topHotels = hotels.slice(0, 3)
  const averageLabel = ratingSummary.average ? ratingSummary.average.toFixed(1) : "0.0"
  const reviewCount = ratingSummary.total
  const legacyAddress = destination.address?.trim()
  const updatedAddress = destination.addressNew?.trim()
  const displayAddress = updatedAddress || legacyAddress

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <Header />
      <main className="flex-1">
        <section className="border-b border-border bg-background">
          <div className="relative h-[240px] overflow-hidden sm:h-[320px]">
            {heroImages.length ? (
              <>
                <ResourceImageCarousel images={heroImages} alt={destination.name} className="h-full" />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-black/80 via-black/40 to-transparent" />
              </>
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-muted/60 text-sm font-semibold text-foreground/60">
                Chưa có ảnh nào cho địa điểm này
              </div>
            )}
            <button
              className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full border border-white/40 bg-black/40 text-white"
              aria-label="Save destination"
            >
              ♥
            </button>
          </div>
          <div className="mx-auto max-w-6xl space-y-4 px-4 py-10 sm:px-6 lg:px-8">
            <div className="space-y-3">
              <p className="text-xs uppercase tracking-[0.6em] text-foreground/60">
                {destination.province ?? "Vietnam"}
              </p>
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <h1 className="text-4xl font-bold text-foreground sm:text-5xl lg:text-6xl">{destination.name}</h1>
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-baseline gap-1">
                    <span className="text-4xl font-bold text-foreground">{averageLabel}</span>
                    <span className="text-sm uppercase tracking-[0.5em] text-foreground/70">average</span>
                  </div>
                  <p className="text-sm text-foreground/60">{reviewCount.toLocaleString()} reviews</p>
                  <span className="rounded-full border border-border px-3 py-1 text-xs font-semibold uppercase tracking-[0.35em] text-foreground/70">
                    Traveler&#39;s Choice 2025
                  </span>
                </div>
              </div>
            </div>
            <div className="flex flex-wrap gap-3">
              <button className="rounded-full border border-border px-5 py-2 text-xs font-semibold uppercase tracking-[0.4em] text-foreground/70 transition hover:border-foreground hover:text-foreground">
                Share
              </button>
              <button className="rounded-full border border-border px-5 py-2 text-xs font-semibold uppercase tracking-[0.4em] text-foreground/70 transition hover:border-foreground hover:text-foreground">
                Review
              </button>
              <button className="rounded-full border border-border px-5 py-2 text-xs font-semibold uppercase tracking-[0.4em] text-foreground/70 transition hover:border-foreground hover:text-foreground">
                Save
              </button>
            </div>
            {(legacyAddress || updatedAddress) && (
              <div className="rounded-3xl border border-border/60 bg-card/70 p-4 text-sm text-foreground/80 shadow-sm">
                {legacyAddress && (
                  <p className="flex flex-wrap gap-2">
                    <span className="text-foreground/60">Địa chỉ hiện có:</span>
                    <span className="font-semibold text-foreground">{legacyAddress}</span>
                  </p>
                )}
                {updatedAddress && (
                  <p className="mt-2 flex flex-wrap gap-2">
                    <span className="text-primary/80">Địa chỉ mới:</span>
                    <span className="font-semibold text-foreground">{updatedAddress}</span>
                  </p>
                )}
              </div>
            )}
            <p className="max-w-3xl text-base text-foreground/80">
              {destination.description ?? "Nội dung đang được cập nhật cho địa điểm này."}
            </p>
          </div>
        </section>

        <section className="border-b border-border py-16">
          <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 sm:px-6 lg:px-8 lg:grid lg:grid-cols-[1.3fr,0.7fr] lg:items-start">
            <div className="space-y-6">
              <div className="space-y-3">
                <h2 className="text-3xl font-semibold text-foreground">About {destination.name}</h2>
                {displayAddress ? (
                  <div className="space-y-1 text-sm text-foreground/80">
                    {legacyAddress && (
                      <p className="text-foreground/70">{legacyAddress}</p>
                    )}
                    {updatedAddress && (
                      <p className="font-semibold text-primary">{updatedAddress}</p>
                    )}
                  </div>
                ) : (
                  <p className="text-sm text-foreground/70">Địa chỉ đang được cập nhật.</p>
                )}
              </div>
              <p className="text-base text-foreground/80">
                {destination.description ??
                  "Chưa có mô tả chi tiết, nhưng đây là điểm đến được du khách yêu thích vì tính lịch sử và trải nghiệm độc đáo."}
              </p>
            </div>
          </div>
        </section>

        <section className="border-b border-border bg-background py-16">
          <div className="mx-auto max-w-6xl space-y-6 px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
              <div>
                <p className="text-xs uppercase tracking-[0.5em] text-foreground/60">Featured experiences</p>
                <h2 className="text-3xl font-semibold text-foreground">Tours & activities</h2>
              </div>
              <Link
                href="/explore"
                className="text-sm font-semibold uppercase tracking-[0.4em] text-primary"
              >
                See all experiences
              </Link>
            </div>
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {activities.length ? (
                activities.map((activity, index) => (
                  <ExperienceCard key={activity.id} index={index} {...activity} />
                ))
              ) : (
                <div className="rounded-3xl border border-border bg-card p-8 text-center text-sm text-foreground/70">
                  Chưa có hoạt động nổi bật, nhưng bạn có thể khám phá thêm trong phần khám phá.
                </div>
              )}
            </div>
          </div>
        </section>

        <section className="border-b border-border py-16">
          <div className="mx-auto flex max-w-6xl flex-col gap-10 px-4 sm:px-6 lg:px-8 lg:flex-row lg:items-start">
            <div className="space-y-6 lg:w-2/3">
              <div className="rounded-3xl border border-border bg-card p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs uppercase tracking-[0.5em] text-foreground/60">Best nearby</p>
                    <h3 className="text-lg font-semibold text-foreground">Restaurants</h3>
                  </div>
                  <Link href="/explore" className="text-xs font-semibold uppercase tracking-[0.4em] text-primary">
                    See more
                  </Link>
                </div>
                <div className="mt-4 space-y-4">
                  {topRestaurants.length ? (
                    topRestaurants.map((restaurant) => (
                      <div key={restaurant.id} className="flex items-start justify-between gap-3">
                        <div className="flex flex-col gap-1">
                          <p className="text-sm font-semibold text-foreground">{restaurant.name}</p>
                          <p className="text-xs text-foreground/70">{restaurant.cuisine ?? "Local cuisine"}</p>
                          <p className="text-xs text-foreground/50">
                            {restaurant.address ?? displayAddress ?? "Đang cập nhật địa chỉ"}
                          </p>
                        </div>
                        <span className="text-xs font-semibold text-foreground">
                          {restaurant.averageRating ? restaurant.averageRating.toFixed(1) : "—"}
                        </span>
                      </div>
                    ))
                  ) : (
                    <p className="text-sm text-foreground/70">Không có nhà hàng nổi bật nào được ghi nhận.</p>
                  )}
                </div>
              </div>

              <div className="rounded-3xl border border-border bg-card p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs uppercase tracking-[0.5em] text-foreground/60">Nearby stays</p>
                    <h3 className="text-lg font-semibold text-foreground">Hotels</h3>
                  </div>
                  <Link href="/explore" className="text-xs font-semibold uppercase tracking-[0.4em] text-primary">
                    View all
                  </Link>
                </div>
                <div className="mt-4 space-y-4">
                  {topHotels.length ? (
                    topHotels.map((hotel) => (
                      <div key={hotel.id} className="flex items-start justify-between gap-3">
                        <div className="flex flex-col gap-1">
                          <p className="text-sm font-semibold text-foreground">{hotel.name}</p>
                          <p className="text-xs text-foreground/70">{hotel.address ?? "Location coming soon"}</p>
                        </div>
                        <span className="text-xs font-semibold text-foreground">
                          {hotel.averageRating ? hotel.averageRating.toFixed(1) : "—"}
                        </span>
                      </div>
                    ))
                  ) : (
                    <p className="text-sm text-foreground/70">Chưa có khách sạn được ghi nhận.</p>
                  )}
                </div>
              </div>
            </div>
            <div className="lg:w-1/3">
              {mapPoints.length ? (
                <ProvinceMap
                  provinceName={destination.province ?? "Vietnam"}
                  points={mapPoints}
                  height={360}
                />
              ) : (
                <div className="flex h-full flex-col items-center justify-center rounded-3xl border border-border bg-card p-6 text-center text-sm text-foreground/70">
                  Coordinates chưa đầy đủ để hiển thị bản đồ.
                </div>
              )}
            </div>
          </div>
        </section>

        <ReviewSection
          targetId={numericDestinationId}
          targetType="destination"
          targetName={destination.name}
          reviews={reviews}
          rating={ratingSummary}
          popularMentions={[]}
        />

      </main>
      <Footer />
    </div>
  )
}
