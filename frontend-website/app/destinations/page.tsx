"use client"

import { useState, useMemo, useEffect } from "react"
import { Header } from "@/components/header"
import { Footer } from "@/components/footer"
import { DestinationCard } from "@/components/destination-card"
import { DestinationFilters } from "@/components/destination-filters"
import { apiClient } from "@/lib/api-client"
import type { Destination } from "@/lib/tourism-types"
import { useTranslation } from "@/hooks/use-translation"
export default function DestinationsPage() {
  const [searchQuery, setSearchQuery] = useState("")
  const [selectedRegion, setSelectedRegion] = useState("All Regions")
  const [selectedCategory, setSelectedCategory] = useState("All Types")
  const [destinations, setDestinations] = useState<Destination[]>([])
  const [totalCount, setTotalCount] = useState(0)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { t, tp, isLoaded } = useTranslation()

  useEffect(() => {
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      try {
        setIsLoading(true)
        setError(null)
        const response = await apiClient.getDestinations({
          search: searchQuery.trim() ? searchQuery.trim() : undefined,
          region: selectedRegion !== "All Regions" ? selectedRegion : undefined,
          category: selectedCategory !== "All Types" ? selectedCategory : undefined,
          limit: 24,
        })

        if (!controller.signal.aborted) {
          setDestinations(response.destinations)
          setTotalCount(response.total)
        }
      } catch (fetchError) {
        if (!controller.signal.aborted) {
          console.error("Failed to load destinations", fetchError)
          setError("Could not load destinations right now. Please try again later.")
          setDestinations([])
          setTotalCount(0)
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false)
        }
      }
    }, 300)

    return () => {
      controller.abort()
      clearTimeout(timer)
    }
  }, [searchQuery, selectedRegion, selectedCategory])

  // Filter destinations based on search and filters
  const filteredDestinations = useMemo(() => {
    if (!searchQuery && selectedRegion === "All Regions" && selectedCategory === "All Types") {
      return destinations
    }
    return destinations.filter((destination) => {
      const matchesSearch = searchQuery
        ? destination.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          (destination.description || "").toLowerCase().includes(searchQuery.toLowerCase())
        : true

      const matchesRegion =
        selectedRegion === "All Regions" || (destination.region || "").toLowerCase().includes(selectedRegion.toLowerCase())

      const matchesCategory =
        selectedCategory === "All Types" ||
        (destination.category || "").toLowerCase().includes(selectedCategory.toLowerCase())

      return matchesSearch && matchesRegion && matchesCategory
    })
  }, [destinations, searchQuery, selectedRegion, selectedCategory])

  const handleReset = () => {
    setSearchQuery("")
    setSelectedRegion("All Regions")
    setSelectedCategory("All Types")
  }

  if (!isLoaded) return null

  return (
    <div className="flex flex-col min-h-screen">
      <Header />

      <main className="flex-1">
        {/* Page Header */}
        <section className="bg-gradient-to-b from-primary/5 to-background py-12 md:py-16 border-b border-border">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <h1 className="text-3xl md:text-5xl font-bold text-foreground mb-4 text-balance">{t("destinations.title")}</h1>
            <p className="text-lg text-foreground/70 max-w-2xl text-balance">
              {tp("destinations.subtitle", { count: totalCount })}
            </p>
          </div>
        </section>

        {/* Filters & Content */}
        <section className="py-12 md:py-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <DestinationFilters
              searchQuery={searchQuery}
              selectedRegion={selectedRegion}
              selectedCategory={selectedCategory}
              onSearchChange={setSearchQuery}
              onRegionChange={setSelectedRegion}
              onCategoryChange={setSelectedCategory}
              onReset={handleReset}
            />

            {/* Results Count */}
            <div className="mb-6 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
              <p className="text-sm text-foreground/70">
                {tp("destinations.showing", { current: filteredDestinations.length, total: totalCount })}
              </p>
              {error && <p className="text-sm text-destructive">{error}</p>}
            </div>

            {/* Destinations Grid */}
            {isLoading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {Array.from({ length: 8 }).map((_, idx) => (
                  <div key={idx} className="h-64 rounded-lg border border-border bg-muted animate-pulse" />
                ))}
              </div>
            ) : filteredDestinations.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {filteredDestinations.map((destination) => (
                  <DestinationCard key={destination.id} {...destination} />
                ))}
              </div>
            ) : (
              <div className="text-center py-16">
                <p className="text-lg text-foreground/70 mb-4">{t("destinations.noDestinations")}</p>
                <button
                  onClick={handleReset}
                  className="inline-flex items-center justify-center px-6 py-2 rounded-lg bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors"
                >
                  {t("destinations.resetFilters")}
                </button>
              </div>
            )}
          </div>
        </section>
      </main>

      <Footer />
    </div>
  )
}
