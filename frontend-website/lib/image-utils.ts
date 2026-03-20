import type { Review } from "@/lib/tourism-types"

const BAD_CHAR_PATTERN = /["'\s]+/g
const SPLIT_PATTERN = /[\n\r,;|]+/
const URL_PATTERN = /https?:\/\/[^\s"',|]+/gi
const IMAGE_SOURCE_KEYS = [
  "imageUrls",
  "image_urls",
  "image_url",
  "images",
  "image",
  "imageUrl",
  "img_url",
  "imgUrl",
  "heroImage",
  "thumbnail",
]

const sanitizeRawUrl = (value?: string | null) => {
  if (typeof value !== "string") return undefined
  const cleaned = value.replace(BAD_CHAR_PATTERN, "").trim()
  if (!cleaned) return undefined
  return cleaned
}

const parseJsonArray = (value: string): string[] | null => {
  const trimmed = value.trim()
  if (!trimmed.startsWith("[") || !trimmed.endsWith("]")) return null
  try {
    const parsed = JSON.parse(trimmed)
    if (Array.isArray(parsed)) {
      return parsed
        .map((entry) => {
          if (typeof entry === "string") return entry
          if (entry && typeof entry === "object" && typeof entry.url === "string") {
            return entry.url
          }
          return undefined
        })
        .filter((entry): entry is string => typeof entry === "string")
    }
  } catch {
    return null
  }
  return null
}

const extractCandidatesFromValue = (value: unknown): string[] => {
  if (!value) return []

  if (Array.isArray(value)) {
    return value.flatMap((entry) => {
      if (typeof entry === "string") return entry
      if (entry && typeof entry === "object" && typeof entry.url === "string") {
        return entry.url
      }
      return []
    })
  }

  if (typeof value === "string") {
    const parsed = parseJsonArray(value)
    if (parsed) {
      return parsed
    }
    const matchedUrls = value.match(URL_PATTERN)
    if (matchedUrls?.length) {
      return matchedUrls
    }
    return value.split(SPLIT_PATTERN)
  }

  if (typeof value === "object" && typeof (value as { url?: unknown }).url === "string") {
    return [(value as { url: string }).url]
  }

  return []
}

export const sanitizeImageUrl = (value?: string | null) => sanitizeRawUrl(value)

export const extractImageUrls = (value: unknown): string[] => {
  const candidates = extractCandidatesFromValue(value)
  if (!candidates.length) return []

  const sanitized = candidates
    .map((candidate) => sanitizeRawUrl(candidate))
    .filter((candidate): candidate is string => Boolean(candidate))

  if (!sanitized.length) return []

  return Array.from(new Set(sanitized))
}

export const extractImageUrlsFromItem = (item?: Record<string, unknown> | null): string[] => {
  if (!item) return []
  const record = item as Record<string, unknown>
  const sources: unknown[] = []

  for (const key of IMAGE_SOURCE_KEYS) {
    if (Object.prototype.hasOwnProperty.call(record, key) && record[key] !== undefined) {
      sources.push(record[key])
    }
  }

  if (record.photos !== undefined) {
    sources.push(record.photos)
  }
  if (record.reviewPhotos !== undefined) {
    sources.push(record.reviewPhotos)
  }

  if (!sources.length) {
    return []
  }

  const aggregated = sources.flatMap((source) => extractImageUrls(source))
  if (!aggregated.length) {
    return []
  }

  return Array.from(new Set(aggregated))
}

const collectPhotoUrlsFromReviews = (reviews: Review[]): string[] => {
  const urls: string[] = []
  reviews.forEach((review) => {
    if (Array.isArray(review.photos)) {
      review.photos.forEach((photo) => {
        if (photo?.url) {
          const sanitized = sanitizeRawUrl(photo.url)
          if (sanitized) {
            urls.push(sanitized)
          }
        }
      })
    }
  })
  return urls
}

export const mergeResourceImagesWithReviews = (
  primaryImages: string[] | undefined,
  reviews: Review[],
  limit = 5,
) => {
  const combined: string[] = []
  const enqueue = (value?: string) => {
    const sanitized = sanitizeRawUrl(value)
    if (sanitized && !combined.includes(sanitized)) {
      combined.push(sanitized)
    }
  }

  primaryImages?.forEach((image) => enqueue(image))
  collectPhotoUrlsFromReviews(reviews).forEach((url) => enqueue(url))

  if (limit > 0) {
    return combined.slice(0, limit)
  }
  return combined
}
