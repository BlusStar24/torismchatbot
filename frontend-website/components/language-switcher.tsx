"use client"

import { useState } from "react"
import { Globe } from "lucide-react"
import { LANGUAGES, type Language } from "@/lib/i18n"
import { useLanguage } from "@/hooks/use-language"

export function LanguageSwitcher() {
  const { language, setLanguage } = useLanguage()
  const [isOpen, setIsOpen] = useState(false)

  return (
    <div className="relative">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-border hover:bg-card transition-colors whitespace-nowrap"
        aria-label="Switch language"
      >
        <Globe className="w-4 h-4" />
        <span className="text-sm font-medium">{LANGUAGES[language]}</span>
      </button>

      {isOpen && (
        <div className="absolute top-full right-0 mt-2 bg-card border border-border rounded-lg shadow-lg z-50">
          {(Object.entries(LANGUAGES) as [Language, string][]).map(([lang, name]) => (
            <button
              key={lang}
              onClick={() => {
                setLanguage(lang)
                setIsOpen(false)
              }}
              className={`block w-full text-left px-4 py-2 text-sm hover:bg-primary/10 transition-colors first:rounded-t-lg last:rounded-b-lg ${
                language === lang ? "bg-primary/10 font-semibold" : ""
              }`}
            >
              {name}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
