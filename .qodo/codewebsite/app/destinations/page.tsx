"use client"

import { useState, useMemo } from "react"
import { Header } from "@/components/header"
import { Footer } from "@/components/footer"
import { DestinationCard } from "@/components/destination-card"
import { DestinationFilters } from "@/components/destination-filters"

// Sample destination data - will be replaced with FastAPI backend call
const SAMPLE_DESTINATIONS = [
  {
    id: "1",
    name: "Ha Long Bay",
    region: "North",
    category: "Beach",
    description: "UNESCO World Heritage site featuring thousands of limestone islands and emerald waters.",
    image: "/destinations/halong-bay.jpg",
    rating: 4.8,
    bestTime: "October - April",
  },
  {
    id: "2",
    name: "Hanoi",
    region: "North",
    category: "Cultural",
    description: "Vietnam's capital city blending ancient traditions with modern urban life.",
    image: "/destinations/hanoi.jpg",
    rating: 4.6,
    bestTime: "September - November",
  },
  {
    id: "3",
    name: "Hoi An",
    region: "Central",
    category: "Historic",
    description: "Ancient town with well-preserved architecture and lantern-lit streets.",
    image: "/destinations/hoian.jpg",
    rating: 4.7,
    bestTime: "October - April",
  },
  {
    id: "4",
    name: "Sapa",
    region: "North",
    category: "Mountain",
    description: "Mountain town known for terraced rice fields and ethnic minority villages.",
    image: "/destinations/sapa.jpg",
    rating: 4.5,
    bestTime: "September - November",
  },
  {
    id: "5",
    name: "Ho Chi Minh City",
    region: "South",
    category: "Urban",
    description: "Bustling metropolis and gateway to the Mekong Delta.",
    image: "/destinations/hcm.jpg",
    rating: 4.4,
    bestTime: "November - February",
  },
  {
    id: "6",
    name: "Phu Quoc Island",
    region: "South",
    category: "Beach",
    description: "Tropical island paradise with pristine beaches and clear waters.",
    image: "/destinations/phuquoc.jpg",
    rating: 4.6,
    bestTime: "November - April",
  },
  {
    id: "7",
    name: "Mekong Delta",
    region: "South",
    category: "Cultural",
    description: "Vast river delta with floating markets, fruit orchards, and rural villages.",
    image: "/destinations/mekong.jpg",
    rating: 4.5,
    bestTime: "November - February",
  },
  {
    id: "8",
    name: "Da Nang",
    region: "Central",
    category: "Beach",
    description: "Coastal city with golden beaches and access to nearby landmarks.",
    image: "/destinations/danang.jpg",
    rating: 4.5,
    bestTime: "June - September",
  },
]

export default function DestinationsPage() {
  const [searchQuery, setSearchQuery] = useState("")
  const [selectedRegion, setSelectedRegion] = useState("All Regions")
  const [selectedCategory, setSelectedCategory] = useState("All Types")

  // Filter destinations based on search and filters
  const filteredDestinations = useMemo(() => {
    return SAMPLE_DESTINATIONS.filter((destination) => {
      const matchesSearch =
        destination.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        destination.description.toLowerCase().includes(searchQuery.toLowerCase())

      const matchesRegion = selectedRegion === "All Regions" || destination.region === selectedRegion
      const matchesCategory = selectedCategory === "All Types" || destination.category === selectedCategory

      return matchesSearch && matchesRegion && matchesCategory
    })
  }, [searchQuery, selectedRegion, selectedCategory])

  const handleReset = () => {
    setSearchQuery("")
    setSelectedRegion("All Regions")
    setSelectedCategory("All Types")
  }

  return (
    <div className="flex flex-col min-h-screen">
      <Header />

      <main className="flex-1">
        {/* Page Header */}
        <section className="bg-gradient-to-b from-primary/5 to-background py-12 md:py-16 border-b border-border">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <h1 className="text-3xl md:text-5xl font-bold text-foreground mb-4 text-balance">
              Explore Vietnamese Destinations
            </h1>
            <p className="text-lg text-foreground/70 max-w-2xl text-balance">
              Discover {SAMPLE_DESTINATIONS.length} amazing destinations across Vietnam. Filter by region and type to
              find your perfect adventure.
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
            <div className="mb-6 flex items-center justify-between">
              <p className="text-sm text-foreground/70">
                Showing <span className="font-semibold text-foreground">{filteredDestinations.length}</span> of{" "}
                <span className="font-semibold text-foreground">{SAMPLE_DESTINATIONS.length}</span> destinations
              </p>
            </div>

            {/* Destinations Grid */}
            {filteredDestinations.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {filteredDestinations.map((destination) => (
                  <DestinationCard key={destination.id} {...destination} />
                ))}
              </div>
            ) : (
              <div className="text-center py-16">
                <p className="text-lg text-foreground/70 mb-4">No destinations found matching your criteria.</p>
                <button
                  onClick={handleReset}
                  className="inline-flex items-center justify-center px-6 py-2 rounded-lg bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors"
                >
                  Reset Filters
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
