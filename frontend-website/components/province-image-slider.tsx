"use client"

import { useCallback, useEffect, useMemo, useState } from "react"

interface ProvinceImageSliderProps {
  images: string[]
}

export function ProvinceImageSlider({ images }: ProvinceImageSliderProps) {
  const sanitizedImages = useMemo(() => images.filter(Boolean), [images])
  const totalSlides = sanitizedImages.length
  const [activeIndex, setActiveIndex] = useState(0)

  useEffect(() => {
    if (!totalSlides) {
      setActiveIndex(0)
      return
    }
    setActiveIndex((prev) => (prev >= totalSlides ? 0 : prev))
  }, [totalSlides])

  const goToIndex = useCallback(
    (index: number) => {
      if (!totalSlides) return
      const normalized = ((index % totalSlides) + totalSlides) % totalSlides
      setActiveIndex(normalized)
    },
    [totalSlides],
  )

  const goToNext = useCallback(() => {
    goToIndex(activeIndex + 1)
  }, [activeIndex, goToIndex])

  const goToPrev = useCallback(() => {
    goToIndex(activeIndex - 1)
  }, [activeIndex, goToIndex])

  if (!totalSlides) return null

  return (
    <div className="absolute inset-0">
      <img
        src={sanitizedImages[activeIndex]}
        alt=""
        className="absolute inset-0 w-full h-full object-cover transition-opacity duration-500"
      />
      {totalSlides > 1 && (
        <>
          <button
            type="button"
            onClick={goToPrev}
            className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-black/50 p-2 text-white hover:bg-black/70"
            aria-label="Previous slide"
          >
            ‹
          </button>
          <button
            type="button"
            onClick={goToNext}
            className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-black/50 p-2 text-white hover:bg-black/70"
            aria-label="Next slide"
          >
            ›
          </button>
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-2">
            {sanitizedImages.map((_, index) => (
              <button
                key={index}
                type="button"
                onClick={() => goToIndex(index)}
                className={`h-1.5 w-6 rounded-full transition-all ${
                  index === activeIndex ? "bg-white" : "bg-white/40"
                }`}
                aria-label={`Go to slide ${index + 1}`}
              />
            ))}
          </div>
        </>
      )}
    </div>
  )
}
