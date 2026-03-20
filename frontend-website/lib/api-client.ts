import { extractImageUrlsFromItem } from "@/lib/image-utils"
import type { Destination } from "@/lib/tourism-types"

const sanitizeUrl = (value?: string | null) => {
  if (!value) return undefined
  const trimmed = value.trim()
  if (!trimmed) return undefined
  return trimmed.replace(/\/+$/, "")
}

const ensureApiSuffix = (value: string) =>
  value.replace(/\/+$/, "").replace(/\/api$/i, "") + "/api"

const resolveApiBase = () => {
  const explicitPublicApi = sanitizeUrl(process.env.NEXT_PUBLIC_TOURISM_API_URL)
  if (explicitPublicApi) {
    return explicitPublicApi
  }

  const fallbackMcpBase = sanitizeUrl(process.env.NEXT_PUBLIC_MCP_API_URL)
  if (fallbackMcpBase) {
    return ensureApiSuffix(fallbackMcpBase)
  }

  return "https://bluestarxc.dpdns.org/api"
}

const API_BASE = resolveApiBase()


export interface ChatMessage {
  message: string
  language?: string
  conversationHistory?: Array<{ text: string; sender: string }>
  sessionId?: string
}

export interface DestinationQuery {
  search?: string
  region?: string
  category?: string
  limit?: number
  skip?: number
}

export interface DestinationListResponse {
  success: boolean
  destinations: Destination[]
  total: number
  meta?: {
    count: number
    skip: number
    limit: number
  }
}

export type ContributionType = "destination" | "festival" | "activity" | "hotel" | "restaurant"

export interface ContributionPayload {
  itemType: ContributionType
  name: string
  city: string
  address: string
  description?: string
  imageUrls?: string[]
  contactName?: string
  contactEmail?: string
}

export interface ContributionRecord extends ContributionPayload {
  id: string
  createdAt: string
  status: "pending" | "reviewed" | "approved" | "rejected"
}

const toNumber = (value: unknown): number | undefined => {
  if (typeof value === "number" && Number.isFinite(value)) return value
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value)
    return Number.isFinite(parsed) ? parsed : undefined
  }
  return undefined
}

const normalizeDestination = (item: any): Destination | null => {
  const resolvedId = String(
    item.id ??
    item.destinationId ??
    item.destination_id ??
    item.elementId ??
    item.element_id ??
    item.slug ??
    "",
  ).trim()

  if (!resolvedId) {
    return null
  }

  const numericId = Number(resolvedId)
  const fallbackDestinationId = toNumber(item.destinationId ?? item.destination_id)

  return {
    id: resolvedId,
    destinationId: Number.isFinite(numericId) ? numericId : fallbackDestinationId,
    name: item.name ?? "Destination",
    description: item.description,
    category: item.category,
    address: item.address,
    province: item.province,
    provinceId: toNumber(item.provinceId ?? item.province_id),
    region: item.region,
    latitude: toNumber(item.latitude ?? item.lat),
    longitude: toNumber(item.longitude ?? item.lng ?? item.lon),
    imageUrls: extractImageUrlsFromItem(item),
  }
}

const normalizeDestinationList = (items: any[] = []): Destination[] =>
  items
    .map((item) => normalizeDestination(item))
    .filter((item): item is Destination => Boolean(item))

export const apiClient = {
  async chat(data: ChatMessage) {
    const response = await fetch(`${API_BASE}/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    })

    if (!response.ok) throw new Error("Chat request failed")
    return response.json()
  },

  async getDestinations(query: DestinationQuery): Promise<DestinationListResponse> {
    const params = new URLSearchParams()
    if (query.search) params.append("search", query.search)
    if (query.region) params.append("region", query.region)
    if (query.category) params.append("category", query.category)
    if (query.limit) params.append("limit", query.limit.toString())
    if (typeof query.skip === "number") params.append("skip", query.skip.toString())

    const response = await fetch(`${API_BASE}/destinations?${params.toString()}`)

    if (!response.ok) throw new Error("Failed to fetch destinations")
    const payload = await response.json()

    const rawDestinations = Array.isArray(payload.destinations)
      ? payload.destinations
      : Array.isArray(payload.items)
        ? payload.items
        : []
    const destinations = normalizeDestinationList(rawDestinations)

    return {
      success: Boolean(payload.success ?? true),
      destinations,
      total: payload.total ?? payload.meta?.count ?? destinations.length,
      meta: payload.meta ?? {
        count: destinations.length,
        skip: typeof query.skip === "number" ? query.skip : 0,
        limit: query.limit ?? destinations.length,
      },
    }
  },

  async getDestination(id: string): Promise<{ success: boolean; destination: Destination }> {
    const response = await fetch(`${API_BASE}/destinations/${id}`)

    if (!response.ok) throw new Error("Failed to fetch destination")
    const payload = await response.json()
    const destination = normalizeDestination(payload.destination ?? payload.data ?? payload.item)
    if (!destination) {
      throw new Error("Destination not found")
    }
    return {
      success: Boolean(payload.success ?? true),
      destination,
    }
  },

  async searchDestinations(query: string): Promise<{ success: boolean; results: Destination[] }> {
    const response = await fetch(`${API_BASE}/destinations/search?q=${encodeURIComponent(query)}`)

    if (!response.ok) throw new Error("Search failed")
    const payload = await response.json()
    const results = Array.isArray(payload.results)
      ? normalizeDestinationList(payload.results)
      : normalizeDestinationList(payload.items)
    return {
      success: Boolean(payload.success ?? true),
      results,
    }
  },

  async submitContribution(data: ContributionPayload): Promise<ContributionRecord> {
    const response = await fetch(`${API_BASE}/api/contributions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        item_type: data.itemType,
        name: data.name,
        city: data.city,
        address: data.address,
        description: data.description,
        image_urls: data.imageUrls ?? [],
        contact_name: data.contactName,
        contact_email: data.contactEmail,
      }),
    })

    const payload = await response.json().catch(() => ({}))
    if (!response.ok) {
      const detail = typeof payload?.detail === "string" ? payload.detail : payload?.detail?.message
      throw new Error(detail || "Failed to submit contribution")
    }

    return {
      id: payload.id,
      itemType: payload.item_type ?? payload.itemType ?? data.itemType,
      name: payload.name ?? data.name,
      city: payload.city ?? data.city,
      address: payload.address ?? data.address,
      description: payload.description ?? data.description,
      imageUrls: Array.isArray(payload.image_urls)
        ? payload.image_urls
        : Array.isArray(payload.imageUrls)
          ? payload.imageUrls
          : data.imageUrls ?? [],
      contactName: payload.contact_name ?? payload.contactName ?? data.contactName,
      contactEmail: payload.contact_email ?? payload.contactEmail ?? data.contactEmail,
      status: payload.status ?? "pending",
      createdAt: payload.created_at ?? payload.createdAt ?? new Date().toISOString(),
    }
  },
}
