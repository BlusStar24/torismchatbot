import { NextResponse, type NextRequest } from "next/server"
import { getBackendUrl } from "@/lib/backend"

const stripTrailingSlash = (value: string) => value.replace(/\/+$/, "")
const stripEndingApi = (value: string) => value.replace(/\/api$/i, "")

const resolveBackendHost = () => stripEndingApi(stripTrailingSlash(getBackendUrl()))

// ALWAYS → /reviews
const resolveReviewsBase = () => {
  const host = resolveBackendHost()
  return host.endsWith("/reviews") ? host : `${host}/reviews`
}

const buildQueryString = (params: URLSearchParams) => {
  const qs = params.toString()
  return qs ? `?${qs}` : ""
}

export async function GET(request: NextRequest) {
  try {
    const backendBase = resolveReviewsBase()   // FIX: remove /api/reviews

    const proxyParams = new URLSearchParams()
    const sourceParams = request.nextUrl.searchParams

    const allowedParams = ["destination_id", "target_id", "target_type", "skip", "limit"]
    allowedParams.forEach((key) => {
      const value = sourceParams.get(key)
      if (value !== null) proxyParams.set(key, value)
    })

    const targetUrl = `${backendBase}${buildQueryString(proxyParams)}`
    console.log("[reviews API proxy][GET] ->", targetUrl)

    const response = await fetch(targetUrl, {
      method: "GET",
      headers: { "Content-Type": "application/json" },
      cache: "no-store",
    })

    if (!response.ok) throw new Error(`FastAPI error: ${response.status} ${response.statusText}`)

    const data = await response.json()
    return NextResponse.json(data)

  } catch (error) {
    console.error("[reviews API proxy] GET failed", error)
    return NextResponse.json({ success: false, error: "Failed to fetch reviews" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const backendBase = resolveReviewsBase() // ALWAYS /reviews
    const payload = await request.json()

    console.log("[reviews API proxy][POST] ->", backendBase, payload)

    const response = await fetch(backendBase, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    })

    if (!response.ok) {
      const errorText = await response.text()
      throw new Error(`FastAPI error: ${response.status} ${response.statusText} - ${errorText}`)
    }

    const data = await response.json()
    return NextResponse.json(data, { status: 201 })

  } catch (error) {
    console.error("[reviews API proxy] POST failed", error)
    return NextResponse.json({ success: false, error: "Failed to submit review" }, { status: 500 })
  }
}
