"use client"

import { useState } from "react"
import { VIETNAM_PROVINCES } from "@/lib/provinces"
import { useRouter } from "next/navigation"

export function ProvinceSelector() {
  const [selectedProvince, setSelectedProvince] = useState<string | null>(null)
  const router = useRouter()

  const handleProvinceSelect = (provinceId: string) => {
    setSelectedProvince(provinceId)
    router.push(`/explore/${provinceId}`)
  }

  // Group provinces by region
  const provincesByRegion = VIETNAM_PROVINCES.reduce(
    (acc, province) => {
      if (!acc[province.region]) acc[province.region] = []
      acc[province.region].push(province)
      return acc
    },
    {} as Record<string, typeof VIETNAM_PROVINCES>,
  )

  const regions = ["North", "Central", "South"]

  return (
    <div className="py-12 md:py-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-12">
          <h2 className="text-3xl md:text-4xl font-bold text-foreground mb-4">Select Your Province</h2>
          <p className="text-lg text-foreground/70">
            Choose a province to explore destinations, festivals, activities, hotels, and restaurants
          </p>
        </div>

        {/* Regions with Provinces */}
        {regions.map((region) => (
          <div key={region} className="mb-16">
            <h3 className="text-2xl font-bold text-foreground mb-6 pb-3 border-b-2 border-primary">{region} Vietnam</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {provincesByRegion[region]?.map((province) => (
                <button
                  key={province.id}
                  onClick={() => handleProvinceSelect(province.id)}
                  className="group relative overflow-hidden rounded-lg h-48 cursor-pointer transition-transform hover:scale-105"
                >
                  <img
                    src={province.imageUrl || "/placeholder.svg"}
                    alt={province.name}
                    className="absolute inset-0 w-full h-full object-cover group-hover:brightness-50 transition-all duration-300"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent flex items-end p-4">
                    <span className="text-white font-semibold text-lg">{province.name}</span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
