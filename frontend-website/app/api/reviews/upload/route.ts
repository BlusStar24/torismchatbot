import { NextResponse } from "next/server"

import { getBackendUrl } from "@/lib/backend"

const stripTrailingSlash = (value: string) => value.replace(/\/+$/, "")
const stripEndingApi = (value: string) => value.replace(/\/api$/i, "")

const resolveBackendHost = () => stripEndingApi(stripTrailingSlash(getBackendUrl()))
const resolveReviewsBase = () => {
  const host = resolveBackendHost()
  return host.endsWith("/reviews") ? host : `${host}/reviews`
}

export async function POST(request: Request) {
  try {
    const backendBase = resolveReviewsBase()
    const formData = await request.formData()

    const targetUrl = `${backendBase}/upload`
    console.log("[reviews upload proxy] POST ->", targetUrl)
    const response = await fetch(targetUrl, {
      method: "POST",
      body: formData,
    })

    if (!response.ok) {
      const errorText = await response.text()
      throw new Error(`FastAPI error: ${response.status} ${response.statusText} - ${errorText}`)
    }

    const data = await response.json()
    return NextResponse.json(data)
  } catch (error) {
    console.error("[reviews upload proxy] POST failed", error)
    return NextResponse.json({ success: false, error: "Failed to upload review photo" }, { status: 500 })
  }
}
