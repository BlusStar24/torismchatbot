"use client"

import { Star } from "lucide-react"
import type { Review } from "@/lib/tourism-types"
import { useTranslation } from "@/hooks/use-translation"

function StarRating({ rating, max = 5 }: { rating: number; max?: number }) {
  const fullStars = Math.floor(rating)
  const halfStar = rating % 1 !== 0
  const emptyStars = max - fullStars - (halfStar ? 1 : 0)

  return (
    <div className="flex items-center">
      {[...Array(fullStars)].map((_, i) => (
        <Star key={`full-${i}`} className="w-5 h-5 text-yellow-400 fill-current" />
      ))}
      {halfStar && <Star key="half" className="w-5 h-5 text-yellow-400 fill-current" />}
      {[...Array(emptyStars)].map((_, i) => (
        <Star key={`empty-${i}`} className="w-5 h-5 text-gray-300 fill-current" />
      ))}
    </div>
  )
}

interface ReviewCardProps {
  review: Review
}

export function ReviewCard({ review }: ReviewCardProps) {
  const { t } = useTranslation()

  return (
    <div className="bg-card border border-border rounded-lg p-4 my-4">
      <div className="flex items-start">
        <div className="flex-1">
          {/* Rating + Source */}
          <div className="flex items-center mb-2">
            <StarRating rating={review.rating} />
            {review.user_id && (
              <span className="text-sm text-foreground/70 ml-2">{review.user_id}</span>
            )}
          </div>

          {/* Title */}
          {review.title && (
            <h3 className="font-semibold text-lg">{review.title}</h3>
          )}

          {/* Comment */}
          <p className="text-foreground/80 mt-1">{review.comment}</p>

          {/* Date */}
          <div className="text-xs text-foreground/60 mt-2">
            {new Date(review.created_at).toLocaleDateString()}
          </div>
        </div>
      </div>

      {/* Photos */}
      {review.photos && review.photos.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-3">
          {review.photos.map((photo, i) => (
            <img
              key={i}
              src={photo.url}
              alt={photo.caption ?? review.title ?? "Review photo"}
              className="h-24 w-24 rounded-xl object-cover"
            />
          ))}
        </div>
      )}
    </div>
  )
}
