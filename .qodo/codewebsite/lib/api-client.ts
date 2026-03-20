const API_BASE = "/api"

export interface ChatMessage {
  message: string
  language: string
  conversationHistory: Array<{ text: string; sender: string }>
}

export interface DestinationQuery {
  search?: string
  region?: string
  category?: string
  limit?: number
}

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

  async getDestinations(query: DestinationQuery) {
    const params = new URLSearchParams()
    if (query.search) params.append("search", query.search)
    if (query.region) params.append("region", query.region)
    if (query.category) params.append("category", query.category)
    if (query.limit) params.append("limit", query.limit.toString())

    const response = await fetch(`${API_BASE}/destinations?${params.toString()}`)

    if (!response.ok) throw new Error("Failed to fetch destinations")
    return response.json()
  },

  async getDestination(id: string) {
    const response = await fetch(`${API_BASE}/destinations/${id}`)

    if (!response.ok) throw new Error("Failed to fetch destination")
    return response.json()
  },

  async searchDestinations(query: string) {
    const response = await fetch(`${API_BASE}/destinations/search?q=${encodeURIComponent(query)}`)

    if (!response.ok) throw new Error("Search failed")
    return response.json()
  },
}
