"use client"

import { useState, useRef, useEffect, type ReactNode } from "react"
import { useChat, type Message } from "@/app/chat-context"
import { ChatSidebar, MobileSidebarToggle } from "@/components/chat-sidebar"
import { LinkCardGrid } from "@/components/link-card-grid"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Send, MapPin, Lightbulb, Compass, Sparkles, Check } from "lucide-react"

const suggestedQueries = [
  { icon: MapPin, text: "Địa điểm phải thăm quan ở Phú Quốc", color: "text-amber-600" },
  { icon: Compass, text: "Lịch trình 7 ngày ở Hồ Chí Minh", color: "text-teal-600" },
  { icon: Lightbulb, text: "Lễ hội khi đi du lịch vào tháng 2 ở Hồ Chí Minh", color: "text-emerald-600" },
  { icon: MapPin, text: "Ẩm thực địa phương ở thành phố Cần Thơ", color: "text-sky-600" },
]

const normalizeBotText = (text: string) =>
  text
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/&nbsp;/g, " ")
    .replace(/\r/g, "")
    .trim()

const applyInlineFormatting = (text: string): ReactNode[] => {
  const parts = text.split(/(\*\*.*?\*\*)/)
  return parts.map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={`strong-${index}`} className="font-semibold text-emerald-700">
          {part.slice(2, -2)}
        </strong>
      )
    }
    return part
  })
}

const renderBotMessage = (rawText: string): ReactNode => {
  const normalized = normalizeBotText(rawText)
  if (!normalized) return null

  const lines = normalized.split("\n").map((line) => line.trim()).filter(Boolean)
  if (lines.length === 0) return normalized

  const elements: ReactNode[] = []
  let unorderedItems: string[] = []
  let orderedItems: { label: number; text: string }[] = []

  const flushUnordered = () => {
    if (!unorderedItems.length) return
    const list = unorderedItems
    unorderedItems = []
    elements.push(
      <ul key={`ul-${elements.length}`} className="ml-4 list-disc space-y-1 text-sm sm:text-base">
        {list.map((item, idx) => (
          <li key={`ul-item-${idx}`}>{applyInlineFormatting(item)}</li>
        ))}
      </ul>,
    )
  }

  const flushOrdered = () => {
    if (!orderedItems.length) return
    const list = orderedItems
    orderedItems = []
    const startIndex = list[0]?.label ?? 1
    elements.push(
      <ol
        key={`ol-${elements.length}`}
        className="ml-4 list-decimal space-y-1 text-sm sm:text-base"
        start={startIndex}
      >
        {list.map((item, idx) => (
          <li key={`ol-item-${idx}`}>{applyInlineFormatting(item.text)}</li>
        ))}
      </ol>,
    )
  }

  lines.forEach((line) => {
    const headingMatch = line.match(/^#{2,6}\s*(.*)/)
    if (headingMatch) {
      flushUnordered()
      flushOrdered()
      elements.push(
        <p key={`heading-${elements.length}`} className="text-sm font-semibold uppercase text-emerald-600 sm:text-xs">
          {applyInlineFormatting(headingMatch[1].trim())}
        </p>,
      )
      return
    }

    if (/^[-*•]\s+/.test(line)) {
      unorderedItems.push(line.replace(/^[-*•]\s+/, ""))
      return
    }

    const orderedMatch = line.match(/^(\d+)\.\s+(.*)/)
    if (orderedMatch) {
      orderedItems.push({ label: Number(orderedMatch[1]), text: orderedMatch[2] })
      return
    }

    flushUnordered()
    flushOrdered()
    elements.push(
      <p key={`paragraph-${elements.length}`} className="text-sm sm:text-base">
        {applyInlineFormatting(line)}
      </p>,
    )
  })

  flushUnordered()
  flushOrdered()

  return <div className="space-y-2">{elements}</div>
}

const coerceTimestamp = (value?: Date | string | number | null) => {
  if (!value) return null
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value
  }
  const candidate = typeof value === "number" ? new Date(value) : new Date(String(value))
  return Number.isNaN(candidate.getTime()) ? null : candidate
}

const formatMessageTimestamp = (value?: Date | string | number | null) => {
  const date = coerceTimestamp(value)
  if (!date) return ""
  try {
    return new Intl.DateTimeFormat("vi-VN", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    }).format(date)
  } catch (error) {
    console.warn("Không thể định dạng thời gian tin nhắn:", error)
    return date.toLocaleString()
  }
}

export function ChatInterface() {
  const {
    currentMessages,
    addMessage,
    modelOptions,
    selectedModelOption,
    setSelectedModel,
  } = useChat()
  const [input, setInput] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const messagesEndRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [currentMessages])

  const handleSendMessage = async (text?: string) => {
    if (isLoading) return
    const messageText = text || input.trim()
    if (!messageText) return

    const userMessage: Message = {
      id: Date.now().toString(),
      text: messageText,
      sender: "user",
      timestamp: new Date(),
    }
    setInput("")
    setIsLoading(true)

    try {
      await addMessage(userMessage)
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <div className={`transition-all duration-200 ${sidebarOpen ? "w-64" : "w-0"}`}>
        <ChatSidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      </div>

      <div className="flex flex-1 flex-col">
        {/* Header */}
        <div className="border-b border-emerald-200 bg-white/80 backdrop-blur-sm dark:border-slate-700 dark:bg-slate-800/80">
          <div className="flex items-center justify-between px-4 py-4 sm:px-6">
            <MobileSidebarToggle isOpen={sidebarOpen} onToggle={() => setSidebarOpen(!sidebarOpen)} />
            <h1 className="flex-1 text-center text-lg font-bold text-gradient">TravelMate VietNam</h1>
            <div className="w-8" />
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto">
          <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6">
            <div className="space-y-4">
              {currentMessages.map((message) => {
                const isUser = message.sender === "user"
                const formattedTimestamp = formatMessageTimestamp(message.timestamp)
                const timestampLabel = isUser ? "Khách hỏi lúc" : "Chatbot trả lời lúc"
                return (
                  <div key={message.id} className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
                    <div
                      className={`max-w-xs rounded-2xl px-4 py-3 sm:max-w-md lg:max-w-lg ${isUser
                        ? "bg-gradient-to-r from-teal-500 to-emerald-600 text-white shadow-md"
                        : "border border-emerald-200 bg-white text-foreground shadow-sm dark:border-slate-600 dark:bg-slate-800"
                        }`}
                    >
                      {isUser ? (
                        <p className="text-sm sm:text-base text-right">{message.text}</p>
                      ) : (
                        <>
                          {message.text.includes("<b>") || message.text.includes("<br>") ? (
                            <div
                              className="space-y-2 text-sm sm:text-base"
                              dangerouslySetInnerHTML={{ __html: message.text }}
                            />
                          ) : (
                            renderBotMessage(message.text)
                          )}
                          {message.linkCards && message.linkCards.length > 0 && (
                            <LinkCardGrid cards={message.linkCards} />
                          )}
                        </>
                      )}
                      {formattedTimestamp && (
                        <p
                          className={`mt-2 text-[10px] uppercase tracking-wide ${isUser
                            ? "text-white/80 text-right"
                            : "text-emerald-600 dark:text-emerald-200"
                            }`}
                        >
                          {timestampLabel} {formattedTimestamp}
                        </p>
                      )}
                    </div>
                  </div>
                )
              })}
              {isLoading && (
                <div className="flex justify-start">
                  <div className="rounded-2xl border border-emerald-200 bg-white px-4 py-3 dark:border-slate-600 dark:bg-slate-800">
                    <div className="flex gap-2">
                      <div className="h-2 w-2 animate-bounce rounded-full bg-teal-500" />
                      <div className="animation-delay-200 h-2 w-2 animate-bounce rounded-full bg-teal-500" />
                      <div className="animation-delay-400 h-2 w-2 animate-bounce rounded-full bg-teal-500" />
                    </div>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>
          </div>
        </div>

        {/* Suggested Queries */}
        {currentMessages.length === 1 && (
          <div className="border-t border-emerald-200 bg-white/80 backdrop-blur-sm dark:border-slate-700 dark:bg-slate-800/80">
            <div className="mx-auto max-w-4xl px-4 py-4 sm:px-6">
              <p className="mb-3 text-sm font-medium text-muted-foreground">Hãy hỏi tôi:</p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {suggestedQueries.map((query, index) => {
                  const Icon = query.icon
                  return (
                    <button
                      key={index}
                      onClick={() => handleSendMessage(query.text)}
                      className="group flex items-center gap-3 rounded-lg border border-emerald-200 bg-white px-3 py-2 text-left text-sm transition-all hover:border-emerald-400 hover:bg-emerald-50 dark:border-slate-600 dark:bg-slate-800 dark:hover:bg-slate-700"
                    >
                      <Icon className={`h-4 w-4 flex-shrink-0 ${query.color}`} />
                      <span className="text-foreground line-clamp-1">{query.text}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        )}

        {/* Input Area */}
        <div className="border-t border-emerald-200 bg-white/80 backdrop-blur-sm dark:border-slate-700 dark:bg-slate-800/80">
          <div className="mx-auto max-w-4xl px-4 py-4 sm:px-6">
            <div className="flex gap-2">
              <Input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyPress={(e) => e.key === "Enter" && handleSendMessage()}
                placeholder="Hỏi tôi về bất cứ điều gì về du lịch..."
                disabled={isLoading}
                className="flex-1 rounded-full border-emerald-200 focus-visible:ring-teal-500 dark:border-slate-600"
              />
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={isLoading}
                    className="rounded-full border-emerald-200 px-3 font-medium text-emerald-700 hover:border-emerald-400 hover:bg-emerald-50 dark:border-slate-600 dark:text-slate-100 dark:hover:bg-slate-700"
                  >
                    <Sparkles className="mr-2 h-4 w-4" />
                    <span className="hidden sm:inline">{selectedModelOption.label}</span>
                    <span className="sm:hidden">Model</span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-64">
                  <DropdownMenuLabel>Chọn model</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  {modelOptions.map((option) => {
                    const isActive = option.id === selectedModelOption.id
                    return (
                      <DropdownMenuItem
                        key={option.id}
                        onClick={() => setSelectedModel(option.id)}
                        className="flex flex-col items-start gap-1 py-2"
                      >
                        <div className="flex w-full items-center justify-between text-sm font-semibold">
                          <span>{option.label}</span>
                          {isActive && <Check className="h-4 w-4 text-teal-600" />}
                        </div>
                        <p className="text-xs text-muted-foreground">{option.description}</p>
                      </DropdownMenuItem>
                    )
                  })}
                </DropdownMenuContent>
              </DropdownMenu>
              <Button
                onClick={() => handleSendMessage()}
                disabled={isLoading || !input.trim()}
                size="icon"
                className="rounded-full bg-gradient-to-r from-teal-500 to-emerald-600 hover:from-teal-600 hover:to-emerald-700"
              >
                <Send className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
