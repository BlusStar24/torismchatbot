"use client"

import { useMemo } from "react"
import { useLanguage } from "@/hooks/use-language"

const TICKER_MESSAGES = {
  vi: {
    label: "Lời nhắc hệ thống",
    content:
      "Hiện tại, dữ liệu khu vực miền Nam đã có nhưng vẫn đang tiếp tục được hoàn thiện. Dữ liệu cho miền Trung và miền Bắc đang được cập nhật. Rất mong quý khách thông cảm — chúng tôi sẽ bổ sung đầy đủ trong thời gian sớm nhất.",
  },
  en: {
    label: "System Message",
    content:
      "Data for the Southern region is available but still being improved. Information for the Central and Northern regions is currently being updated. We kindly ask for your understanding — the complete dataset will be available soon.",
  },
}

export function ExploreTicker() {
  const { language, isLoaded } = useLanguage()

  const activeMessage = useMemo(() => {
    if (!isLoaded) return TICKER_MESSAGES.en
    return language === "vi" ? TICKER_MESSAGES.vi : TICKER_MESSAGES.en
  }, [language, isLoaded])

  if (!isLoaded) return null

  return (
    <div className="bg-primary/10 border-b border-primary/20 py-3">
      <div className="relative overflow-hidden">
        <div className="marquee whitespace-nowrap text-primary text-sm font-medium gap-12 px-4">

          {/* strip 1 */}
          <div className="flex items-center gap-3">
            <span className="font-semibold">{activeMessage.label}:</span>
            <span className="text-primary/80">{activeMessage.content}</span>
          </div>

          {/* strip 2 – duplicate để tạo loop hoàn hảo */}
          <div className="flex items-center gap-3">
            <span className="font-semibold">{activeMessage.label}:</span>
            <span className="text-primary/80">{activeMessage.content}</span>
          </div>

        </div>

        {/* gradient edges */}
        <div className="pointer-events-none absolute inset-y-0 left-0 w-8 bg-gradient-to-r from-primary/10 to-transparent" />
        <div className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-primary/10 to-transparent" />
      </div>
    </div>
  )
}
