"use client"

import Link from "next/link"
import { Mountain, Sparkles, Backpack, Building2, UtensilsCrossed } from "lucide-react"
import { usePathname } from "next/navigation"
import { useLanguage } from "@/hooks/use-language"
import { getTranslation } from "@/lib/i18n"

interface CategoryTabsProps {
  provinceId: string
}

const CATEGORIES = [
  { id: "destinations", label: "common.destinations", icon: Mountain },
  { id: "festivals", label: "common.festivals", icon: Sparkles },
  { id: "activities", label: "common.activities", icon: Backpack },
  { id: "hotels", label: "common.hotels", icon: Building2 },
  { id: "restaurants", label: "common.restaurants", icon: UtensilsCrossed },
]

export function CategoryTabs({ provinceId }: CategoryTabsProps) {
  const pathname = usePathname()
  const { language, isLoaded } = useLanguage()

  if (!isLoaded) return null

  const t = (key: string, defaultValue?: string) => getTranslation(language, key, defaultValue)

  const currentCategory = pathname.split("/").pop()

  return (
    <div className="bg-background border-b border-border sticky z-30 shadow-sm" style={{ top: "calc(64px + 80px)" }}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex overflow-x-auto gap-2 md:gap-4">
          {CATEGORIES.map((category) => {
            const isActive = currentCategory === category.id
            const Icon = category.icon
            return (
              <Link
                key={category.id}
                href={`/explore/${provinceId}/${category.id}`}
                className={`flex items-center gap-2 px-4 md:px-5 py-4 font-medium text-sm md:text-base whitespace-nowrap transition-all duration-200 rounded-t-lg border-b-2 ${
                  isActive
                    ? "border-primary text-primary bg-primary/5"
                    : "border-transparent text-foreground/65 hover:text-foreground hover:bg-muted/30"
                }`}
              >
                <Icon className={`w-5 h-5 ${isActive ? "text-primary" : "text-foreground/50"}`} />
                <span className="hidden sm:inline">{t(category.label)}</span>
              </Link>
            )
          })}
        </div>
      </div>
    </div>
  )
}
