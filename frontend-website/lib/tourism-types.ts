export interface Destination {
  id: string
  name: string
  destinationId?: number
  description?: string
  category?: string
  address?: string
  addressNew?: string
  province?: string
  provinceId?: number
  region?: string
  latitude?: number
  longitude?: number
  imageUrls?: string[]
}

export interface Festival {
  id: string
  name: string
  description?: string
  month?: string
  destinationId?: number
  destination?: string
  provinceId?: number
  province?: string
  latitude?: number
  longitude?: number
  imageUrls?: string[]
}

export interface Activity {
  id: string
  name: string
  description?: string
  destinationId?: number
  destination?: string
  provinceId?: number
  province?: string
  latitude?: number
  longitude?: number
  imageUrls?: string[]
}

export interface Hotel {
  id: string
  name: string
  address?: string
  latitude?: number
  longitude?: number
  averageRating?: number
  averagePrice?: number
  destinationId?: number
  destination?: string
  provinceId?: number
  province?: string
  imageUrls?: string[]
}

export interface Restaurant {
  id: string
  name: string
  description?: string
  cuisine?: string
  category?: string
  address?: string
  city?: string
  averageRating?: number
  averagePrice?: number
  destinationId?: number
  destination?: string
  provinceId?: number
  province?: string
  latitude?: number
  longitude?: number
  imageUrls?: string[]
}

export interface PhotoMeta {
  public_id: string
  url: string
  caption?: string
}

export type ReviewTargetType = "destination" | "festival" | "activity" | "hotel" | "restaurant"

export interface Review {
  id: string
  destination_id?: number   // giữ compatibility với backend cũ
  target_type: ReviewTargetType
  target_id: string
  target_name?: string | null
  destinationId?: number   // optional để tránh lỗi old data
  rating: number
  title?: string | null
  comment?: string | null
  user_id?: string | null
  source?: string | null
  photos: {
    public_id: string
    url: string
    caption?: string | null
  }[]
  created_at: string
}


export interface RatingSummary {
  average: number
  total: number
  distribution: Record<number, number>
}
