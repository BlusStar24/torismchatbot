import { type NextRequest, NextResponse } from "next/server"

export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { id } = params

    // Get FastAPI backend URL from environment
    const backendUrl = process.env.FASTAPI_BACKEND_URL || "http://localhost:8000"

    const response = await fetch(`${backendUrl}/api/destinations/${id}`, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
      },
      next: { revalidate: 3600 }, // Cache for 1 hour
    })

    if (!response.ok) {
      if (response.status === 404) {
        return NextResponse.json({ success: false, error: "Destination not found" }, { status: 404 })
      }
      throw new Error(`FastAPI error: ${response.statusText}`)
    }

    const data = await response.json()

    return NextResponse.json({
      success: true,
      destination: data,
    })
  } catch (error) {
    console.error("Destination detail API error:", error)
    return NextResponse.json(
      {
        success: false,
        error: "Failed to fetch destination",
      },
      { status: 500 },
    )
  }
}
