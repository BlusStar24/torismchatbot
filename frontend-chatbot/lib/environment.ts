const normalizeUrl = (value?: string | null) => {
  if (!value) return undefined
  const trimmed = value.trim()
  if (!trimmed) return undefined
  return trimmed.replace(/\/+$/, "")
}

const normalizeBasePath = (value?: string | null) => {
  if (!value) return ""
  const trimmed = value.trim()
  if (!trimmed) return ""
  return trimmed.startsWith("/") ? trimmed : `/${trimmed}`
}

const withLeadingSlash = (value: string) =>
  value.startsWith("/") ? value : `/${value}`

// PUBLIC API BACKEND
const RAW_API_URL = (process.env.NEXT_PUBLIC_API_URL || "").trim()
const API_BASE_URL = normalizeUrl(RAW_API_URL) || "http://localhost:8000"

// Cloudflare Worker
const CF_BASE_URL =
  normalizeUrl(process.env.NEXT_PUBLIC_CF_WORKER_URL) ||
  `${API_BASE_URL}/ask`

// Fix /ask endpoint
const CF_ASK_ENDPOINT = CF_BASE_URL.endsWith("/ask")
  ? CF_BASE_URL
  : `${CF_BASE_URL}/ask`

// MCP API
const RAW_MCP_URL = (process.env.NEXT_PUBLIC_MCP_API_URL || "").trim()
const MCP_BASE_URL = normalizeUrl(RAW_MCP_URL) || API_BASE_URL
const MCP_CHAT_ENDPOINT = "/api/mcp-chat/"

// Multi-Stage RAG API
const RAW_RAG_URL = (process.env.NEXT_PUBLIC_RAG_API_URL || "").trim()
const RAG_BASE_URL = normalizeUrl(RAW_RAG_URL) || `${API_BASE_URL}/rag`
const RAG_CHAT_ENDPOINT = RAG_BASE_URL.endsWith("/chat")
  ? RAG_BASE_URL
  : `${RAG_BASE_URL}/chat`

// BASE PATH của ứng dụng (Next.js)
const APP_BASE_PATH = normalizeBasePath(
  process.env.NEXT_PUBLIC_APP_BASE_PATH || "/"
)

// Helper thêm basePath CHỈ cho frontend UI
const withBasePath = (path = "/") => {
  if (APP_BASE_PATH === "/") return withLeadingSlash(path)
  if (path === "/") return APP_BASE_PATH
  return `${APP_BASE_PATH}${withLeadingSlash(path)}`.replace(/\/+/g, "/")
}

export {
  normalizeUrl,
  normalizeBasePath,
  RAW_API_URL,
  API_BASE_URL,
  CF_BASE_URL,
  CF_ASK_ENDPOINT,
  MCP_BASE_URL,
  MCP_CHAT_ENDPOINT,
  RAG_BASE_URL,
  RAG_CHAT_ENDPOINT,
  APP_BASE_PATH,
  withBasePath,
}
