import { notFound } from "next/navigation"

import { Header } from "@/components/header"
import { Footer } from "@/components/footer"
import { ReviewSection } from "@/components/review-section"
import { ResourceImageCarousel } from "@/components/resource-image-carousel"

import { getBackendApiUrl } from "@/lib/backend"
import type { Restaurant, Review } from "@/lib/tourism-types"
import { extractImageUrlsFromItem, mergeResourceImagesWithReviews } from "@/lib/image-utils"
import { fetchReviewsForTarget, buildRatingSummary } from "@/lib/reviews-api"

export const dynamic = "force-dynamic"
export const revalidate = 0

const BACKEND_API_BASE = getBackendApiUrl()

interface RestaurantPageProps {
  params: Promise<{ restaurantId: string }>
}

const toNumber = (value: unknown): number | undefined => {
  if (typeof value === "number" && Number.isFinite(value)) return value
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value)
    return Number.isFinite(parsed) ? parsed : undefined
  }
  return undefined
}

const normalizeRestaurant = (item: any): Restaurant => ({
  id: String(item.id ?? item.restaurantId ?? item.restaurant_id ?? ""),
  name: item.name ?? "Nhà hàng",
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
  latitude: toNumber(item.latitude ?? item.lat ?? item.locationLatitude ?? item.location_latitude),
  longitude: toNumber(item.longitude ?? item.lng ?? item.locationLongitude ?? item.location_longitude),
  imageUrls: extractImageUrlsFromItem(item),
})

const fetchRestaurantDetail = async (restaurantIdParam?: string): Promise<Restaurant | null> => {
  const resolvedId = restaurantIdParam?.trim()
  if (!resolvedId) return null

  const params = new URLSearchParams({ limit: "1" })
  params.append("restaurant_id", resolvedId)

  try {
    const response = await fetch(`${BACKEND_API_BASE}/restaurants?${params.toString()}`, {
      headers: { "Content-Type": "application/json" },
      cache: "no-store",
    })

    if (!response.ok) {
      throw new Error("Failed to fetch restaurant detail")
    }

    const payload = await response.json()
    const items = Array.isArray(payload.items) ? payload.items : []
    const restaurant = items[0]
    return restaurant ? normalizeRestaurant(restaurant) : null
  } catch (error) {
    console.error("[restaurant detail] fetch failed", error)
    return null
  }
}

const fetchRestaurantReviews = async (restaurant: Restaurant): Promise<Review[]> =>
  fetchReviewsForTarget({
    targetId: restaurant.id,
    targetType: "restaurant",
    destinationId: restaurant.destinationId,
  })

const StatCard = ({ label, value }: { label: string; value?: string | number | null }) => (
  <div className="rounded-3xl border border-border bg-card/60 p-4">
    <p className="text-xs uppercase tracking-[0.4em] text-foreground/50">{label}</p>
    <p className="text-base font-semibold text-foreground">{value || "Đang cập nhật"}</p>
  </div>
)

export default async function RestaurantDetailPage({ params }: RestaurantPageProps) {
  const { restaurantId } = await params
  const restaurant = await fetchRestaurantDetail(restaurantId)
  if (!restaurant) {
    notFound()
  }

  const reviews = await fetchRestaurantReviews(restaurant)
  const ratingSummary = buildRatingSummary(reviews)
  const heroImages = mergeResourceImagesWithReviews(restaurant.imageUrls, reviews)

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Header />
      <main className="pb-20">
        <section className="border-b border-border bg-background">
          <div className="relative h-[260px] overflow-hidden sm:h-[360px]">
            {heroImages.length ? (
              <>
                <ResourceImageCarousel images={heroImages} alt={restaurant.name} className="h-full" />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-black/80 via-black/40 to-transparent" />
              </>
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-muted/60 text-sm font-semibold text-foreground/60">
                Chưa có ảnh nhà hàng này
              </div>
            )}
            <button className="absolute right-3 top-3 rounded-full border border-white/40 bg-black/40 px-3 py-1 text-xs uppercase tracking-[0.4em] text-white/80">
              Save
            </button>
          </div>
          <div className="mx-auto flex max-w-5xl flex-col gap-2 px-4 py-8">
            <p className="text-xs uppercase tracking-[0.4em] text-foreground/60">Restaurant</p>
            <h1 className="text-4xl font-bold text-foreground">{restaurant.name}</h1>
            <p className="text-sm text-foreground/70">{restaurant.address || restaurant.city || restaurant.destination || "Việt Nam"}</p>
          </div>
        </section>

        <section className="mx-auto mt-12 max-w-5xl space-y-10 px-4">
          <div className="space-y-4">
            <p className="text-lg text-foreground/80">{restaurant.description || "Thông tin đang được cập nhật."}</p>
            <div className="grid gap-4 md:grid-cols-3">
              <StatCard label="Ẩm thực" value={restaurant.cuisine} />
              <StatCard label="Hạng mục" value={restaurant.category} />
              <StatCard label="Đánh giá" value={restaurant.averageRating ? `${restaurant.averageRating.toFixed(1)}/5` : null} />
            </div>
          </div>

          <ReviewSection
            targetId={restaurant.id}
            targetType="restaurant"
            targetName={restaurant.name}
            reviews={reviews}
            rating={ratingSummary}
            popularMentions={[]}
          />
        </section>
      </main>
      <Footer />
    </div>
  )
}
