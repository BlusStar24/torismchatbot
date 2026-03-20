import { cookies, headers } from "next/headers"
import type { Language } from "@/lib/i18n"
import { DEFAULT_LANGUAGE } from "@/lib/i18n"
import { LANGUAGE_STORAGE_KEY } from "@/lib/language-constants"

const isSupportedLanguage = (value: string | undefined | null): value is Language => {
  return value === "en" || value === "vi"
}

export async function getServerLanguage(): Promise<Language> {
  const cookieStore = await cookies()
  const cookieLang = cookieStore.get(LANGUAGE_STORAGE_KEY)?.value
  if (isSupportedLanguage(cookieLang)) {
    return cookieLang
  }

  const headerStore = await headers()
  const acceptLanguageHeader = headerStore.get("accept-language") || ""
  if (acceptLanguageHeader.toLowerCase().includes("vi")) {
    return "vi"
  }

  return DEFAULT_LANGUAGE
}
