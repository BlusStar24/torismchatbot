"use client"

import type React from "react"

import { useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { Menu, X, MapPin, Search } from "lucide-react"
import { LanguageSwitcher } from "@/components/language-switcher"
import { useLanguage } from "@/hooks/use-language"
import { getTranslation } from "@/lib/i18n"
import { useRouter } from "next/navigation"
import { VIETNAM_PROVINCES, type VietnamProvince } from "@/lib/provinces"
import { useAuth } from "@/app/auth-context"

const normalizeText = (value: string) => {
  const stringValue = value ?? ""
  const hasNormalize = typeof stringValue.normalize === "function"
  const normalized = hasNormalize ? stringValue.normalize("NFD") : stringValue
  return normalized
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
}

export function Header() {
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  const [isSuggestionsOpen, setIsSuggestionsOpen] = useState(false)
  const [activeSearchVariant, setActiveSearchVariant] = useState<"desktop" | "mobile" | null>(null)
  const { language, isLoaded } = useLanguage()
  const router = useRouter()
  const desktopSearchRef = useRef<HTMLFormElement | null>(null)
  const mobileSearchRef = useRef<HTMLFormElement | null>(null)
  const { user, isLoggedIn, logout, isLoading } = useAuth()
  const [isLoggingOut, setIsLoggingOut] = useState(false)

  const normalizedQuery = normalizeText(searchQuery.trim())

  const provinceSuggestions = useMemo(() => {
    if (!normalizedQuery) return []

    return VIETNAM_PROVINCES.filter((province) => {
      const normalizedName = normalizeText(province.name)
      const normalizedSlug = normalizeText(province.id)
      return normalizedName.includes(normalizedQuery) || normalizedSlug.includes(normalizedQuery)
    }).slice(0, 8)
  }, [normalizedQuery])

  useEffect(() => {
    const handleClickAway = (event: MouseEvent) => {
      const activeRef =
        activeSearchVariant === "desktop" ? desktopSearchRef.current : activeSearchVariant === "mobile" ? mobileSearchRef.current : null
      if (activeRef && !activeRef.contains(event.target as Node)) {
        setIsSuggestionsOpen(false)
      }
    }

    document.addEventListener("mousedown", handleClickAway)
    return () => document.removeEventListener("mousedown", handleClickAway)
  }, [activeSearchVariant])

  const handleSuggestionSelect = (province: VietnamProvince) => {
    setSearchQuery(province.name)
    setIsSuggestionsOpen(false)
    setActiveSearchVariant(null)
    router.push(`/explore/${province.id}/destinations`)
  }

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    if (provinceSuggestions.length > 0) {
      handleSuggestionSelect(provinceSuggestions[0])
    } else {
      setIsSuggestionsOpen(false)
    }
  }

  const showSuggestions = isSuggestionsOpen && provinceSuggestions.length > 0 && Boolean(normalizedQuery)

  const handleInputFocus = (variant: "desktop" | "mobile") => {
    setActiveSearchVariant(variant)
    if (normalizedQuery) {
      setIsSuggestionsOpen(true)
    }
  }

  const handleInputChange = (value: string, variant: "desktop" | "mobile") => {
    setSearchQuery(value)
    setActiveSearchVariant(variant)
    setIsSuggestionsOpen(Boolean(value.trim()))
  }

  const handleLogout = async () => {
    setIsLoggingOut(true)
    try {
      await logout()
    } catch (error) {
      console.error("Đăng xuất thất bại", error)
    } finally {
      setIsLoggingOut(false)
    }
  }

  const renderAuthButton = (variant: "desktop" | "mobile") => {
    const baseClasses =
      variant === "desktop"
        ? "rounded-full px-4 py-2 border transition-colors"
        : "px-4 py-2 border transition-colors text-left rounded-full"

    if (isLoggedIn && user) {
      return (
        <div className="flex items-center gap-3 rounded-full border border-border px-5 py-2 whitespace-nowrap">
          <span className="text-sm font-semibold text-foreground">
            Xin chào, {user.name || user.email}
          </span>

          <button
            type="button"
            onClick={handleLogout}
            disabled={isLoggingOut}
            className="text-xs text-primary hover:text-primary/80 disabled:opacity-60"
          >
            {isLoggingOut ? "Đang đăng xuất..." : "Đăng xuất"}
          </button>
        </div>
      )
    }

    return (
      <Link
        href="/login"
        className={`${baseClasses} border-primary text-primary hover:bg-primary/10`}
        onClick={() => setIsMenuOpen(false)}
      >
        {isLoading ? "Kiểm tra phiên..." : "Đăng nhập"}
      </Link>
    )
  }

  const renderSearchForm = (variant: "desktop" | "mobile", className?: string) => {
    const ref = variant === "desktop" ? desktopSearchRef : mobileSearchRef
    const containerClasses =
      variant === "desktop"
        ? "flex-1 max-w-md"
        : "w-full"

    return (
      <form
        ref={ref}
        onSubmit={handleSearch}
        className={`relative ${containerClasses} flex items-center bg-background border border-border rounded-full px-4 py-2 focus-within:border-primary transition-colors ${className ?? ""}`}
      >
        <Search className="w-5 h-5 text-foreground/60 mr-3" />
        <input
          type="text"
          placeholder={t("common.search", "Search...")}
          value={searchQuery}
          onFocus={() => handleInputFocus(variant)}
          onChange={(e) => handleInputChange(e.target.value, variant)}
          className="flex-1 bg-transparent border-0 outline-none text-foreground placeholder:text-foreground/50 text-sm"
        />
        {activeSearchVariant === variant && showSuggestions && (
          <div className="absolute left-0 right-0 top-full mt-2 rounded-2xl border border-border bg-background shadow-xl">
            <p className="px-4 py-2 text-xs font-semibold text-foreground/60 uppercase tracking-wide">
              Gợi ý tỉnh/thành
            </p>
            <div className="divide-y divide-border">
              {provinceSuggestions.map((province) => (
                <button
                  key={province.id}
                  type="button"
                  className="w-full text-left px-4 py-3 hover:bg-primary/5 transition-colors"
                  onClick={() => handleSuggestionSelect(province)}
                >
                  <p className="text-sm font-semibold text-foreground">{province.name}</p>
                  <p className="text-xs text-foreground/60">
                    Mã tỉnh #{province.provinceId} • {province.region}
                  </p>
                </button>
              ))}
            </div>
          </div>
        )}
      </form>
    )
  }

  if (!isLoaded) return null

  const t = (key: string, defaultValue?: string) => getTranslation(language, key, defaultValue)

  const handleBackNavigation = () => {
    router.back()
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
            <span className="text-sm font-semibold leading-tight sm:text-base sm:font-bold">
              {t("header.title")}
            </span>
          </Link>

          {/* Desktop Navigation */}
          <div className="hidden md:flex items-center gap-6 flex-1 mx-8">
            {renderSearchForm("desktop")}

            <button
              type="button"
              onClick={handleBackNavigation}
              className="text-foreground/80 hover:text-primary transition-colors whitespace-nowrap"
            >
              {t("common.back", "Back")}
            </button>
            <Link
              href="/destinations"
              className="text-foreground/80 hover:text-primary transition-colors whitespace-nowrap"
            >
              {t("common.destinations")}
            </Link>
            <Link
              href="/explore"
              className="text-foreground/80 hover:text-primary transition-colors whitespace-nowrap"
            >
              {t("common.explore", "Explore")}
            </Link>
            <Link
              href="/contribute"
              className="text-foreground/80 hover:text-primary transition-colors whitespace-nowrap"
            >
              {t("common.contribute", "Contribute")}
            </Link>
            <LanguageSwitcher />
            {renderAuthButton("desktop")}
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
              {renderSearchForm("mobile", "mx-4 mb-3")}

              <button
                type="button"
                className="px-4 py-2 text-foreground/80 hover:text-primary transition-colors text-left"
                onClick={() => {
                  handleBackNavigation()
                  setIsMenuOpen(false)
                }}
              >
                {t("common.back", "Back")}
              </button>
              <Link
                href="/destinations"
                className="px-4 py-2 text-foreground/80 hover:text-primary transition-colors"
                onClick={() => setIsMenuOpen(false)}
              >
                {t("common.destinations")}
              </Link>
              <Link
                href="/explore"
                className="px-4 py-2 text-foreground/80 hover:text-primary transition-colors"
                onClick={() => setIsMenuOpen(false)}
              >
                {t("common.explore", "Explore")}
              </Link>
              <Link
                href="/contribute"
                className="px-4 py-2 text-foreground/80 hover:text-primary transition-colors"
                onClick={() => setIsMenuOpen(false)}
              >
                {t("common.contribute", "Contribute")}
              </Link>
              <div className="px-4">{renderAuthButton("mobile")}</div>
            </div>
          </div>
        )}
      </nav>
    </header>
  )
}
