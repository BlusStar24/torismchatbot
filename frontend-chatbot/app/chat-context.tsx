"use client"

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react"
import { useAuth } from "@/app/auth-context"
import {
  API_BASE_URL,
  CF_ASK_ENDPOINT,
  MCP_CHAT_ENDPOINT,
  RAG_CHAT_ENDPOINT,
  normalizeUrl,
} from "@/lib/environment"

export interface LinkCard {
  title: string
  href: string
  subtitle?: string
  province?: string
  description?: string
  image?: string
  goal?: string
  sourceTool?: string
}

export interface Message {
  id: string
  text: string
  sender: "user" | "bot"
  timestamp: Date
  linkCards?: LinkCard[]
}

export interface Conversation {
  id: string
  title: string
  sessionId: string
  messages: Message[]
  createdAt: Date
  updatedAt: Date
}

interface ChatContextType {
  conversations: Conversation[]
  currentConversationId: string | null
  currentMessages: Message[]
  createConversation: (title?: string) => Promise<void>
  setCurrentConversation: (id: string) => void
  addMessage: (message: Message) => Promise<void>
  deleteConversation: (id: string) => Promise<void>
  updateConversationTitle: (id: string, title: string) => void
  modelOptions: ModelOption[]
  selectedModel: ModelId
  selectedModelOption: ModelOption
  setSelectedModel: (modelId: ModelId) => void
}

interface SessionSummary {
  session_id: string
  title: string
  created_at?: string
  last_message?: string
  last_time?: string
}

interface HistoryMessage {
  id?: string
  sender: "user" | "bot"
  text: string
  timestamp?: string
}

type ModelId = "rag" | "cloudflare" | "gemini"

interface ModelOption {
  id: ModelId
  label: string
  description: string
}

const MODEL_OPTIONS: ModelOption[] = [
  {
    id: "rag",
    label: "TravelMate Multi-Stage RAG",
    description: "Pipeline nhiều giai đoạn + tri thức địa phương.",
  },
  {
    id: "cloudflare",
    label: "Cloudflare Worker",
    description: "RAG ưu tiên tốc độ.",
  },
  {
    id: "gemini",
    label: "TravelMate VietNam MCP",
    description: "MCP server, ưu tiên sự chính xác 'Thinking'",
  },
]

const ChatContext = createContext<ChatContextType | undefined>(undefined)

const truncate = (value: string, length = 160) =>
  value.length > length ? `${value.slice(0, length)}…` : value

const DEFAULT_TITLE_PATTERN = /^(phiên|hộp thoại|cuộc trò chuyện)/i
const formatTitleFromMessage = (value?: string) => {
  if (!value) return undefined
  const normalized = value.replace(/\s+/g, " ").trim()
  if (!normalized) return undefined
  const title = normalized.slice(0, 42)
  return normalized.length > 42 ? `${title}…` : title
}
const shouldAutoRename = (title?: string) => !title || DEFAULT_TITLE_PATTERN.test(title)

const looksLikeJson = (value: string) => {
  const trimmed = value.trim()
  if (!trimmed) return false
  const first = trimmed[0]
  const last = trimmed[trimmed.length - 1]
  return (first === "{" && last === "}") || (first === "[" && last === "]")
}

const extractTextFromPayload = (payload: unknown): string | undefined => {
  if (payload == null) return undefined

  if (typeof payload === "string") {
    const trimmed = payload.trim()
    if (!trimmed) return undefined
    if (looksLikeJson(trimmed)) {
      try {
        const parsed = JSON.parse(trimmed)
        const nested = extractTextFromPayload(parsed)
        if (nested) return nested
      } catch {
        /* ignore */
      }
    }
    return trimmed
  }

  if (Array.isArray(payload)) {
    for (const item of payload) {
      const candidate = extractTextFromPayload(item)
      if (candidate) return candidate
    }
    return undefined
  }

  if (typeof payload !== "object") return undefined

  const record = payload as Record<string, unknown>
  const prioritizedKeys = [
    "answer",
    "content",
    "output_text",
    "outputText",
    "text",
    "result",
    "response",
    "message",
    "data",
    "output",
    "choices",
    "candidates",
    "delta",
  ]

  for (const key of prioritizedKeys) {
    if (key in record) {
      const candidate = extractTextFromPayload(record[key])
      if (candidate) return candidate
    }
  }

  if ("messages" in record && Array.isArray(record.messages)) {
    for (const item of record.messages) {
      if (item && typeof item === "object" && "role" in item) {
        const role = String((item as { role?: unknown }).role || "").toLowerCase()
        if (role && role !== "assistant") {
          continue
        }
      }
      const candidate = extractTextFromPayload(item)
      if (candidate) return candidate
    }
  }

  return undefined
}

const WEBSITE_BASE_URL =
  normalizeUrl(process.env.NEXT_PUBLIC_WEBSITE_BASE_URL) ||
  (() => {
    try {
      const parsed = new URL(API_BASE_URL)
      return `${parsed.protocol}//${parsed.host}`
    } catch {
      return undefined
    }
  })()

const absolutizeHref = (value: string): string => {
  if (!value) return ""
  if (/^https?:\//i.test(value)) {
    return value
  }
  const normalizedPath = value.startsWith("/") ? value : `/${value}`
  if (!WEBSITE_BASE_URL) {
    return normalizedPath.replace(/\/+/g, "/")
  }
  return `${WEBSITE_BASE_URL}${normalizedPath}`.replace(/([^:]\/)\/+/g, "$1")
}

const parseModelAnswer = (payload: unknown): string | undefined => {
  const raw = extractTextFromPayload(payload)
  if (!raw) return undefined
  const cleaned = raw.replace(/^assistant\s*(?:[:\-]\s*)?/i, "").trim()
  if (!cleaned) return undefined
  return cleaned
}

const normalizeLinkCard = (raw: any): LinkCard | null => {
  if (!raw || typeof raw !== "object") return null
  const candidateTitle = (raw.title ?? raw.name ?? raw.label ?? "") as string
  const title = typeof candidateTitle === "string" ? candidateTitle.trim() : ""
  const hrefValue = (raw.href ?? raw.url ?? raw.permalink ?? "") as string
  const hrefRaw = typeof hrefValue === "string" ? hrefValue.trim() : ""
  if (!title || !hrefRaw) return null

  const href = absolutizeHref(hrefRaw)

  const subtitle = typeof raw.subtitle === "string" && raw.subtitle.trim()
    ? raw.subtitle.trim()
    : typeof raw.address === "string" && raw.address.trim()
      ? raw.address.trim()
      : undefined

  const province = typeof raw.province === "string" && raw.province.trim()
    ? raw.province.trim()
    : typeof raw.region === "string" && raw.region.trim()
      ? raw.region.trim()
      : undefined

  const description = typeof raw.description === "string" && raw.description.trim()
    ? raw.description.trim()
    : undefined

  const image = typeof raw.image === "string" && raw.image.trim()
    ? raw.image.trim()
    : typeof raw.image_url === "string" && raw.image_url.trim()
      ? raw.image_url.trim()
      : undefined

  const goal = typeof raw.goal === "string" && raw.goal.trim() ? raw.goal.trim() : undefined
  const sourceTool =
    (typeof raw.sourceTool === "string" && raw.sourceTool.trim()
      ? raw.sourceTool.trim()
      : typeof raw.source_tool === "string" && raw.source_tool.trim()
        ? raw.source_tool.trim()
        : undefined)

  return {
    title,
    href,
    subtitle,
    province,
    description,
    image,
    goal,
    sourceTool,
  }
}

const extractLinkCards = (payload: unknown): LinkCard[] => {
  if (!payload || typeof payload !== "object") return []
  const rawData =
    (payload as Record<string, unknown>).link_cards ??
    (payload as Record<string, unknown>).linkCards
  if (!Array.isArray(rawData)) return []
  return rawData
    .map((item) => normalizeLinkCard(item))
    .filter((card): card is LinkCard => Boolean(card))
}

interface BotReplyPayload {
  text: string
  linkCards: LinkCard[]
  raw?: unknown
}

const buildBotReplyPayload = (payload: unknown, fallbackText: string): BotReplyPayload => {
  const answer = parseModelAnswer(payload)
  return {
    text: (answer && answer.trim()) || fallbackText,
    linkCards: extractLinkCards(payload),
    raw: payload,
  }
}

async function readJson<T>(response: Response): Promise<T> {
  const raw = await response.text()

  if (!response.ok) {
    throw new Error(
      `HTTP ${response.status}: ${response.statusText || "Request failed"} – ${truncate(raw)}`,
    )
  }

  if (!raw) {
    return {} as T
  }

  try {
    return JSON.parse(raw) as T
  } catch {
    throw new Error(`Response is not valid JSON: ${truncate(raw)}`)
  }
}

const createGreeting = (): Message => ({
  id: `intro-${Math.random().toString(36).slice(2, 10)}-${Date.now()}`,
  text: "Xin chào! 👋 Tôi là trợ lý du lịch của bạn. Bạn muốn khám phá nơi nào hôm nay?",
  sender: "bot",
  timestamp: new Date(),
})

export function ChatProvider({ children }: { children: ReactNode }) {
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [currentConversationId, setCurrentConversationId] = useState<string | null>(null)
  const { user } = useAuth()
  const loadedSessionsRef = useRef<Set<string>>(new Set())
  const [selectedModel, setSelectedModel] = useState<ModelId>("cloudflare")

  const userId = useMemo(() => {
    if (!user) return "guest"
    return user.id || user.email || "guest"
  }, [user])

  const selectedModelOption = useMemo(
    () => MODEL_OPTIONS.find((option) => option.id === selectedModel) ?? MODEL_OPTIONS[0],
    [selectedModel],
  )

  const currentMessages = useMemo(
    () => conversations.find((conversation) => conversation.id === currentConversationId)?.messages || [],
    [conversations, currentConversationId],
  )

  const loadHistory = useCallback(
    async (sessionId: string) => {
      if (!sessionId || !userId || userId === "guest" || loadedSessionsRef.current.has(sessionId)) return
      loadedSessionsRef.current.add(sessionId)
      try {
        const params = new URLSearchParams({ user_id: userId })
        const response = await fetch(
          `${API_BASE_URL}/session/history/${sessionId}?${params.toString()}`,
        )
        const data = await readJson<{ messages?: HistoryMessage[] }>(response)
        const history: Message[] = (data.messages || []).map((item, index) => {
          const timestamp = item.timestamp ? new Date(item.timestamp) : new Date()
          return {
            id: item.id || `${sessionId}-${item.sender}-${index}`,
            sender: item.sender,
            text: item.text,
            timestamp,
          }
        })

        if (history.length === 0) return

        setConversations((prev) =>
          prev.map((conversation) =>
            conversation.sessionId === sessionId
              ? {
                ...conversation,
                messages: history,
                updatedAt: history[history.length - 1]?.timestamp || conversation.updatedAt,
                title:
                  shouldAutoRename(conversation.title) && history.length
                    ? formatTitleFromMessage(history.find((item) => item.sender === "user")?.text) ||
                    conversation.title
                    : conversation.title,
              }
              : conversation,
          ),
        )
      } catch (error) {
        console.error("⚠️ Không thể tải lịch sử hội thoại:", error)
        loadedSessionsRef.current.delete(sessionId)
      }
    },
    [userId],
  )

  const createConversation = useCallback(
    async (title: string = "Hộp thoại mới") => {
      if (!userId || userId === "guest") return

      try {
        const response = await fetch(`${API_BASE_URL}/session/new`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title,
            user_id: userId,
          }),
        })

        const data = await readJson<{ session: SessionSummary }>(response)
        const session = data.session

        if (!session?.session_id) {
          throw new Error("Thiếu session_id trong phản hồi của máy chủ")
        }

        const now = new Date()
        const createdAt = session.created_at ? new Date(session.created_at) : now

        const newConversation: Conversation = {
          id: session.session_id,
          title: session.title || title,
          sessionId: session.session_id,
          messages: [createGreeting()],
          createdAt,
          updatedAt: now,
        }

        setConversations((prev) => [newConversation, ...prev])
        setCurrentConversationId(newConversation.id)
        console.log("🆕 Đã tạo session:", newConversation.sessionId)
      } catch (error) {
        console.error("❌ Lỗi khi tạo session mới:", error)
        throw error
      }
    },
    [userId],
  )

  const fetchSessions = useCallback(
    async (activeUserId: string) => {
      try {
        const params = new URLSearchParams({ user_id: activeUserId })
        const response = await fetch(`${API_BASE_URL}/session/list?${params.toString()}`)
        const data = await readJson<SessionSummary[]>(response)

        if (!Array.isArray(data) || data.length === 0) {
          try {
            await createConversation("Cuộc trò chuyện đầu tiên")
          } catch (error) {
            console.error("❌ Không thể tạo phiên mặc định đầu tiên:", error)
          }
          return
        }

        const restored: Conversation[] = data.map((item) => ({
          id: item.session_id,
          title:
            formatTitleFromMessage(item.last_message?.replace(/^\[[^\]]+\]\s*/, "")) ||
            item.title ||
            `Phiên ${item.session_id.slice(0, 6)}`,
          sessionId: item.session_id,
          messages: [createGreeting()],
          createdAt: item.created_at ? new Date(item.created_at) : new Date(),
          updatedAt: item.last_time ? new Date(item.last_time) : new Date(),
        }))

        setConversations(restored)
        const firstId = restored[0]?.id ?? null
        setCurrentConversationId(firstId)
        if (firstId) {
          loadHistory(firstId)
        }
      } catch (error) {
        console.error("⚠️ Không thể tải danh sách session:", error)
        try {
          await createConversation("Phiên mặc định")
        } catch (createError) {
          console.error("❌ Không thể tạo phiên mặc định:", createError)
        }
      }
    },
    [createConversation, loadHistory],
  )

  useEffect(() => {
    if (!userId || userId === "guest") {
      setConversations([])
      setCurrentConversationId(null)
      loadedSessionsRef.current.clear()
      return
    }

    loadedSessionsRef.current.clear()
    fetchSessions(userId)
  }, [userId, fetchSessions])

  const sendQuestion = useCallback(
    async (question: string, sessionId: string): Promise<BotReplyPayload> => {
      let memoryContext = ""
      console.log("🛰️ sendQuestion", {
        model: selectedModel,
        sessionId,
        hasQuestion: Boolean(question),
        userId,
      })

      if (selectedModel === "cloudflare") {
        try {
          const recallResponse = await fetch(`${API_BASE_URL}/session/recall`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              session_id: sessionId,
              user_id: userId,
              query: question,
            }),
          })
          const recallData = await readJson<{ results?: string[] }>(recallResponse)
          memoryContext = (recallData?.results || []).join("\n")
        } catch (error) {
          console.warn("⚠️ Không thể tải memory context cho Cloudflare:", error)
        }
      }

      try {
        if (selectedModel === "cloudflare") {
          const askResponse = await fetch(CF_ASK_ENDPOINT, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              question,
              memoryContext,
            }),
          })
          const askData = await readJson<unknown>(askResponse)
          return buildBotReplyPayload(askData, "Xin lỗi, tôi không thể trả lời câu hỏi này.")
        }

        if (selectedModel === "gemini") {
          console.log("🛰️ sendQuestion → MCP payload", {
            user_id: userId,
            session_id: sessionId,
          })
          const askResponse = await fetch(MCP_CHAT_ENDPOINT, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              user_id: userId,
              question,
              session_id: sessionId,
            }),
          })
          const askData = await readJson<unknown>(askResponse)
          return buildBotReplyPayload(askData, "Xin lỗi, tôi chưa có câu trả lời phù hợp.")
        }

        if (selectedModel === "rag") {
          const askResponse = await fetch(RAG_CHAT_ENDPOINT, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              user_id: userId,
              question,
              session_id: sessionId,
              return_debug: false,
            }),
          })
          const askData = await readJson<unknown>(askResponse)
          return buildBotReplyPayload(askData, "Xin lỗi, tôi chưa có câu trả lời phù hợp.")
        }

        return { text: "Model hiện tại chưa được hỗ trợ.", linkCards: [] }
      } catch (error) {
        console.error("⚠️ Lỗi khi gửi câu hỏi tới máy chủ AI:", error)
        return { text: "Đã xảy ra lỗi khi kết nối máy chủ AI.", linkCards: [] }
      }
    },
    [selectedModel, userId],
  )

  const addMessage = useCallback(
    async (message: Message) => {
      if (!currentConversationId) return
      const conversation = conversations.find((item) => item.id === currentConversationId)
      if (!conversation) return

      setConversations((prev) =>
        prev.map((item) => {
          if (item.id !== currentConversationId) return item
          const updatedMessages = [...item.messages, message]
          return {
            ...item,
            messages: updatedMessages,
            updatedAt: new Date(),
            title:
              message.sender === "user" && shouldAutoRename(item.title)
                ? formatTitleFromMessage(message.text) || item.title
                : item.title,
          }
        }),
      )

      if (message.sender === "user") {
        const thinkingMessage: Message = {
          id: `thinking-${Date.now()}`,
          text: "💬 Quý khách vui lòng đợi một chút, chatbot đang suy nghĩ câu trả lời...",
          sender: "bot",
          timestamp: new Date(),
        }

        setConversations((prev) =>
          prev.map((item) =>
            item.id === currentConversationId
              ? { ...item, messages: [...item.messages, thinkingMessage] }
              : item
          )
        )
        const botReply = await sendQuestion(message.text, conversation.sessionId)

        const formattedReply = botReply.text
          .replace(/\*\*(.*?)\*\*/g, "<b>$1</b>")
          .replace(/\n/g, "<br>")
        const botMessage: Message = {
          id: `${Date.now()}`,
          text: formattedReply,
          sender: "bot",
          timestamp: new Date(),
          linkCards: botReply.linkCards,
        }

        const userTimestampIso =
          message.timestamp instanceof Date && !Number.isNaN(message.timestamp.getTime())
            ? message.timestamp.toISOString()
            : new Date().toISOString()
        const botTimestampIso = botMessage.timestamp.toISOString()

        setConversations((prev) =>
          prev.map((item) =>
            item.id === currentConversationId
              ? {
                ...item,
                messages: [
                  ...item.messages.filter((m) => !m.id.startsWith("thinking-")),
                  botMessage,
                ],
                updatedAt: new Date(),
              }
              : item
          )
        )

        try {
          await fetch(`${API_BASE_URL}/session/remember`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              session_id: conversation.sessionId,
              user_id: userId,
              user_input: message.text,
              ai_output: botReply.text,
              model: selectedModelOption.label,
              user_timestamp: userTimestampIso,
              bot_timestamp: botTimestampIso,
            }),
          })
          console.log("💾 Đã lưu hội thoại:", conversation.sessionId)
        } catch (error) {
          console.warn("⚠️ Không thể lưu message:", error)
        }
      }
    },
    [conversations, currentConversationId, sendQuestion, userId, selectedModelOption],
  )

  const setCurrentConversation = useCallback(
    (id: string) => {
      setCurrentConversationId(id)
      loadHistory(id)
    },
    [loadHistory],
  )

  const deleteConversation = useCallback(
    async (id: string) => {
      if (!userId || userId === "guest") return
      const target = conversations.find((conversation) => conversation.id === id)
      if (!target) return

      try {
        const params = new URLSearchParams({ user_id: userId })
        const response = await fetch(`${API_BASE_URL}/session/${target.sessionId}?${params.toString()}`, {
          method: "DELETE",
        })
        const data = await readJson<{ status?: string; message?: string }>(response)
        if (data.status !== "ok") {
          throw new Error(data.message || "Xóa session thất bại")
        }
        setConversations((prev) => {
          const filtered = prev.filter((conversation) => conversation.id !== id)
          const nextActive =
            id === currentConversationId ? filtered[0]?.id ?? null : currentConversationId
          setCurrentConversationId(nextActive)
          return filtered
        })
        loadedSessionsRef.current.delete(target.sessionId)
      } catch (error) {
        console.error("❌ Không thể xóa session:", error)
        throw error
      }
    },
    [conversations, currentConversationId, userId],
  )

  const updateConversationTitle = useCallback((id: string, title: string) => {
    setConversations((prev) =>
      prev.map((conversation) =>
        conversation.id === id ? { ...conversation, title } : conversation,
      ),
    )
  }, [])

  const value = useMemo<ChatContextType>(
    () => ({
      conversations,
      currentConversationId,
      currentMessages,
      createConversation,
      setCurrentConversation,
      addMessage,
      deleteConversation,
      updateConversationTitle,
      modelOptions: MODEL_OPTIONS,
      selectedModel,
      selectedModelOption,
      setSelectedModel,
    }),
    [
      conversations,
      currentConversationId,
      currentMessages,
      createConversation,
      addMessage,
      deleteConversation,
      updateConversationTitle,
      selectedModel,
      selectedModelOption,
      setSelectedModel,
    ],
  )

  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>
}

export function useChat() {
  const context = useContext(ChatContext)
  if (!context) throw new Error("useChat phải được sử dụng bên trong ChatProvider")
  return context
}

export function useChatContext() {
  return useChat()
}
