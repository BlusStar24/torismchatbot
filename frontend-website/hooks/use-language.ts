"use client"

import { useCallback, useEffect, useState } from "react"
import type { Language } from "@/lib/i18n"
import { DEFAULT_LANGUAGE } from "@/lib/i18n"
import { LANGUAGE_COOKIE_MAX_AGE, LANGUAGE_STORAGE_KEY } from "@/lib/language-constants"

const getCookieValue = (name: string): string | null => {
  if (typeof document === "undefined") return null
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`))
  return match ? decodeURIComponent(match[1]) : null
}

const persistLanguageCookie = (lang: Language) => {
  document.cookie = `${LANGUAGE_STORAGE_KEY}=${lang};path=/;max-age=${LANGUAGE_COOKIE_MAX_AGE}`
}

export function useLanguage() {
  const [language, setLanguageState] = useState<Language>(DEFAULT_LANGUAGE)
  const [isLoaded, setIsLoaded] = useState(false)

  useEffect(() => {
    const storedLang = (typeof window !== "undefined"
      ? (localStorage.getItem(LANGUAGE_STORAGE_KEY) as Language | null)
      : null) as Language | null
    const cookieLang = getCookieValue(LANGUAGE_STORAGE_KEY) as Language | null
    const htmlLang = typeof document !== "undefined" ? (document.documentElement.lang as Language | undefined) : undefined
    const resolvedLang = storedLang || cookieLang || (htmlLang === "vi" ? "vi" : DEFAULT_LANGUAGE)

    setLanguageState(resolvedLang)
    document.documentElement.lang = resolvedLang
    persistLanguageCookie(resolvedLang)
    setIsLoaded(true)
  }, [])

  const setLanguage = useCallback((lang: Language) => {
    setLanguageState(lang)
    localStorage.setItem(LANGUAGE_STORAGE_KEY, lang)
    persistLanguageCookie(lang)
    document.documentElement.lang = lang
  }, [])

  return {
    language,
    setLanguage,
    isLoaded,
  }
}
