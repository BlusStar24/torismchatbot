import { type NextRequest, NextResponse } from "next/server"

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

    // Get FastAPI backend URL from environment
    const backendUrl = process.env.FASTAPI_BACKEND_URL || "http://localhost:8000"

    const response = await fetch(`${backendUrl}/api/search?q=${encodeURIComponent(q)}`, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
      },
      next: { revalidate: 600 }, // Cache for 10 minutes
    })

    if (!response.ok) {
      throw new Error(`FastAPI error: ${response.statusText}`)
    }

    const data = await response.json()

    return NextResponse.json({
      success: true,
      results: data.results || [],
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
