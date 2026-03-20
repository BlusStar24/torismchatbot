"use client"

import clsx from "clsx"

interface ImageCollageProps {
  images?: string[]
  fallbackLabel?: string
  className?: string
}

const Placeholder = ({ label }: { label?: string }) => (
  <div className="flex h-full w-full items-center justify-center rounded-3xl border border-dashed border-border bg-muted/60 text-sm font-semibold text-foreground/60">
    {label || "Chưa có ảnh"}
  </div>
)

export function ImageCollage({ images = [], fallbackLabel, className }: ImageCollageProps) {
  if (!images.length) {
    return <Placeholder label={fallbackLabel} />
  }

  const [primary, ...rest] = images
  const sideImages = rest.slice(0, 2)
  const extraCount = Math.max(0, images.length - (1 + sideImages.length))

  return (
    <div className={clsx("grid gap-4 md:grid-cols-[2fr,1fr]", className)}>
      <div className="relative h-64 rounded-3xl overflow-hidden border border-border bg-muted md:h-96">
        <img src={primary} alt={fallbackLabel} className="h-full w-full object-cover" loading="lazy" />
      </div>
      <div className="hidden md:grid grid-rows-2 gap-4">
        {sideImages.map((image, index) => (
          <div key={`${image}-${index}`} className="relative rounded-3xl overflow-hidden border border-border bg-muted">
            <img src={image} alt={`${fallbackLabel} ${index + 2}`} className="h-full w-full object-cover" loading="lazy" />
            {extraCount > 0 && index === sideImages.length - 1 && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/50 text-lg font-semibold text-white">
                +{extraCount}
              </div>
            )}
          </div>
        ))}
        {sideImages.length === 0 && <Placeholder label={fallbackLabel} />}
      </div>
    </div>
  )
}
