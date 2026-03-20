import { type NextRequest, NextResponse } from "next/server"

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams
    const search = searchParams.get("search")
    const region = searchParams.get("region")
    const category = searchParams.get("category")
    const limit = searchParams.get("limit") || "50"

    // Get FastAPI backend URL from environment
    const backendUrl = process.env.FASTAPI_BACKEND_URL || "http://localhost:8000"

    // Build query params
    const params = new URLSearchParams()
    if (search) params.append("search", search)
    if (region && region !== "All Regions") params.append("region", region)
    if (category && category !== "All Types") params.append("category", category)
    params.append("limit", limit)

    const response = await fetch(`${backendUrl}/api/destinations?${params.toString()}`, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
      },
      // Cache for 5 minutes
      next: { revalidate: 300 },
    })

    if (!response.ok) {
      throw new Error(`FastAPI error: ${response.statusText}`)
    }

    const data = await response.json()

    return NextResponse.json({
      success: true,
      destinations: data.destinations || [],
      total: data.total || 0,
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
