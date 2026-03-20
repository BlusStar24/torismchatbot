"use client"

import { useMemo, useState } from "react"
import { MessageCircle, X, ExternalLink, AlertCircle, Loader2 } from "lucide-react"

const DEFAULT_CHATBOT_URL = "https://chatbot.bluestarxc.dpdns.org/"

export function ChatbotWidget() {
  const [isOpen, setIsOpen] = useState(false)
  const [hasLoaded, setHasLoaded] = useState(false)
  const [hasError, setHasError] = useState(false)

  const chatbotUrl = useMemo(() => {
    const envUrl = (process.env.NEXT_PUBLIC_CHATBOT_URL || DEFAULT_CHATBOT_URL).trim()
    return envUrl || DEFAULT_CHATBOT_URL
  }, [])

  return (
    <>
      <button
        onClick={() => setIsOpen((prev) => !prev)}
        className="fixed bottom-6 right-6 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg transition hover:scale-110 hover:bg-primary/90"
        aria-label="Mở chatbot"
      >
        {isOpen ? <X className="h-6 w-6" /> : <MessageCircle className="h-6 w-6" />}
      </button>

      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 backdrop-blur-sm md:items-center">
          <div className="relative w-full max-w-2xl overflow-hidden rounded-3xl bg-card text-card-foreground shadow-2xl">
            <div className="flex items-center justify-between border-b border-border bg-primary px-4 py-3 text-primary-foreground">
              <div>
                <p className="text-base font-semibold">TravelMate Chatbot</p>
                <p className="text-xs opacity-80">Trợ lý AI hỗ trợ hành trình của bạn</p>
              </div>
              <button
                onClick={() => setIsOpen(false)}
                className="rounded-full p-2 transition hover:bg-primary/80"
                aria-label="Đóng chatbot"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="relative h-[70vh] min-h-[420px] w-full bg-muted">
              {!hasLoaded && !hasError && (
                <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 text-muted-foreground">
                  <Loader2 className="h-6 w-6 animate-spin" />
                  <p className="text-sm font-medium">Đang khởi động chatbot...</p>
                </div>
              )}

              {hasError && (
                <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-card/95 px-6 text-center text-card-foreground">
                  <AlertCircle className="h-8 w-8 text-destructive" />
                  <p className="text-sm font-semibold">Không thể tải chatbot ngay lúc này.</p>
                  <p className="text-xs text-muted-foreground">Vui lòng mở chatbot ở tab mới.</p>
                </div>
              )}

              <iframe
                key={chatbotUrl}
                src={chatbotUrl}
                title="TravelMate Chatbot"
                className="h-full w-full border-0"
                allow="clipboard-write; microphone; fullscreen"
                loading="lazy"
                onLoad={() => {
                  setHasLoaded(true)
                  setHasError(false)
                }}
                onError={() => {
                  setHasError(true)
                  setHasLoaded(false)
                }}
              />
            </div>

            <div className="flex flex-col gap-2 border-t border-border px-4 py-3 text-sm text-muted-foreground md:flex-row md:items-center md:justify-between">
              <span>Nhấn "Mở toàn màn hình" để trải nghiệm đầy đủ.</span>
              <a
                href={chatbotUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90"
              >
                <ExternalLink className="h-4 w-4" />
                Mở toàn màn hình
              </a>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
