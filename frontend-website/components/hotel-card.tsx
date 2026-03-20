import Link from "next/link"
import { MapPin, Star, Wallet } from "lucide-react"

import type { Hotel } from "@/lib/tourism-types"

type HotelCardProps = Hotel

const formatPrice = (value?: number) => {
  if (!value) return "Đang cập nhật"
  return new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND", maximumFractionDigits: 0 }).format(value)
}

export function HotelCard({ id, name, address, averageRating, averagePrice, province }: HotelCardProps) {
  const href = id ? `/hotel/${encodeURIComponent(id)}` : undefined

  const content = (
    <div className="h-full rounded-lg border border-border bg-card p-4 flex flex-col gap-3 transition hover:-translate-y-0.5 hover:shadow-lg">
      <div>
        <p className="text-xs uppercase font-semibold text-primary/70 tracking-wider">Hotel</p>
        <h3 className="text-lg font-bold text-foreground">{name}</h3>
      </div>
      <p className="text-sm text-foreground/70 flex items-center gap-2">
        <MapPin className="w-4 h-4 text-primary" />
        <span>{address || province || "Việt Nam"}</span>
      </p>
      <div className="flex flex-col gap-2 text-sm text-foreground/80">
        <p className="flex items-center gap-2">
          <Star className="w-4 h-4 text-yellow-500" />
          <span>{averageRating ? `${averageRating.toFixed(1)} / 5.0` : "Chưa có đánh giá"}</span>
        </p>
        <p className="flex items-center gap-2">
          <Wallet className="w-4 h-4 text-secondary" />
          <span>{formatPrice(averagePrice)}</span>
        </p>
      </div>
    </div>
  )

  if (!href) {
    return content
  }

  return (
    <Link href={href} className="block focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/60">
      {content}
    </Link>
  )
}
