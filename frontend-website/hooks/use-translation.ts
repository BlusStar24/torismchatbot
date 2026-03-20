"use client"

import { useCallback } from "react"
import { useLanguage } from "@/hooks/use-language"
import { getTranslation, translateWithParams } from "@/lib/i18n"

export function useTranslation() {
  const { language, isLoaded } = useLanguage()

  const t = useCallback(
    (key: string, defaultValue?: string) => getTranslation(language, key, defaultValue),
    [language],
  )

  const tp = useCallback(
    (key: string, params: Record<string, string | number>) => translateWithParams(language, key, params),
    [language],
  )

  return {
    t,
    tp,
    language,
    isLoaded,
  }
}
