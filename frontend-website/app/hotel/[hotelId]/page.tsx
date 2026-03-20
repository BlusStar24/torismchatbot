import { notFound } from "next/navigation"

import { Header } from "@/components/header"
import { Footer } from "@/components/footer"
import { ReviewSection } from "@/components/review-section"
import { ResourceImageCarousel } from "@/components/resource-image-carousel"

import { getBackendApiUrl } from "@/lib/backend"
import type { Hotel, Review } from "@/lib/tourism-types"
import { extractImageUrlsFromItem, mergeResourceImagesWithReviews } from "@/lib/image-utils"
import { fetchReviewsForTarget, buildRatingSummary } from "@/lib/reviews-api"

export const dynamic = "force-dynamic"
export const revalidate = 0

const BACKEND_API_BASE = getBackendApiUrl()

interface HotelPageProps {
  params: Promise<{ hotelId: string }>
}

const toNumber = (value: unknown): number | undefined => {
  if (typeof value === "number" && Number.isFinite(value)) return value
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value)
    return Number.isFinite(parsed) ? parsed : undefined
  }
  return undefined
}

const normalizeHotel = (item: any): Hotel => ({
  id: String(item.id ?? item.hotelId ?? item.hotel_id ?? ""),
  name: item.name ?? "Khách sạn",
  address: item.address,
  latitude: toNumber(item.latitude ?? item.lat ?? item.locationLatitude ?? item.location_latitude),
  longitude: toNumber(item.longitude ?? item.lng ?? item.locationLongitude ?? item.location_longitude),
  averageRating: toNumber(item.averageRating ?? item.average_rating),
  averagePrice: toNumber(item.averagePrice ?? item.average_price),
  destination: item.destination,
  destinationId: toNumber(item.destinationId ?? item.destination_id),
  province: item.province,
  provinceId: toNumber(item.provinceId ?? item.province_id),
  imageUrls: extractImageUrlsFromItem(item),
})

const fetchHotelDetail = async (hotelIdParam?: string): Promise<Hotel | null> => {
  const resolvedId = hotelIdParam?.trim()
  if (!resolvedId) return null

  const params = new URLSearchParams({ limit: "1" })
  params.append("hotel_id", resolvedId)

  try {
    const response = await fetch(`${BACKEND_API_BASE}/hotels?${params.toString()}`, {
      headers: { "Content-Type": "application/json" },
      cache: "no-store",
    })

    if (!response.ok) {
      throw new Error("Failed to fetch hotel detail")
    }

    const payload = await response.json()
    const items = Array.isArray(payload.items) ? payload.items : []
    const hotel = items[0]
    return hotel ? normalizeHotel(hotel) : null
  } catch (error) {
    console.error("[hotel detail] fetch failed", error)
    return null
  }
}

const fetchHotelReviews = async (hotel: Hotel): Promise<Review[]> =>
  fetchReviewsForTarget({
    targetId: hotel.id,
    targetType: "hotel",
    destinationId: hotel.destinationId,
  })

const InfoBlock = ({ title, value }: { title: string; value?: string | number | null }) => (
  <div className="rounded-3xl border border-border bg-card/60 p-4">
    <p className="text-xs uppercase tracking-[0.4em] text-foreground/50">{title}</p>
    <p className="text-base font-semibold text-foreground">{value || "Đang cập nhật"}</p>
  </div>
)

export default async function HotelDetailPage({ params }: HotelPageProps) {
  const { hotelId } = await params
  const hotel = await fetchHotelDetail(hotelId)
  if (!hotel) {
    notFound()
  }

  const reviews = await fetchHotelReviews(hotel)
  const ratingSummary = buildRatingSummary(reviews)
  const heroImages = mergeResourceImagesWithReviews(hotel.imageUrls, reviews)

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Header />
      <main className="pb-20">
        <section className="border-b border-border bg-background">
          <div className="relative h-[260px] overflow-hidden sm:h-[360px]">
            {heroImages.length ? (
              <>
                <ResourceImageCarousel images={heroImages} alt={hotel.name} className="h-full" />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-black/70 via-black/30 to-transparent" />
              </>
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-muted/60 text-sm font-semibold text-foreground/60">
                Chưa có ảnh khách sạn này
              </div>
            )}
            <button className="absolute right-3 top-3 rounded-full border border-white/40 bg-black/40 px-3 py-1 text-xs uppercase tracking-[0.4em] text-white/80">
              Save
            </button>
          </div>
          <div className="mx-auto max-w-5xl space-y-4 px-4 py-10">
            <p className="text-xs uppercase tracking-[0.4em] text-foreground/50">Hotel</p>
            <h1 className="text-4xl font-bold text-foreground">{hotel.name}</h1>
            <p className="text-foreground/70">{hotel.address || hotel.destination || "Việt Nam"}</p>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            <InfoBlock title="Điểm đến" value={hotel.destination} />
            <InfoBlock title="Đánh giá trung bình" value={hotel.averageRating ? `${hotel.averageRating.toFixed(1)}/5` : null} />
            <InfoBlock title="Giá tham khảo" value={hotel.averagePrice ? `${hotel.averagePrice.toLocaleString()} ₫` : null} />
          </div>
        </section>

        <section className="mx-auto max-w-5xl space-y-10 px-4">
          <ReviewSection
            targetId={hotel.id}
            targetType="hotel"
            targetName={hotel.name}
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
