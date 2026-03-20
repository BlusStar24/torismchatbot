import { type NextRequest, NextResponse } from "next/server"
import { getBackendUrl } from "@/lib/backend"
import { extractImageUrlsFromItem } from "@/lib/image-utils"

const REGION_TO_ID: Record<string, number> = {
  North: 1,
  Central: 2,
  South: 3,
}

const normalizeDestinations = (items: any[] = []) =>
  items
    .map((item) => {
      const resolvedId = String(item.id ?? item.destinationId ?? item.destination_id ?? item.elementId ?? item.element_id ?? item.slug ?? "")
      const numericId = Number(resolvedId)
      return {
        ...item,
        id: resolvedId,
        destinationId: Number.isFinite(numericId) ? numericId : undefined,
        imageUrls: extractImageUrlsFromItem(item),
      }
    })
    .filter((item) => Boolean(item.id))

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams
    const search = searchParams.get("search") || undefined
    const region = searchParams.get("region") || undefined
    const category = searchParams.get("category") || undefined
    const limit = searchParams.get("limit") || "24"
    const skip = searchParams.get("skip") || "0"
    const provinceId = searchParams.get("province_id") || searchParams.get("provinceId") || undefined
    const destinationId = searchParams.get("destination_id") || searchParams.get("destinationId") || undefined

    const backendUrl = getBackendUrl()
    console.log("[destinations API] backend URL", backendUrl)

    const params = new URLSearchParams()
    params.append("limit", limit)
    params.append("skip", skip)

    if (search) params.append("q", search)

    if (region && region !== "All Regions") {
      const regionId = REGION_TO_ID[region]
      if (regionId) {
        params.append("region_id", regionId.toString())
      }
    }

    if (category && category !== "All Types") {
      params.append("category", category)
    }

    if (provinceId) {
      params.append("province_id", provinceId)
    }

    if (destinationId) {
      params.append("destination_id", destinationId)
    }

    const requestUrl = `${backendUrl}/api/destinations?${params.toString()}`
    console.log("[destinations API] fetching", requestUrl, Object.fromEntries(params))
    const response = await fetch(requestUrl, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
      },
      next: { revalidate: 300 },
    })

    if (!response.ok) {
      throw new Error(`FastAPI error: ${response.status} ${response.statusText}`)
    }

    const data = await response.json()
    console.log("[destinations API] response meta", data?.meta, "items", Array.isArray(data?.items) ? data.items.length : 0)
    const destinations = normalizeDestinations(data.items)

    return NextResponse.json({
      success: true,
      destinations,
      total: data.meta?.count ?? destinations.length,
      meta: data.meta ?? { count: destinations.length, skip: Number(skip), limit: Number(limit) },
    })
  } catch (error) {
    console.error("Destinations API error:", error)
    return NextResponse.json(
      {
        success: false,
        error: "Failed to fetch destinations",
      },
      { status: 500 },
    )
  }
}
