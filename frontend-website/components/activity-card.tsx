"use client"

import Link from "next/link"
import type { MouseEvent } from "react"
import { Activity as ActivityIcon, MapPin } from "lucide-react"

import type { Activity } from "@/lib/tourism-types"
import { ResourceImageCarousel } from "@/components/resource-image-carousel"

type ActivityCardProps = Activity & {
  onFocusRequest?: (id: string) => void
}

export function ActivityCard({ id, name, description, destination, province, imageUrls, onFocusRequest }: ActivityCardProps) {
  const locationLabel = destination || province || "Việt Nam"
  const hasImages = Boolean(imageUrls?.length)
  const handleLocationClick = (event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault()
    event.stopPropagation()
    if (!id) return
    onFocusRequest?.(id)
  }

  const href = id ? `/activity/${encodeURIComponent(id)}` : undefined

  const content = (
    <div className="h-full rounded-lg border border-border bg-card flex flex-col overflow-hidden transition hover:-translate-y-0.5 hover:shadow-lg">
      <div className="relative h-40 bg-muted">
        {hasImages ? (
          <>
            <ResourceImageCarousel images={imageUrls} alt={name} className="absolute inset-0" />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
          </>
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-primary/70 gap-2">
            <ActivityIcon className="w-8 h-8" />
            <p className="text-sm font-semibold uppercase tracking-widest">Activity</p>
          </div>
        )}
        <div className="absolute top-3 left-3 inline-flex items-center gap-2 rounded-full bg-background/80 px-3 py-1 text-xs font-semibold text-primary">
          <ActivityIcon className="w-3.5 h-3.5" /> Activity
        </div>
      </div>
      <div className="p-4 flex flex-col gap-3 flex-1">
        <h3 className="text-lg font-bold text-foreground">{name}</h3>
        <p className="text-sm text-foreground/70 flex-1">{description || "Hoạt động đang được cập nhật."}</p>
        <button
          type="button"
          onClick={handleLocationClick}
          className="text-sm text-foreground/70 flex items-center gap-2 text-left hover:text-primary"
        >
          <MapPin className="w-4 h-4 text-primary" />
          <span>{locationLabel}</span>
        </button>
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
