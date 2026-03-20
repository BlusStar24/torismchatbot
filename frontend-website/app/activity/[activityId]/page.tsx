import { notFound } from "next/navigation"

import { Header } from "@/components/header"
import { Footer } from "@/components/footer"
import { ReviewSection } from "@/components/review-section"
import { ResourceImageCarousel } from "@/components/resource-image-carousel"

import { getBackendApiUrl } from "@/lib/backend"
import type { Activity, Review } from "@/lib/tourism-types"
import { extractImageUrlsFromItem, mergeResourceImagesWithReviews } from "@/lib/image-utils"
import { fetchReviewsForTarget, buildRatingSummary } from "@/lib/reviews-api"

export const dynamic = "force-dynamic"
export const revalidate = 0

const BACKEND_API_BASE = getBackendApiUrl()

interface ActivityPageProps {
  params: Promise<{ activityId: string }>
}

const toNumber = (value: unknown): number | undefined => {
  if (typeof value === "number" && Number.isFinite(value)) return value
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value)
    return Number.isFinite(parsed) ? parsed : undefined
  }
  return undefined
}

const normalizeActivity = (item: any): Activity => ({
  id: String(item.id ?? item.activityId ?? item.activity_id ?? ""),
  name: item.name ?? "Hoạt động",
  description: item.description,
  destination: item.destination,
  destinationId: toNumber(item.destinationId ?? item.destination_id),
  province: item.province,
  provinceId: toNumber(item.provinceId ?? item.province_id),
  latitude: toNumber(item.latitude ?? item.lat ?? item.destinationLatitude ?? item.destination_latitude),
  longitude: toNumber(item.longitude ?? item.lng ?? item.destinationLongitude ?? item.destination_longitude),
  imageUrls: extractImageUrlsFromItem(item),
})

const fetchActivityDetail = async (activityIdParam?: string): Promise<Activity | null> => {
  const resolvedId = activityIdParam?.trim()
  if (!resolvedId) return null

  const params = new URLSearchParams({ limit: "1" })
  params.append("activity_id", resolvedId)

  try {
    const response = await fetch(`${BACKEND_API_BASE}/activities?${params.toString()}`, {
      headers: { "Content-Type": "application/json" },
      cache: "no-store",
    })

    if (!response.ok) {
      throw new Error("Failed to fetch activity detail")
    }

    const payload = await response.json()
    const items = Array.isArray(payload.items) ? payload.items : []
    const activity = items[0]
    return activity ? normalizeActivity(activity) : null
  } catch (error) {
    console.error("[activity detail] fetch failed", error)
    return null
  }
}

const fetchActivityReviews = async (activity: Activity): Promise<Review[]> => {
  return fetchReviewsForTarget({
    targetId: activity.id,
    targetType: "activity",
    destinationId: activity.destinationId,
  })
}

const ActivityMeta = ({ label, value }: { label: string; value?: string | number | null }) => (
  <div className="rounded-3xl border border-border bg-card/60 p-4">
    <p className="text-xs uppercase tracking-[0.4em] text-foreground/50">{label}</p>
    <p className="text-base font-semibold text-foreground">{value || "Đang cập nhật"}</p>
  </div>
)

export default async function ActivityDetailPage({ params }: ActivityPageProps) {
  const { activityId } = await params
  const activity = await fetchActivityDetail(activityId)
  if (!activity) {
    notFound()
  }

  const reviews = await fetchActivityReviews(activity)
  const ratingSummary = buildRatingSummary(reviews)
  const heroImages = mergeResourceImagesWithReviews(activity.imageUrls, reviews)

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Header />
      <main className="pb-20">
        <section className="border-b border-border bg-background">
          <div className="relative h-[260px] overflow-hidden sm:h-[360px]">
            {heroImages.length ? (
              <>
                <ResourceImageCarousel images={heroImages} alt={activity.name} className="h-full" />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-black/80 via-black/40 to-transparent" />
              </>
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-muted/60 text-sm font-semibold text-foreground/60">
                Chưa có ảnh cho hoạt động này
              </div>
            )}
            <button className="absolute right-3 top-3 rounded-full border border-white/40 bg-black/40 px-3 py-1 text-xs uppercase tracking-[0.4em] text-white/80">
              Save
            </button>
          </div>
          <div className="mx-auto flex max-w-5xl flex-col gap-2 px-4 py-8">
            <p className="text-xs uppercase tracking-[0.4em] text-foreground/60">Activity</p>
            <h1 className="text-4xl font-bold text-foreground">{activity.name}</h1>
            <p className="text-sm text-foreground/70">{activity.destination || activity.province || "Việt Nam"}</p>
          </div>
        </section>

        <section className="mx-auto mt-12 max-w-5xl space-y-10 px-4">
          <div className="space-y-4">
            <p className="text-lg text-foreground/80">{activity.description || "Thông tin đang được cập nhật."}</p>
            <div className="grid gap-4 md:grid-cols-3">
              <ActivityMeta label="Điểm đến" value={activity.destination} />
              <ActivityMeta label="Tỉnh/Thành" value={activity.province} />
              <ActivityMeta label="Tọa độ" value={activity.latitude && activity.longitude ? `${activity.latitude}, ${activity.longitude}` : null} />
            </div>
          </div>

          <ReviewSection
            targetId={activity.id}
            targetType="activity"
            targetName={activity.name}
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
