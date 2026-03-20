"use client"

import Link from "next/link"
import type { MouseEvent } from "react"
import { MapPin, Star, UtensilsCrossed } from "lucide-react"

import type { Restaurant } from "@/lib/tourism-types"
import { ResourceImageCarousel } from "@/components/resource-image-carousel"

type RestaurantCardProps = Restaurant & {
  onFocusRequest?: (id: string) => void
}

export function RestaurantCard({
  id,
  name,
  description,
  cuisine,
  category,
  address,
  city,
  averageRating,
  province,
  imageUrls,
  onFocusRequest,
}: RestaurantCardProps) {
  const locationLabel = address || city || province || "Việt Nam"
  const hasImages = Boolean(imageUrls?.length)
  const handleLocationClick = (event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault()
    event.stopPropagation()
    if (!id) return
    onFocusRequest?.(id)
  }

  const href = id ? `/restaurant/${encodeURIComponent(id)}` : undefined

  const content = (
    <div className="h-full rounded-lg border border-border bg-card flex flex-col overflow-hidden transition hover:-translate-y-0.5 hover:shadow-lg">
      <div className="relative h-40 bg-muted">
        {hasImages ? (
          <>
            <ResourceImageCarousel images={imageUrls} alt={name} className="absolute inset-0" />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
          </>
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-accent/80 gap-2">
            <UtensilsCrossed className="w-8 h-8" />
            <p className="text-sm font-semibold uppercase tracking-widest">Restaurant</p>
          </div>
        )}
        <div className="absolute top-3 left-3 inline-flex items-center gap-2 rounded-full bg-background/80 px-3 py-1 text-xs font-semibold text-accent">
          <UtensilsCrossed className="w-3.5 h-3.5" /> Restaurant
        </div>
      </div>
      <div className="p-4 flex flex-col gap-3 flex-1">
        <h3 className="text-lg font-bold text-foreground">{name}</h3>
        <p className="text-sm text-foreground/70 flex-1">{description || "Chưa có mô tả chi tiết."}</p>
        <div className="space-y-2 text-sm text-foreground/70">
          {(cuisine || category) && (
            <p>
              {cuisine && <span className="font-semibold">{cuisine}</span>}
              {cuisine && category ? " • " : ""}
              {category}
            </p>
          )}
          <button
            type="button"
            onClick={handleLocationClick}
            className="flex items-center gap-2 text-left w-full hover:text-accent text-foreground/70"
          >
            <MapPin className="w-4 h-4 text-accent" />
            <span>{locationLabel}</span>
          </button>
          <p className="flex items-center gap-2">
            <Star className="w-4 h-4 text-yellow-500" />
            <span>{averageRating ? `${averageRating.toFixed(1)} / 5.0` : "Chưa có đánh giá"}</span>
          </p>
        </div>
      </div>
    </div>
  )

  if (!href) {
    return content
  }

  return (
    <Link href={href} className="block focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/60">
      {content}
    </Link>
  )
}
