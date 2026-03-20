"use client"

import { useCallback, useEffect, useMemo, useState } from "react"

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[]
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>
}

const STORAGE_KEY = "travelmate-pwa-install-dismissed"

const isStandaloneMode = () => {
  if (typeof window === "undefined") return false
  return (
    window.matchMedia?.("(display-mode: standalone)")?.matches ||
    (window.navigator as typeof window.navigator & { standalone?: boolean }).standalone === true
  )
}

const isIOSDevice = () => {
  if (typeof window === "undefined") return false
  return /iphone|ipad|ipod/i.test(window.navigator.userAgent)
}

export function PwaInstallPrompt() {
  const [promptEvent, setPromptEvent] = useState<BeforeInstallPromptEvent | null>(null)
  const [visible, setVisible] = useState(false)
  const [isIOS, setIsIOS] = useState(false)

  const alreadyDismissed = useMemo(() => {
    if (typeof window === "undefined") return true
    return localStorage.getItem(STORAGE_KEY) === "true"
  }, [])

  const hidePrompt = useCallback(() => {
    setVisible(false)
    setPromptEvent(null)
    if (typeof window !== "undefined") {
      localStorage.setItem(STORAGE_KEY, "true")
    }
  }, [])

  useEffect(() => {
    if (typeof window === "undefined") return
    if (alreadyDismissed || isStandaloneMode()) return

    setIsIOS(isIOSDevice())

    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault()
      if (isStandaloneMode()) return
      setPromptEvent(event as BeforeInstallPromptEvent)
      setVisible(true)
    }

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt)

    let iosTimer: ReturnType<typeof setTimeout> | undefined

    if (isIOSDevice()) {
      iosTimer = setTimeout(() => {
        if (!isStandaloneMode()) {
          setVisible(true)
        }
      }, 800)
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt)
      if (iosTimer) clearTimeout(iosTimer)
    }
  }, [alreadyDismissed])

  const handleInstall = useCallback(async () => {
    if (!promptEvent) {
      hidePrompt()
      return
    }

    try {
      await promptEvent.prompt()
      await promptEvent.userChoice
    } catch (error) {
      console.error("PWA install prompt failed", error)
    } finally {
      hidePrompt()
    }
  }, [hidePrompt, promptEvent])

  if (!visible) return null

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/20 px-4 pb-6 sm:items-center">
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-5 shadow-2xl">
        <div className="flex items-start gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
            📱
          </div>
          <div className="space-y-1">
            <p className="text-base font-semibold text-foreground">Cài TravelMate Chatbot</p>
            <p className="text-sm text-muted-foreground">
              Thêm ứng dụng vào màn hình chính để trò chuyện nhanh hơn, nhận thông báo và truy cập offline.
            </p>
          </div>
        </div>

        <div className="mt-4 rounded-xl bg-muted/40 p-4 text-sm text-muted-foreground">
          {isIOS ? (
            <ol className="list-decimal space-y-2 pl-4">
              <li>Mở menu chia sẻ (biểu tượng ô vuông có mũi tên lên).</li>
              <li>Chọn "Thêm vào Màn hình chính".</li>
              <li>Xác nhận bằng nút "Thêm".</li>
            </ol>
          ) : (
            <p>Chọn "Cài đặt" để mở hộp thoại cài đặt PWA từ trình duyệt của bạn.</p>
          )}
        </div>

        <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:justify-end">
          <button
            type="button"
            className="inline-flex items-center justify-center rounded-full border border-border px-5 py-2 text-sm font-medium text-muted-foreground transition hover:bg-muted/50"
            onClick={hidePrompt}
          >
            Để sau
          </button>
          <button
            type="button"
            onClick={handleInstall}
            className="inline-flex items-center justify-center rounded-full bg-primary px-6 py-2 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90"
          >
            {isIOS || !promptEvent ? "Đã hiểu" : "Cài đặt"}
          </button>
        </div>
      </div>
    </div>
  )
}
