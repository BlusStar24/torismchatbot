"use client"

import Link from "next/link"
import type { Activity } from "@/lib/tourism-types"
import { ResourceImageCarousel } from "@/components/resource-image-carousel"

interface ExperienceCardProps extends Activity {
  index?: number
}

export function ExperienceCard({ name, description, destination, imageUrls }: ExperienceCardProps) {
  const hasImages = Boolean(imageUrls?.length)

  return (
    <div className="rounded-2xl border border-border bg-card overflow-hidden hover:shadow-lg transition">
      <div className="relative h-48 w-full bg-muted">
        {hasImages ? (
          <>
            <ResourceImageCarousel images={imageUrls} alt={name} className="absolute inset-0" />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
          </>
        ) : (
          <div className="absolute inset-0 flex items-center justify-center text-foreground/40 text-sm">
            Hình ảnh đang cập nhật
          </div>
        )}
      </div>

      <div className="p-4 space-y-2">
        <h3 className="text-lg font-semibold text-foreground">{name}</h3>
        <p className="text-sm text-foreground/60 line-clamp-2">{description ?? "No description available yet."}</p>

        {destination && <p className="text-xs text-foreground/50">Location: {destination}</p>}

        <Link href={`/explore`} className="inline-block text-sm font-semibold text-primary hover:underline mt-2">
          View details →
        </Link>
      </div>
    </div>
  )
}
