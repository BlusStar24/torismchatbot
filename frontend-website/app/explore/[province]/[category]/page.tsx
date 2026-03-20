import { ActivityCard } from "@/components/activity-card"
import { FestivalCard } from "@/components/festival-card"
import { HotelCard } from "@/components/hotel-card"
import { RestaurantCard } from "@/components/restaurant-card"
import { ReviewCard } from "@/components/review-card"
import { DestinationKeywordFilter } from "@/components/destination-keyword-filter"
import { ProvinceMap, type ProvinceMapPoint } from "@/components/province-map"
import { FestivalMapList } from "@/components/festival-map-list"
import { ActivityMapList } from "@/components/activity-map-list"
import { RestaurantMapList } from "@/components/restaurant-map-list"
import type { Activity, Destination, Festival, Hotel, Restaurant, Review } from "@/lib/tourism-types"
import { VIETNAM_PROVINCES, CATEGORIES, findProvince } from "@/lib/provinces"
import { getBackendUrl } from "@/lib/backend"
import { getServerLanguage } from "@/lib/server-language"
import { getTranslation, translateWithParams } from "@/lib/i18n"
import { extractImageUrlsFromItem } from "@/lib/image-utils"
import { normalizeReviews as normalizeReviewsFromApi } from "@/lib/reviews-api"

interface CategoryPageProps {
  params: Promise<{ province: string; category: string }>
}

const backendUrl = getBackendUrl()

interface ResourceResult<T> {
  items: T[]
  total: number
}

const toNumber = (value: unknown) => {
  if (value === null || value === undefined || value === "") return undefined
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : undefined
}

const normalizeDestinations = (items: any[] = []): Destination[] =>
  items
    .map((item) => ({
      id: String(item.id ?? item.destinationId ?? item.destination_id ?? item.elementId ?? item.element_id ?? ""),
      destinationId: toNumber(item.destinationId ?? item.destination_id ?? item.id),
      name: item.name ?? "Địa điểm đang cập nhật",
      description: item.description,
      category: item.category,
      address: item.address,
      province: item.province,
      region: item.region,
      provinceId: toNumber(item.provinceId ?? item.province_id),
      latitude: toNumber(item.latitude),
      longitude: toNumber(item.longitude),
      imageUrls: extractImageUrlsFromItem(item),
    }))
    .filter((destination) => destination.id)

const normalizeFestivals = (items: any[] = []): Festival[] =>
  items
    .map((item) => ({
      id: String(item.id ?? item.festivalId ?? item.festival_id ?? ""),
      name: item.name ?? "Lễ hội",
      description: item.description,
      month: item.month,
      destination: item.destination,
      destinationId: toNumber(item.destinationId ?? item.destination_id),
      province: item.province,
      provinceId: toNumber(item.provinceId ?? item.province_id),
      latitude: toNumber(
        item.latitude ?? item.lat ?? item.destinationLatitude ?? item.destination_latitude,
      ),
      longitude: toNumber(
        item.longitude ?? item.lng ?? item.lon ?? item.destinationLongitude ?? item.destination_longitude,
      ),
      imageUrls: extractImageUrlsFromItem(item),
    }))
    .filter((festival) => festival.id)

const normalizeActivities = (items: any[] = []): Activity[] =>
  items
    .map((item) => ({
      id: String(item.id ?? item.activityId ?? item.activity_id ?? ""),
      name: item.name ?? "Hoạt động",
      description: item.description,
      destination: item.destination,
      destinationId: toNumber(item.destinationId ?? item.destination_id),
      province: item.province,
      provinceId: toNumber(item.provinceId ?? item.province_id),
      latitude: toNumber(
        item.latitude ?? item.lat ?? item.destinationLatitude ?? item.destination_latitude,
      ),
      longitude: toNumber(
        item.longitude ?? item.lng ?? item.lon ?? item.destinationLongitude ?? item.destination_longitude,
      ),
      imageUrls: extractImageUrlsFromItem(item),
    }))
    .filter((activity) => activity.id)

const normalizeHotels = (items: any[] = []): Hotel[] =>
  items
    .map((item) => ({
      id: String(item.id ?? item.hotelId ?? item.hotel_id ?? ""),
      name: item.name ?? "Khách sạn",
      address: item.address,
      latitude: toNumber(item.latitude),
      longitude: toNumber(item.longitude),
      averageRating: toNumber(item.averageRating ?? item.average_rating),
      averagePrice: toNumber(item.averagePrice ?? item.average_price),
      destination: item.destination,
      destinationId: toNumber(item.destinationId ?? item.destination_id),
      province: item.province,
      provinceId: toNumber(item.provinceId ?? item.province_id),
    }))
    .filter((hotel) => hotel.id)

const normalizeRestaurants = (items: any[] = []): Restaurant[] =>
  items
    .map((item) => ({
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
      longitude: toNumber(item.longitude ?? item.lng ?? item.lon ?? item.locationLongitude ?? item.location_longitude),
      imageUrls: extractImageUrlsFromItem(item),
    }))
    .filter((restaurant) => restaurant.id)

const normalizeReviews = (items: any[] = []): Review[] => normalizeReviewsFromApi(items)

const toMapPoints = (items: Array<{ id: string; name: string; latitude?: number; longitude?: number; address?: string; city?: string; province?: string; category?: string }>): ProvinceMapPoint[] =>
  items.map((item) => ({
    id: item.id,
    name: item.name,
    latitude: typeof item.latitude === "number" ? item.latitude : undefined,
    longitude: typeof item.longitude === "number" ? item.longitude : undefined,
    address: item.address || item.city || item.province,
    category: item.category,
  }))

const hasMapData = (points: ProvinceMapPoint[]) =>
  points.some((point) => typeof point.latitude === "number" && typeof point.longitude === "number")

async function fetchProvinceResource<T>(
  endpoint: string,
  provinceId: number,
  normalizer: (items: any[]) => T[],
  limit = 200,
): Promise<ResourceResult<T>> {
  const params = new URLSearchParams({
    limit: String(limit),
    skip: "0",
  })

  if (endpoint !== "reviews") {
    params.append("province_id", provinceId.toString())
  }

  const response = await fetch(
    `${backendUrl}/api/${endpoint}?${params.toString()}`,
    {
      headers: { "Content-Type": "application/json" },
      next: { revalidate: 60 },
    }
  )


  if (!response.ok) {
    throw new Error(`FastAPI error: ${response.status} ${response.statusText}`)
  }

  const data = await response.json()

  if (endpoint === "reviews") {
    const items = normalizer(data ?? [])
    return {
      items,
      total: items.length,
    }
  }

  const items = normalizer(data.items ?? [])

  return {
    items,
    total: data.meta?.count ?? items.length ?? 0,
  }
}

export const dynamic = "force-dynamic"
export const revalidate = 0
export const dynamicParams = true

export async function generateStaticParams() {
  return []
}

export default async function CategoryPage({ params }: CategoryPageProps) {
  const { province: provinceId, category: categoryId } = await params
  const province = findProvince(provinceId)
  const category = CATEGORIES.find((c) => c.id === categoryId)
  const language = await getServerLanguage()
  const t = (key: string, defaultValue?: string) => getTranslation(language, key, defaultValue)
  const tp = (key: string, params: Record<string, string | number>) => translateWithParams(language, key, params)
  const categoryLabels = {
    destinations: t("common.destinations", "Destinations"),
    festivals: t("common.festivals", "Festivals"),
    activities: t("common.activities", "Activities"),
    hotels: t("common.hotels", "Hotels"),
    restaurants: t("common.restaurants", "Restaurants"),
    reviews: t("common.reviews", "Reviews"),
  }
  const currentCategoryLabel = category ? categoryLabels[category.id as keyof typeof categoryLabels] ?? category.name : ""

  if (!province || !category) {
    return <div>Page not found</div>
  }

  let destinations: ResourceResult<Destination> | null = null
  let festivals: ResourceResult<Festival> | null = null
  let activities: ResourceResult<Activity> | null = null
  let hotels: ResourceResult<Hotel> | null = null
  let restaurants: ResourceResult<Restaurant> | null = null
  let reviews: ResourceResult<Review> | null = null
  let fetchError: string | null = null

  try {
    switch (categoryId) {
      case "destinations":
        destinations = await fetchProvinceResource("destinations", province.provinceId, normalizeDestinations)
        break
      case "festivals":
        festivals = await fetchProvinceResource("festivals", province.provinceId, normalizeFestivals)
        break
      case "activities":
        activities = await fetchProvinceResource("activities", province.provinceId, normalizeActivities)
        break
      case "hotels":
        hotels = await fetchProvinceResource("hotels", province.provinceId, normalizeHotels)
        break
      case "restaurants":
        restaurants = await fetchProvinceResource("restaurants", province.provinceId, normalizeRestaurants)
        break
      case "reviews":
        reviews = await fetchProvinceResource("reviews", province.provinceId, normalizeReviews)
        break
      default:
        break
    }
  } catch (error) {
    console.error("Failed to load province data", error)
    fetchError = t("exploreCategory.fetchError")
  }

  const hotelMapPoints = hotels ? toMapPoints(hotels.items) : []
  return (
    <main className="flex-1">
      <section className="bg-gradient-to-b from-primary/10 to-background py-12 md:py-16 border-b border-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h1 className="text-4xl md:text-5xl font-bold text-foreground mb-4 text-balance">
            {tp("exploreCategory.heroTitle", { category: currentCategoryLabel, province: province.name })}
          </h1>
          <p className="text-lg text-foreground/70 max-w-2xl text-balance">
            {tp("exploreCategory.heroSubtitle", { category: currentCategoryLabel, province: province.name })}
          </p>
        </div>
      </section>

      <section className="py-12 md:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {fetchError && (
            <div className="p-6 rounded-lg bg-destructive/10 border border-destructive text-center text-destructive mb-8">
              {fetchError}
            </div>
          )}

          {!fetchError && categoryId === "destinations" && destinations && (
            <>
              {destinations.items.length > 0 ? (
                <DestinationKeywordFilter
                  provinceName={province.name}
                  destinations={destinations.items}
                  totalCount={destinations.total}
                />
              ) : (
                <div className="p-6 rounded-lg bg-card border border-border text-center space-y-3">
                  <p className="text-foreground/80 font-semibold">{t("exploreCategory.noData.destinations")}</p>
                  <p className="text-sm text-foreground/60">{t("exploreCategory.emptyDescription")}</p>
                  <a
                    href="/destinations"
                    className="inline-flex items-center justify-center px-6 py-2 rounded-lg bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors"
                  >
                    {t("exploreCategory.viewAllDestinations")}
                  </a>
                </div>
              )}
            </>
          )}

          {!fetchError && categoryId === "festivals" && festivals && (
            <>
              <div className="mb-6 text-sm text-foreground/70">
                {tp("exploreCategory.showing", {
                  current: festivals.items.length,
                  total: festivals.total,
                  category: categoryLabels.festivals,
                  province: province.name,
                })}
              </div>
              {festivals.items.length > 0 ? (
                <FestivalMapList items={festivals.items} provinceName={province.name} />
              ) : (
                <p className="text-center text-foreground/70">{t("exploreCategory.noData.festivals")}</p>
              )}
            </>
          )}

          {!fetchError && categoryId === "activities" && activities && (
            <>
              <div className="mb-6 text-sm text-foreground/70">
                {tp("exploreCategory.showing", {
                  current: activities.items.length,
                  total: activities.total,
                  category: categoryLabels.activities,
                  province: province.name,
                })}
              </div>
              {activities.items.length > 0 ? (
                <ActivityMapList items={activities.items} provinceName={province.name} />
              ) : (
                <p className="text-center text-foreground/70">{t("exploreCategory.noData.activities")}</p>
              )}
            </>
          )}

          {!fetchError && categoryId === "hotels" && hotels && (
            <>
              <div className="mb-6 text-sm text-foreground/70">
                {tp("exploreCategory.showing", {
                  current: hotels.items.length,
                  total: hotels.total,
                  category: categoryLabels.hotels,
                  province: province.name,
                })}
              </div>
              {hasMapData(hotelMapPoints) && (
                <div className="mb-8">
                  <ProvinceMap provinceName={province.name} points={hotelMapPoints} />
                </div>
              )}
              {hotels.items.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {hotels.items.map((hotel) => (
                    <HotelCard key={hotel.id} {...hotel} />
                  ))}
                </div>
              ) : (
                <p className="text-center text-foreground/70">{t("exploreCategory.noData.hotels")}</p>
              )}
            </>
          )}

          {!fetchError && categoryId === "restaurants" && restaurants && (
            <>
              <div className="mb-6 text-sm text-foreground/70">
                {tp("exploreCategory.showing", {
                  current: restaurants.items.length,
                  total: restaurants.total,
                  category: categoryLabels.restaurants,
                  province: province.name,
                })}
              </div>
              {restaurants.items.length > 0 ? (
                <RestaurantMapList items={restaurants.items} provinceName={province.name} />
              ) : (
                <p className="text-center text-foreground/70">{t("exploreCategory.noData.restaurants")}</p>
              )}
            </>
          )}

          {!fetchError && categoryId === "reviews" && reviews && (
            <>
              <div className="mb-6 text-sm text-foreground/70">
                {tp("exploreCategory.showing", {
                  current: reviews.items.length,
                  total: reviews.total,
                  category: categoryLabels.reviews,
                  province: province.name,
                })}
              </div>
              {reviews.items.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {reviews.items.map((review) => (
                    <ReviewCard key={review.id} review={review} />
                  ))}
                </div>
              ) : (
                <p className="text-center text-foreground/70">{t("exploreCategory.noData.reviews")}</p>
              )}
            </>
          )}

          {!fetchError &&
            !["destinations", "festivals", "activities", "hotels", "restaurants", "reviews"].includes(categoryId) && (
              <div className="p-6 rounded-lg bg-card border border-border text-center">
                <p className="text-foreground/70">
                  Content will be populated from your FastAPI backend for {category.name.toLowerCase()} in {province.name}
                </p>
              </div>
            )}
        </div>
      </section>
    </main>
  )
}
