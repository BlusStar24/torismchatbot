"use client"

import Link from "next/link"
import type { MouseEvent } from "react"
import { CalendarDays, MapPin } from "lucide-react"

import type { Festival } from "@/lib/tourism-types"
import { ResourceImageCarousel } from "@/components/resource-image-carousel"

type FestivalCardProps = Festival & {
  onFocusRequest?: (id: string) => void
}

export function FestivalCard({
  id,
  name,
  description,
  month,
  destination,
  province,
  imageUrls,
  onFocusRequest,
}: FestivalCardProps) {
  const locationLabel = destination || province || "Việt Nam"
  const hasImages = Boolean(imageUrls?.length)
  const handleLocationClick = (event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault()
    event.stopPropagation()
    if (!id) return
    onFocusRequest?.(id)
  }

  const href = id ? `/festival/${encodeURIComponent(id)}` : undefined

  const content = (
    <div className="h-full rounded-lg border border-border bg-card flex flex-col overflow-hidden transition hover:-translate-y-0.5 hover:shadow-lg">
      <div className="relative h-40 bg-muted">
        {hasImages ? (
          <>
            <ResourceImageCarousel images={imageUrls} alt={name} className="absolute inset-0" />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
          </>
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-secondary/70 gap-2">
            <CalendarDays className="w-8 h-8" />
            <p className="text-sm font-semibold">Festival</p>
          </div>
        )}
        <div className="absolute top-3 left-3 inline-flex items-center gap-1 rounded-full bg-background/80 px-3 py-1 text-xs font-semibold text-secondary">
          Festival
        </div>
      </div>
      <div className="flex flex-col gap-3 p-4 flex-1">
        <div>
          <h3 className="text-lg font-bold text-foreground">{name}</h3>
        </div>
        <p className="text-sm text-foreground/70 flex-1">{description || "Đang cập nhật mô tả chi tiết."}</p>
        <div className="space-y-2 text-sm text-foreground/70">
          {month && (
            <p className="flex items-center gap-2">
              <CalendarDays className="w-4 h-4 text-secondary" />
              <span>{month}</span>
            </p>
          )}
          <button
            type="button"
            onClick={handleLocationClick}
            className="flex items-center gap-2 text-left w-full hover:text-secondary text-foreground/70"
          >
            <MapPin className="w-4 h-4 text-secondary" />
            <span>{locationLabel}</span>
          </button>
        </div>
      </div>
    </div>
  )

  if (!href) {
    return content
  }

  return (
    <Link href={href} className="block focus:outline-none focus-visible:ring-2 focus-visible:ring-secondary/60">
      {content}
    </Link>
  )
}
