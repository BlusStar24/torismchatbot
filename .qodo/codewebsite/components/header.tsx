"use client"

import type React from "react"

import { useState } from "react"
import Link from "next/link"
import { Menu, X, MapPin, Search } from "lucide-react"
import { LanguageSwitcher } from "@/components/language-switcher"
import { useLanguage } from "@/hooks/use-language"
import { getTranslation } from "@/lib/i18n"
import { useRouter } from "next/navigation"

export function Header() {
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  const { language, isLoaded } = useLanguage()
  const router = useRouter()

  if (!isLoaded) return null

  const t = (key: string, defaultValue?: string) => getTranslation(language, key, defaultValue)

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    if (searchQuery.trim()) {
      // Navigate to search results or destinations with search query
      router.push(`/explore/hanoi/destinations?q=${encodeURIComponent(searchQuery)}`)
    }
  }

  return (
    <header className="sticky top-0 z-50 bg-background border-b border-border">
      <nav className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link
            href="/"
            className="flex items-center gap-2 font-bold text-xl text-primary hover:text-primary/80 transition-colors"
          >
            <MapPin className="w-6 h-6" />
            <span className="hidden sm:inline">{t("header.title")}</span>
          </Link>

          {/* Desktop Navigation */}
          <div className="hidden md:flex items-center gap-6 flex-1 mx-8">
            <form
              onSubmit={handleSearch}
              className="flex-1 max-w-md flex items-center bg-background border border-border rounded-full px-4 py-2 focus-within:border-primary transition-colors"
            >
              <Search className="w-5 h-5 text-foreground/60 mr-3" />
              <input
                type="text"
                placeholder={t("common.search", "Search...")}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="flex-1 bg-transparent border-0 outline-none text-foreground placeholder:text-foreground/50 text-sm"
              />
            </form>

            <Link
              href="/destinations"
              className="text-foreground/80 hover:text-primary transition-colors whitespace-nowrap"
            >
              {t("common.destinations")}
            </Link>
            <Link href="/guides" className="text-foreground/80 hover:text-primary transition-colors whitespace-nowrap">
              {t("common.guides")}
            </Link>
            <Link href="/about" className="text-foreground/80 hover:text-primary transition-colors whitespace-nowrap">
              {t("common.about")}
            </Link>
            <LanguageSwitcher />
          </div>

          {/* Mobile Menu Button */}
          <div className="md:hidden flex items-center gap-4">
            <LanguageSwitcher />
            <button className="p-2" onClick={() => setIsMenuOpen(!isMenuOpen)} aria-label="Toggle menu">
              {isMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>

        {/* ... existing mobile navigation ... */}
        {isMenuOpen && (
          <div className="md:hidden pb-4 border-t border-border">
            <div className="flex flex-col gap-3 pt-4">
              <form
                onSubmit={handleSearch}
                className="mx-4 flex items-center bg-background border border-border rounded-full px-4 py-2 focus-within:border-primary transition-colors mb-3"
              >
                <Search className="w-5 h-5 text-foreground/60 mr-3" />
                <input
                  type="text"
                  placeholder={t("common.search", "Search...")}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="flex-1 bg-transparent border-0 outline-none text-foreground placeholder:text-foreground/50 text-sm"
                />
              </form>

              <Link
                href="/destinations"
                className="px-4 py-2 text-foreground/80 hover:text-primary transition-colors"
                onClick={() => setIsMenuOpen(false)}
              >
                {t("common.destinations")}
              </Link>
              <Link
                href="/guides"
                className="px-4 py-2 text-foreground/80 hover:text-primary transition-colors"
                onClick={() => setIsMenuOpen(false)}
              >
                {t("common.guides")}
              </Link>
              <Link
                href="/about"
                className="px-4 py-2 text-foreground/80 hover:text-primary transition-colors"
                onClick={() => setIsMenuOpen(false)}
              >
                {t("common.about")}
              </Link>
            </div>
          </div>
        )}
      </nav>
    </header>
  )
}
