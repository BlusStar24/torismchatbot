"use client"

import { useState } from "react"
import type { ChangeEvent, FormEvent } from "react"
import Link from "next/link"

import { Button } from "@/components/ui/button"
import type { Review } from "@/lib/tourism-types"
import { useAuth } from "@/app/auth-context"

interface PhotoMeta {
  public_id: string
  url: string
  caption?: string
}

interface ReviewFormProps {
  targetId: string | number
  targetType?: Review["target_type"]
  targetName?: string
  destinationId?: number
  onSuccess?: (review: Review) => void
}

const CLOUDINARY_FOLDER = "reviews"

export function ReviewForm({ targetId, targetType = "destination", targetName, destinationId, onSuccess }: ReviewFormProps) {
  const [rating, setRating] = useState(5)
  const [title, setTitle] = useState("")
  const [comment, setComment] = useState("")
  const [photos, setPhotos] = useState<PhotoMeta[]>([])
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const { user, isLoggedIn, isLoading } = useAuth()
  const reviewerName = user?.name || user?.email || user?.id || ""

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const selected = event.target.files
    if (!selected?.length) return
    setUploading(true)
    try {
      const uploaded: PhotoMeta[] = []
      for (const file of Array.from(selected)) {
        const formData = new FormData()
        formData.append("file", file)
        formData.append("upload_preset", "ml_default")
        formData.append("folder", CLOUDINARY_FOLDER)
        const response = await fetch("/api/reviews/upload", {
          method: "POST",
          body: formData,
        })
        if (!response.ok) {
          throw new Error("Image upload failed")
        }
        const payload = await response.json()
        uploaded.push({
          public_id: payload.public_id,
          url: payload.secure_url || payload.url,
          caption: file.name,
        })
      }
      setPhotos((prev) => [...prev, ...uploaded])
    } catch (uploadError) {
      console.error(uploadError)
      setError("Unable to upload images right now.")
    } finally {
      setUploading(false)
      if (event.target) {
        event.target.value = ""
      }
    }
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (isSubmitting) return
    if (!user) {
      setError("Bạn cần đăng nhập để gửi đánh giá.")
      return
    }
    setIsSubmitting(true)
    setError(null)
    setSuccess(null)
    try {
      const resolvedTargetId = typeof targetId === "number" ? String(targetId) : targetId?.trim()
      if (!resolvedTargetId) {
        setError("Thiếu thông tin địa điểm cần đánh giá.")
        return
      }
      const resolvedTargetType: Review["target_type"] = targetType ?? "destination"
      const numericTargetId = Number(resolvedTargetId)
      const destinationIdForPayload =
        typeof destinationId === "number"
          ? destinationId
          : resolvedTargetType === "destination" && Number.isFinite(numericTargetId)
            ? numericTargetId
            : undefined

      const response = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          destination_id: destinationIdForPayload,
          target_type: resolvedTargetType,
          target_id: resolvedTargetId,
          target_name: targetName,
          rating,
          title: title.trim() || undefined,
          comment: comment.trim() || undefined,
          user_id: reviewerName || undefined,
          photos,
        }),
      })
      if (!response.ok) throw new Error("Failed to save review")
      const payload = await response.json()
      const resolvedUserId = payload.user_id ?? (reviewerName || undefined)
      const payloadTargetId: string = payload.target_id ?? resolvedTargetId
      const payloadTargetType: Review["target_type"] = payload.target_type ?? resolvedTargetType
      const created: Review = {
        id: payload.id,
        destination_id: payload.destination_id,
        target_type: payloadTargetType,
        target_id: payloadTargetId,
        target_name: payload.target_name ?? targetName,
        rating: payload.rating,
        title: payload.title,
        comment: payload.comment,
        user_id: resolvedUserId,
        source: resolvedUserId || "You",
        photos: payload.photos,
        created_at: payload.created_at,
        destinationId: payload.destination_id,
      }
      onSuccess?.(created)
      setSuccess("Thanks for your review!")
      setTitle("")
      setComment("")
      setPhotos([])
      setRating(5)
    } catch (submitError) {
      console.error(submitError)
      setError("Review submission failed.")
    } finally {
      setIsSubmitting(false)
    }
  }

  if (isLoading) {
    return (
      <div className="rounded-3xl border border-border bg-card p-6 text-sm text-foreground/70">
        Đang kiểm tra phiên đăng nhập...
      </div>
    )
  }

  if (!isLoggedIn || !user) {
    return (
      <div className="space-y-3 rounded-3xl border border-border bg-card p-6 text-sm text-foreground/80">
        <p>Đăng nhập để chia sẻ đánh giá của bạn về địa điểm này.</p>
        <Button asChild>
          <Link href="/login">Đăng nhập</Link>
        </Button>
      </div>
    )
  }

  return (
    <form className="space-y-3 rounded-3xl border border-border bg-card p-6" onSubmit={handleSubmit}>
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold uppercase tracking-[0.3em] text-foreground/70">Rate & review</p>
        <select
          value={rating}
          onChange={(event) => setRating(Number(event.target.value))}
          className="rounded-full border border-border px-3 py-1 text-xs font-semibold uppercase tracking-[0.3em] text-foreground focus:border-primary focus:outline-none"
        >
          {[5, 4, 3, 2, 1].map((value) => (
            <option key={value} value={value}>
              {value} Star{value > 1 ? "s" : ""}
            </option>
          ))}
        </select>
      </div>
      <input
        type="text"
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        placeholder="Review headline"
        className="w-full rounded-2xl border border-border px-4 py-2 text-sm text-foreground focus:border-primary focus:outline-none"
      />
      <textarea
        value={comment}
        onChange={(event) => setComment(event.target.value)}
        placeholder="Share your experience"
        rows={4}
        className="w-full resize-none rounded-2xl border border-border px-4 py-2 text-sm text-foreground focus:border-primary focus:outline-none"
      />
      <label className="text-xs font-semibold uppercase tracking-[0.4em] text-foreground/50">Photos (optional)</label>
      <input type="file" accept="image/*" multiple onChange={handleFileChange} className="text-sm text-foreground/60" />
      {photos.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {photos.map((photo) => (
            <span key={photo.public_id} className="rounded-full border border-border px-3 py-1 text-xs text-foreground/70">
              {photo.caption}
            </span>
          ))}
        </div>
      )}
      {error && <p className="text-xs text-destructive">{error}</p>}
      {success && <p className="text-xs text-success">{success}</p>}
      <Button type="submit" disabled={isSubmitting || uploading}>
        {isSubmitting ? "Submitting…" : "Submit review"}
      </Button>
    </form>
  )
}
