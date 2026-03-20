import { type NextRequest, NextResponse } from "next/server"
import { getBackendUrl } from "@/lib/backend"

const normalize = (items: any[] = []) =>
  items.map((item) => ({
    ...item,
    id: String(item.id ?? item.destinationId ?? item.destination_id ?? ""),
  }))

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams
    const q = searchParams.get("q")

    if (!q || q.length < 2) {
      return NextResponse.json({
        success: true,
        results: [],
      })
    }

    const backendUrl = getBackendUrl()
    const params = new URLSearchParams({ q, limit: "8" })

    const response = await fetch(`${backendUrl}/api/destinations?${params.toString()}`, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
      },
      next: { revalidate: 600 },
    })

    if (!response.ok) {
      throw new Error(`FastAPI error: ${response.status} ${response.statusText}`)
    }

    const data = await response.json()

    return NextResponse.json({
      success: true,
      results: normalize(data.items),
    })
  } catch (error) {
    console.error("Search API error:", error)
    return NextResponse.json(
      {
        success: false,
        error: "Failed to perform search",
      },
      { status: 500 },
    )
  }
}
