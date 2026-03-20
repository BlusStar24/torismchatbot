"use client"

import { Search, X } from "lucide-react"
import { Button } from "@/components/ui/button"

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
  const isFiltered = searchQuery || selectedRegion !== "All Regions" || selectedCategory !== "All Types"

  return (
    <div className="bg-card border border-border rounded-lg p-4 md:p-6 mb-8">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {/* Search */}
        <div>
          <label className="block text-sm font-semibold mb-2 text-foreground">Search</label>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search destinations..."
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              className="w-full pl-10 pr-3 py-2 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary text-sm"
            />
          </div>
        </div>

        {/* Region Filter */}
        <div>
          <label className="block text-sm font-semibold mb-2 text-foreground">Region</label>
          <select
            value={selectedRegion}
            onChange={(e) => onRegionChange(e.target.value)}
            className="w-full px-3 py-2 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary text-sm"
          >
            {REGIONS.map((region) => (
              <option key={region} value={region}>
                {region}
              </option>
            ))}
          </select>
        </div>

        {/* Category Filter */}
        <div>
          <label className="block text-sm font-semibold mb-2 text-foreground">Type</label>
          <select
            value={selectedCategory}
            onChange={(e) => onCategoryChange(e.target.value)}
            className="w-full px-3 py-2 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary text-sm"
          >
            {CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {category}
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
            Reset Filters
          </Button>
        </div>
      </div>
    </div>
  )
}
