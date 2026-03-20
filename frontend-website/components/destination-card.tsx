"use client"

import type { MouseEvent } from "react"

import { MapPin, Tag } from "lucide-react"
import Link from "next/link"

import type { Destination } from "@/lib/tourism-types"
import { ResourceImageCarousel } from "@/components/resource-image-carousel"

type DestinationCardProps = Destination & {
  onFocusRequest?: (id: string) => void
}

const withFallback = (value?: string | null, fallback = "") => value?.trim() || fallback

const resolveIdentifier = (value: unknown) => {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value.toString()
  }
  if (typeof value === "string") {
    const trimmed = value.trim()
    if (trimmed) {
      return trimmed
    }
  }
  return ""
}

export function DestinationCard({
  id,
  name,
  region,
  description,
  address,
  province,
  category,
  destinationId,
  imageUrls,
  onFocusRequest,
}: DestinationCardProps) {
  if (!id && destinationId === undefined) return null

  const summary = withFallback(description, "Thông tin đang cập nhật.")
  const categoryLabel = withFallback(category, "Destination")
  const details = withFallback(address, province || "Việt Nam")
  const locationHeading = withFallback(region, province || "Việt Nam")
  const destinationName = withFallback(name, "Bí mật cần khám phá")
  const hasImages = Boolean(imageUrls?.length)
  const detailId = resolveIdentifier(destinationId) || resolveIdentifier(id)
  if (!detailId) return null
  const detailHref = `/destination/${encodeURIComponent(detailId)}`

  const handleAddressClick = (event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault()
    event.stopPropagation()
    onFocusRequest?.(id)
  }

  return (
    <Link href={detailHref} className="group rounded-lg overflow-hidden transition-all duration-300 h-full hover:-translate-y-0.5 hover:shadow-xl">
      <article className="h-full flex flex-col bg-card border border-border hover:border-primary/50">
        <div className="relative h-48 sm:h-56 overflow-hidden bg-muted">
          {hasImages ? (
            <>
              <ResourceImageCarousel images={imageUrls} alt={destinationName} className="absolute inset-0" />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
            </>
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-primary/20 to-secondary/20 flex items-center justify-center">
              <div className="text-center text-muted-foreground space-y-2">
                <MapPin className="w-10 h-10 mx-auto opacity-50" />
                <p className="text-sm px-3 line-clamp-2">{destinationName}</p>
              </div>
            </div>
          )}
          <div className="absolute top-3 right-3 bg-background/80 backdrop-blur px-3 py-1 rounded-full text-xs font-semibold flex items-center gap-1">
            <Tag className="w-3 h-3 text-primary" />
            <span>{categoryLabel}</span>
          </div>
        </div>

        <div className="flex-1 flex flex-col px-4 py-5 gap-3">
          <p className="text-xs uppercase tracking-[0.25em] text-primary/70">{locationHeading}</p>
          <div className="space-y-2">
            <h3 className="text-xl font-semibold text-foreground line-clamp-2">{destinationName}</h3>
            <p className="text-sm text-foreground/70 line-clamp-3">{summary}</p>
          </div>
          <div className="mt-auto pt-3 border-t border-border/60">
            <button
              type="button"
              onClick={handleAddressClick}
              className="w-full inline-flex items-center gap-2 text-sm text-foreground/70 hover:text-primary transition-colors text-left"
            >
              <MapPin className="w-4 h-4" />
              <span>{details}</span>
            </button>
          </div>
        </div>
      </article>
    </Link>
  )
}
