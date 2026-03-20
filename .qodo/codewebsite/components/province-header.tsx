"use client"

import type React from "react"
import { useState } from "react"
import Link from "next/link"
import { ChevronDown, Search, MapPin } from "lucide-react"
import { VIETNAM_PROVINCES } from "@/lib/provinces"
import { useLanguage } from "@/hooks/use-language"
import { getTranslation } from "@/lib/i18n"

interface ProvinceHeaderProps {
  currentProvince: string
  provinceName: string
  onSearch?: (query: string) => void
}

export function ProvinceHeader({ currentProvince, provinceName, onSearch }: ProvinceHeaderProps) {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  const { language, isLoaded } = useLanguage()

  if (!isLoaded) return null

  const t = (key: string, defaultValue?: string) => getTranslation(language, key, defaultValue)

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    onSearch?.(searchQuery)
  }

  return (
    <div className="sticky top-16 z-40 bg-background border-b border-border shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex items-center justify-between gap-6">
        {/* Province Selector - Refined styling */}
        <div className="relative flex-shrink-0">
          <button
            onClick={() => setIsDropdownOpen(!isDropdownOpen)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-muted hover:bg-muted/80 border border-border hover:border-primary/30 transition-all duration-200 text-foreground text-sm font-medium whitespace-nowrap shadow-xs"
          >
            <MapPin className="w-4 h-4 text-primary" />
            <span className="font-semibold">{provinceName}</span>
            <ChevronDown
              className={`w-4 h-4 text-foreground/60 transition-transform duration-200 ${isDropdownOpen ? "rotate-180" : ""}`}
            />
          </button>

          {/* Dropdown Menu - Elegant styling */}
          {isDropdownOpen && (
            <div className="absolute top-full left-0 mt-3 w-64 bg-card border border-border rounded-xl shadow-lg z-50 max-h-96 overflow-y-auto backdrop-blur-sm">
              <div className="p-2">
                {VIETNAM_PROVINCES.map((province) => (
                  <Link
                    key={province.id}
                    href={`/explore/${province.id}`}
                    className="block px-4 py-3 hover:bg-primary/10 text-foreground hover:text-primary transition-colors rounded-lg text-sm"
                    onClick={() => setIsDropdownOpen(false)}
                  >
                    <div className="font-semibold">{province.name}</div>
                    <div className="text-xs text-foreground/50 mt-0.5">{province.region}</div>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Search Bar - Elegant and prominent */}
        <form
          onSubmit={handleSearch}
          className="flex-1 max-w-md flex items-center bg-muted border border-border rounded-full px-5 py-2.5 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20 transition-all duration-200 shadow-xs hover:shadow-sm"
        >
          <Search className="w-5 h-5 text-foreground/40 mr-3 flex-shrink-0" />
          <input
            type="text"
            placeholder={t("common.search", "Search...")}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="flex-1 bg-transparent border-0 outline-none text-foreground placeholder:text-foreground/40 text-sm font-medium"
          />
        </form>
      </div>
    </div>
  )
}
