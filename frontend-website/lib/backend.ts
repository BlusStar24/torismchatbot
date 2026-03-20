const DEFAULT_BACKEND_URL = "https://bluestarxc.dpdns.org"

const stripTrailingSlash = (value?: string | null) => {
  if (!value) return undefined
  const trimmed = value.trim()
  if (!trimmed) return undefined
  return trimmed.replace(/\/+$/, "")
}

const stripTrailingApi = (value?: string | null) => {
  const baseUrl = stripTrailingSlash(value)
  if (!baseUrl) return undefined
  return baseUrl.replace(/\/api$/i, "")
}

const resolveBackendUrl = () => {
  const serverUrl =
    stripTrailingApi(process.env.FASTAPI_BACKEND_URL_INTERNAL) ??
    stripTrailingApi(process.env.FASTAPI_BACKEND_URL)

  if (serverUrl) {
    return serverUrl
  }

  const publicUrl =
    stripTrailingApi(process.env.NEXT_PUBLIC_MCP_API_URL) ??
    stripTrailingApi(process.env.NEXT_PUBLIC_API_URL)

  if (publicUrl) {
    return publicUrl
  }

  return stripTrailingApi(DEFAULT_BACKEND_URL) ?? DEFAULT_BACKEND_URL
}

const enforceHttpsForBrowser = (value: string) => {
  if (typeof window === "undefined") return value
  if (!value.startsWith("http://")) return value

  try {
    const parsed = new URL(value)
    const host = parsed.hostname
    if (host && !host.startsWith("localhost") && !host.startsWith("127.")) {
      parsed.protocol = "https:"
      return parsed.toString().replace(/\/$/, "")
    }
  } catch {
    // ignore parsing errors and fall back to the original value
  }

  return value
}

let cachedBackendUrl: string | undefined

const resolveBrowserBackendUrl = () => {
  const browserUrl =
    stripTrailingApi(process.env.NEXT_PUBLIC_MCP_API_URL) ??
    stripTrailingApi(process.env.NEXT_PUBLIC_API_URL) ??
    enforceHttpsForBrowser(window.location.origin)
  return enforceHttpsForBrowser(browserUrl)
}

export const getBackendUrl = () => {
  if (typeof window !== "undefined") {
    return resolveBrowserBackendUrl()
  }

  if (cachedBackendUrl) {
    return cachedBackendUrl
  }

  cachedBackendUrl = resolveBackendUrl()
  return cachedBackendUrl
}

export const getBackendApiUrl = () => `${getBackendUrl()}/api`

export { stripTrailingSlash }
