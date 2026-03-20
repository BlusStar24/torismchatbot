import { type NextRequest, NextResponse } from "next/server"
import { getBackendUrl } from "@/lib/backend"

const DEFAULT_USER_ID = process.env.CHAT_DEMO_USER_ID || "web-demo-user"

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const message: string = body.message || body.question
    const sessionId: string | undefined = body.sessionId || body.session_id
    const userId: string = body.userId || body.user_id || DEFAULT_USER_ID

    if (!message || !message.trim()) {
      return NextResponse.json(
        { success: false, error: "Missing chat message" },
        { status: 400 },
      )
    }

    const backendUrl = getBackendUrl()

    const response = await fetch(`${backendUrl}/chat`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        user_id: userId,
        question: message,
        session_id: sessionId,
      }),
    })

    if (!response.ok) {
      throw new Error(`FastAPI error: ${response.status} ${response.statusText}`)
    }

    const data = await response.json()

    return NextResponse.json({
      success: true,
      response: data.answer ?? data.response,
      tool: data.tool,
      mode: data.mode,
      records: data.records ?? [],
      linkCards: data.link_cards ?? data.linkCards ?? [],
    })
  } catch (error) {
    console.error("Chat API error:", error)
    return NextResponse.json(
      {
        success: false,
        error: "Failed to get response from chatbot",
      },
      { status: 500 },
    )
  }
}
