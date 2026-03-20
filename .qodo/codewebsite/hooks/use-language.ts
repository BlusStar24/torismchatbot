"use client"

import { useState, useEffect } from "react"
import type { Language } from "@/lib/i18n"
import { DEFAULT_LANGUAGE } from "@/lib/i18n"

const LANGUAGE_KEY = "vietnam-travel-language"

export function useLanguage() {
  const [language, setLanguageState] = useState<Language>(DEFAULT_LANGUAGE)
  const [isLoaded, setIsLoaded] = useState(false)

  useEffect(() => {
    // Get language from localStorage
    const saved = localStorage.getItem(LANGUAGE_KEY) as Language | null
    const lang = saved || DEFAULT_LANGUAGE

    setLanguageState(lang)
    setIsLoaded(true)

    // Set HTML lang attribute
    document.documentElement.lang = lang
  }, [])

  const setLanguage = (lang: Language) => {
    setLanguageState(lang)
    localStorage.setItem(LANGUAGE_KEY, lang)
    document.documentElement.lang = lang
  }

  return {
    language,
    setLanguage,
    isLoaded,
  }
}
