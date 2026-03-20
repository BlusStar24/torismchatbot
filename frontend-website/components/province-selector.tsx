"use client"

import { useMemo } from "react"
import { PROVINCE_GROUPS, type ProvinceGroupDefinition } from "@/lib/province-groups"
import { VIETNAM_PROVINCES, type VietnamProvince, type RegionName } from "@/lib/provinces"
import { ProvinceImageSlider } from "@/components/province-image-slider"
import { useRouter } from "next/navigation"
import { useTranslation } from "@/hooks/use-translation"

export function ProvinceSelector() {
  const router = useRouter()
  const { t, isLoaded } = useTranslation()

  const handleProvinceSelect = (province: VietnamProvince) => {
    router.push(`/explore/${province.provinceId}/destinations`)
  }

  type ProvinceGroupCard = ProvinceGroupDefinition & {
    displayName: string
    imageUrl: string
    region: RegionName
    provinces: VietnamProvince[]
  }

  const provinceGroupCards = useMemo(() => {
    const provinceById = new Map(VIETNAM_PROVINCES.map((province) => [province.provinceId, province]))
    const provinceByName = new Map(VIETNAM_PROVINCES.map((province) => [province.name, province]))

    return PROVINCE_GROUPS.map((group) => {
      const provinces = group.oldProvinceIds
        .map((provinceId) => provinceById.get(provinceId))
        .filter((province): province is VietnamProvince => Boolean(province))

      if (!provinces.length) {
        return null
      }

      const centerProvince = provinceByName.get(group.centerName)
      const fallbackRegion: RegionName = "South"
      const firstProvinceRegion = provinces[0].region ?? fallbackRegion
      const region = centerProvince?.region ?? firstProvinceRegion

      const imageUrl = centerProvince?.imageUrl ?? provinces[0].imageUrl ?? "/placeholder.svg"

      return {
        ...group,
        displayName: centerProvince?.name ?? group.centerName,
        imageUrl,
        region,
        provinces,
      }
    }).filter((group): group is ProvinceGroupCard => Boolean(group))
  }, [])

  const regions: RegionName[] = ["South", "Central", "North"]
  const regionLabels = useMemo(
    () => ({
      North: t("explore.regionLabels.north", "North Vietnam"),
      Central: t("explore.regionLabels.central", "Central Vietnam"),
      South: t("explore.regionLabels.south", "South Vietnam"),
    }),
    [t],
  )

  const groupsByRegion = useMemo(() => {
    const grouped: Record<RegionName, ProvinceGroupCard[]> = {
      North: [],
      Central: [],
      South: [],
    }

    provinceGroupCards.forEach((group) => {
      grouped[group.region].push(group)
    })

    Object.values(grouped).forEach((groupList) => {
      groupList.sort((a, b) => a.displayName.localeCompare(b.displayName, "vi"))
    })

    return grouped
  }, [provinceGroupCards])

  if (!isLoaded) return null

  return (
    <div className="py-12 md:py-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-12">
          <h2 className="text-3xl md:text-4xl font-bold text-foreground mb-4">{t("explore.selectTitle")}</h2>
          <p className="text-lg text-foreground/70">{t("explore.selectDescription")}</p>
        </div>

        {/* Regions with Provinces */}
        {regions.map((region) => (
          <div key={region} className="mb-16">
            <h3 className="text-2xl font-bold text-foreground mb-6 pb-3 border-b-2 border-primary">
              {regionLabels[region]}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {(groupsByRegion[region] || []).map((group) => {
                const sliderImages = group.imageSlides?.length ? group.imageSlides : [group.imageUrl]
                return (
                  <div key={group.newProvinceId} className="relative overflow-hidden rounded-lg h-56">
                    <ProvinceImageSlider images={sliderImages} />
                    {/* Overlay */}
                    <div className="absolute inset-0 pointer-events-none">
                      {/* Gradient background */}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent pointer-events-none"></div>
                      {/* Interactive footer content */}
                      <div className="absolute inset-x-0 bottom-0 p-4 pointer-events-auto">
                        <h4 className="text-2xl font-semibold text-white">{group.displayName}</h4>
                        <div className="mt-3 flex flex-wrap gap-2">
                          {group.provinces.map((province) => (
                            <button
                              key={`${group.newProvinceId}-${province.id}`}
                              type="button"
                              onClick={() => handleProvinceSelect(province)}
                              className="inline-flex items-center justify-center rounded-full bg-white/90 px-3 py-1 text-xs font-semibold text-slate-900 transition-colors hover:bg-emerald-500 hover:text-white"
                            >
                              {province.name}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
