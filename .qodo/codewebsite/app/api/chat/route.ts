import { type NextRequest, NextResponse } from "next/server"

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { message, language, conversationHistory } = body

    // Get FastAPI backend URL from environment
    const backendUrl = process.env.FASTAPI_BACKEND_URL || "http://localhost:8000"

    const response = await fetch(`${backendUrl}/api/chat`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        message,
        language,
        conversation_history: conversationHistory,
      }),
    })

    if (!response.ok) {
      throw new Error(`FastAPI error: ${response.statusText}`)
    }

    const data = await response.json()

    return NextResponse.json({
      success: true,
      response: data.response,
      suggestions: data.suggestions || [],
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
