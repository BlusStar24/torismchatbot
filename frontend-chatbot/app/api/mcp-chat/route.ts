"use server"

import { NextResponse } from "next/server"
import { MCP_BASE_URL } from "@/lib/environment"

const normalizeUrl = (value?: string | null) => {
  if (!value) return undefined
  const trimmed = value.trim()
  if (!trimmed) return undefined
  return trimmed.replace(/\/+$/, "")
}

const resolveMcpBase = () => {
  const explicit =
    process.env.MCP_API_URL ||
    process.env.NEXT_PUBLIC_MCP_API_URL ||
    process.env.API_URL ||
    process.env.NEXT_PUBLIC_API_URL
  return normalizeUrl(explicit) || MCP_BASE_URL || "http://localhost:8000"
}

const MCP_CHAT_URL = `${resolveMcpBase()}/chat/`

export async function POST(request: Request) {
  let payload: unknown
  try {
    payload = await request.json()
    console.log("🛰️ [mcp-chat] incoming payload", payload)
  } catch (error) {
    return NextResponse.json(
      { error: "Payload không hợp lệ. Vui lòng gửi JSON." },
      { status: 400 },
    )
  }

  try {
    const response = await fetch(MCP_CHAT_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    })

    const contentType = response.headers.get("content-type") || "application/json"
    const rawBody = await response.text()

    return new NextResponse(rawBody, {
      status: response.status,
      headers: { "content-type": contentType },
    })
  } catch (error) {
    console.error("❌ Proxy MCP chat error:", error)
    return NextResponse.json(
      { error: "Không thể kết nối tới máy chủ MCP nội bộ." },
      { status: 502 },
    )
  }
}
