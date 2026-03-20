"use client"

import { useMemo, useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import type { Review, RatingSummary } from "@/lib/tourism-types"
import { ReviewCard } from "@/components//review-card"
import { ReviewForm } from "@/components/review-form"

interface ReviewSectionProps {
  targetId?: string | number
  targetType?: Review["target_type"]
  targetName?: string
  reviews: Review[]
  rating: RatingSummary
  popularMentions: string[]
}


const RATING_FILTERS = [
  { label: "All ratings", value: "all" },
  { label: "5 stars", value: "5" },
  { label: "4 stars", value: "4" },
  { label: "3 stars", value: "3" },
  { label: "2 stars", value: "2" },
  { label: "1 star", value: "1" },
]

const SORT_OPTIONS = [
  { label: "Most relevant", value: "relevant" },
  { label: "Highest rating", value: "highest" },
]

const buildRatingSummary = (reviews: Review[]) => {
  const distribution: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }
  let sum = 0
  let count = 0
  reviews.forEach((review) => {
    if (typeof review.rating !== "number" || Number.isNaN(review.rating)) return
    sum += review.rating
    count += 1
    const bucket = Math.max(1, Math.min(5, Math.round(review.rating)))
    distribution[bucket] = (distribution[bucket] ?? 0) + 1
  })
  return {
    average: count ? sum / count : 0,
    total: count,
    distribution,
  }
}

const extractPopularMentions = (reviews: Review[], limit = 8): string[] => {
  const stopwords = new Set([
    "the",
    "and",
    "with",
    "this",
    "that",
    "from",
    "have",
    "your",
    "will",
    "they",
    "just",
    "very",
    "when",
    "then",
    "also",
    "here",
    "into",
    "about",
    "tour",
    "tours",
    "place",
    "visit",
    "good",
    "best",
    "one",
    "những",
    "đi",
    "đã",
    "và",
    "cho",
    "của",
  ])
  const entries = new Map<string, number>()
  const wordPattern = /[a-zA-ZÀ-ỹĐđ]{3,}/g
  reviews.forEach((review) => {
    const content = (review.comment ?? "").toLowerCase()
    const matches = content.match(wordPattern)
    if (!matches) return
    matches.forEach((word) => {
      if (stopwords.has(word)) return
      entries.set(word, (entries.get(word) ?? 0) + 1)
    })
  })
  return Array.from(entries.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([word]) => word)
}

export function ReviewSection({ targetId, targetType = "destination", targetName, reviews }: ReviewSectionProps) {
  const router = useRouter()
  const [searchTerm, setSearchTerm] = useState("")
  const [ratingFilter, setRatingFilter] = useState("all")
  const [sortOption, setSortOption] = useState("relevant")
  const [reviewList, setReviewList] = useState<Review[]>(reviews)
  const hasTarget =
    targetId !== undefined &&
    targetId !== null &&
    `${targetId}`.trim() !== "" &&
    (typeof targetId !== "number" || Number.isFinite(targetId))

  useEffect(() => {
    setReviewList(reviews)
  }, [reviews])

  const ratingSummary = useMemo(() => buildRatingSummary(reviewList), [reviewList])
  const mentionKeywords = useMemo(() => extractPopularMentions(reviewList), [reviewList])

  const handleReviewCreated = (review: Review) => {
    setReviewList((prev) => [review, ...prev])
    router.refresh()
  }

  const filteredReviews = useMemo(() => {
    const normalizedSearch = searchTerm.trim().toLowerCase()
    const ratingTarget = ratingFilter === "all" ? null : Number(ratingFilter)

    const items = reviewList
      .filter((review) => {
        if (!review) return false
        if (ratingTarget && Math.floor(review.rating ?? 0) !== ratingTarget) {
          return false
        }
        if (!normalizedSearch) return true
        const haystack = `${review.title ?? ""} ${review.comment ?? ""}`.toLowerCase()
        return haystack.includes(normalizedSearch)
      })
      .map((review) => ({ ...review }))

    if (sortOption === "highest") {
      items.sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0))
    }

    return items
  }, [reviewList, ratingFilter, searchTerm, sortOption])

  const averageLabel = Number.isFinite(ratingSummary.average) ? ratingSummary.average.toFixed(1) : "0.0"
  const totalReviews = ratingSummary.total || reviewList.length

  const distributionEntries = [5, 4, 3, 2, 1].map((rating) => {
    const count = ratingSummary.distribution[rating] ?? 0
    const ratio = totalReviews ? (count / totalReviews) * 100 : 0
    return { rating, count, ratio }
  })

  return (
    <section id="reviews" className="border-t border-border px-4 py-16 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto space-y-8">
        <div className="space-y-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div>
              <p className="text-xs uppercase tracking-[0.5em] text-foreground/60">Contribute</p>
              <h2 className="text-3xl font-bold text-foreground">See what travelers are saying</h2>
              <p className="text-sm text-foreground/70">
                {totalReviews ? `${totalReviews.toLocaleString()} reviews` : "Reviews will appear soon."}
              </p>
            </div>
            {hasTarget && (
              <div className="flex flex-wrap gap-3">
                <ReviewForm
                  targetId={targetId!}
                  targetType={targetType}
                  targetName={targetName}
                  destinationId={targetType === "destination" && typeof targetId === "number" ? targetId : undefined}
                  onSuccess={handleReviewCreated}
                />
              </div>
            )}
          </div>
        </div>

        <div className="grid gap-6 md:grid-cols-[1.2fr,0.8fr]">
          <div className="space-y-3">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex-1">
                <label className="sr-only" htmlFor="review-search">
                  Search reviews
                </label>
                <input
                  id="review-search"
                  type="search"
                  value={searchTerm}
                  onChange={(event) => setSearchTerm(event.target.value)}
                  placeholder="Search reviews..."
                  className="w-full rounded-full border border-border bg-background px-4 py-3 text-sm text-foreground placeholder:text-foreground/50 focus:border-primary focus:outline-none"
                />
              </div>
              <div className="flex gap-3">
                <select
                  value={ratingFilter}
                  onChange={(event) => setRatingFilter(event.target.value)}
                  className="rounded-full border border-border bg-background px-4 py-3 text-xs font-semibold uppercase tracking-[0.3em] text-foreground focus:border-primary focus:outline-none"
                >
                  {RATING_FILTERS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
                <select
                  value={sortOption}
                  onChange={(event) => setSortOption(event.target.value)}
                  className="rounded-full border border-border bg-background px-4 py-3 text-xs font-semibold uppercase tracking-[0.3em] text-foreground focus:border-primary focus:outline-none"
                >
                  {SORT_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            {mentionKeywords.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {mentionKeywords.map((mention) => (
                  <button
                    key={mention}
                    type="button"
                    onClick={() => setSearchTerm(mention)}
                    className="rounded-full border border-border/80 px-4 py-1 text-xs font-semibold uppercase tracking-[0.3em] text-foreground/70 transition hover:border-primary hover:text-primary"
                  >
                    {mention}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="space-y-4 rounded-3xl border border-border bg-card p-6">
            <div className="flex items-baseline gap-3">
              <span className="text-4xl font-bold text-foreground">{averageLabel}</span>
              <span className="text-sm uppercase tracking-[0.5em] text-foreground/60">Average rating</span>
            </div>
            <div className="space-y-3 text-sm text-foreground/70">
              {distributionEntries.map(({ rating, count, ratio }) => (
                <div key={rating} className="flex items-center gap-3">
                  <span className="w-6 text-sm font-semibold text-foreground">{rating}</span>
                  <div className="flex-1 rounded-full bg-muted">
                    <div className="h-2 rounded-full bg-primary" style={{ width: `${Math.min(ratio, 100)}%` }} />
                  </div>
                  <span className="w-10 text-right text-xs text-foreground/60">{count}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {filteredReviews.length > 0 ? (
            filteredReviews.map((review) => <ReviewCard key={review.id} review={review} />)
          ) : (
            <div className="rounded-3xl border border-border bg-card p-6 text-center text-sm text-foreground/70">
              No reviews match your filters yet.
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
