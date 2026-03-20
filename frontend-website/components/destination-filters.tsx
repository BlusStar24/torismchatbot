"use client"

import { useMemo } from "react"
import { Search, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useTranslation } from "@/hooks/use-translation"

interface DestinationFiltersProps {
  searchQuery: string
  selectedRegion: string
  selectedCategory: string
  onSearchChange: (query: string) => void
  onRegionChange: (region: string) => void
  onCategoryChange: (category: string) => void
  onReset: () => void
}

const REGIONS = ["All Regions", "North", "Central", "South"]
const CATEGORIES = ["All Types", "Beach", "Mountain", "Cultural", "Historic", "Urban"]

export function DestinationFilters({
  searchQuery,
  selectedRegion,
  selectedCategory,
  onSearchChange,
  onRegionChange,
  onCategoryChange,
  onReset,
}: DestinationFiltersProps) {
  const { t, isLoaded } = useTranslation()
  const isFiltered = searchQuery || selectedRegion !== "All Regions" || selectedCategory !== "All Types"
  const regionOptions = useMemo(
    () => ({
      "All Regions": t("destinations.allRegions"),
      North: t("regions.north"),
      Central: t("regions.central"),
      South: t("regions.south"),
    }),
    [t],
  )
  const categoryOptions = useMemo(
    () => ({
      "All Types": t("destinations.allTypes"),
      Beach: t("categories.beach"),
      Mountain: t("categories.mountain"),
      Cultural: t("categories.cultural"),
      Historic: t("categories.historic"),
      Urban: t("categories.urban"),
    }),
    [t],
  )

  if (!isLoaded) return null

  return (
    <div className="bg-card border border-border rounded-lg p-4 md:p-6 mb-8">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {/* Search */}
        <div>
          <label className="block text-sm font-semibold mb-2 text-foreground">{t("common.search")}</label>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input
              type="text"
              placeholder={t("destinations.searchPlaceholder")}
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              className="w-full pl-10 pr-3 py-2 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary text-sm"
            />
          </div>
        </div>

        {/* Region Filter */}
        <div>
          <label className="block text-sm font-semibold mb-2 text-foreground">{t("destinations.region")}</label>
          <select
            value={selectedRegion}
            onChange={(e) => onRegionChange(e.target.value)}
            className="w-full px-3 py-2 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary text-sm"
          >
            {REGIONS.map((region) => (
              <option key={region} value={region}>
                {regionOptions[region as keyof typeof regionOptions] ?? region}
              </option>
            ))}
          </select>
        </div>

        {/* Category Filter */}
        <div>
          <label className="block text-sm font-semibold mb-2 text-foreground">{t("destinations.type")}</label>
          <select
            value={selectedCategory}
            onChange={(e) => onCategoryChange(e.target.value)}
            className="w-full px-3 py-2 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary text-sm"
          >
            {CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {categoryOptions[category as keyof typeof categoryOptions] ?? category}
              </option>
            ))}
          </select>
        </div>

        {/* Reset Button */}
        <div className="flex items-end">
          <Button
            onClick={onReset}
            disabled={!isFiltered}
            variant="outline"
            className="w-full bg-transparent"
            size="sm"
          >
            <X className="w-4 h-4 mr-2" />
            {t("destinations.resetFilters")}
          </Button>
        </div>
      </div>
    </div>
  )
}
