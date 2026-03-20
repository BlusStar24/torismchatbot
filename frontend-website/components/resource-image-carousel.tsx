"use client"

import { useCallback, useEffect, useMemo, useState, type MouseEvent } from "react"
import clsx from "clsx"

interface ResourceImageCarouselProps {
  images?: string[]
  alt?: string
  className?: string
}

export function ResourceImageCarousel({ images = [], alt = "", className }: ResourceImageCarouselProps) {
  const sanitizedImages = useMemo(() => images.filter(Boolean), [images])
  const totalSlides = sanitizedImages.length
  const [activeIndex, setActiveIndex] = useState(0)

  useEffect(() => {
    setActiveIndex((current) => {
      if (!totalSlides) return 0
      return current >= totalSlides ? 0 : current
    })
  }, [totalSlides])

  const goToIndex = useCallback(
    (index: number) => {
      if (!totalSlides) return
      const normalized = ((index % totalSlides) + totalSlides) % totalSlides
      setActiveIndex(normalized)
    },
    [totalSlides],
  )

  const handlePrev = (event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault()
    event.stopPropagation()
    goToIndex(activeIndex - 1)
  }

  const handleNext = (event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault()
    event.stopPropagation()
    goToIndex(activeIndex + 1)
  }

  const handleIndicatorClick = (event: MouseEvent<HTMLButtonElement>, index: number) => {
    event.preventDefault()
    event.stopPropagation()
    goToIndex(index)
  }

  if (!totalSlides) return null

  return (
    <div className={clsx("relative h-full w-full overflow-hidden", className)}>
      <img
        src={sanitizedImages[activeIndex]}
        alt={alt}
        className="h-full w-full object-cover"
        loading="lazy"
      />

      {totalSlides > 1 && (
        <>
          <button
            type="button"
            onClick={handlePrev}
            aria-label="Previous image"
            className="pointer-events-auto absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-black/50 p-2 text-white transition hover:bg-black/70"
          >
            ‹
          </button>
          <button
            type="button"
            onClick={handleNext}
            aria-label="Next image"
            className="pointer-events-auto absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-black/50 p-2 text-white transition hover:bg-black/70"
          >
            ›
          </button>
          <div className="pointer-events-auto absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-1">
            {sanitizedImages.map((value, index) => (
              <button
                key={`${value}-${index}`}
                type="button"
                aria-label={`Go to image ${index + 1}`}
                onClick={(event) => handleIndicatorClick(event, index)}
                className={clsx(
                  "h-1.5 w-5 rounded-full transition-all",
                  index === activeIndex ? "bg-white" : "bg-white/40",
                )}
              />
            ))}
          </div>
        </>
      )}
    </div>
  )
}
