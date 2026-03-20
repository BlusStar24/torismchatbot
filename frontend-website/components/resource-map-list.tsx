"use client"

import { useEffect, useMemo, useRef, useState } from "react"

import { ActivityCard } from "@/components/activity-card"
import { FestivalCard } from "@/components/festival-card"
import { ProvinceMap, type ProvinceMapPoint } from "@/components/province-map"
import { RestaurantCard } from "@/components/restaurant-card"
import type { Activity, Festival, Restaurant } from "@/lib/tourism-types"

type ResourceVariant = "activity" | "festival" | "restaurant"
type MappableItem = Activity | Festival | Restaurant

interface ResourceMapListProps<T extends MappableItem> {
  items: T[]
  provinceName: string
  variant: ResourceVariant
  gridClassName?: string
}

const hasCoordinates = (point: ProvinceMapPoint) =>
  typeof point.latitude === "number" && typeof point.longitude === "number"

export function ResourceMapList<T extends MappableItem>({
  items,
  provinceName,
  variant,
  gridClassName = "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6",
}: ResourceMapListProps<T>) {
  const mapSectionRef = useRef<HTMLDivElement | null>(null)

  const mapPoints = useMemo(() => {
    const points: ProvinceMapPoint[] = items
      .map((item) => {
        const address = "address" in item ? item.address : undefined
        const destination = "destination" in item ? item.destination : undefined
        const province = "province" in item ? item.province : undefined
        const category = "category" in item ? item.category : undefined
        const cuisine = "cuisine" in item ? item.cuisine : undefined
        const description = "description" in item ? item.description : undefined
        return {
          id: item.id,
          name: item.name,
          latitude: typeof item.latitude === "number" ? item.latitude : undefined,
          longitude: typeof item.longitude === "number" ? item.longitude : undefined,
          address: address || destination || province || provinceName,
          category: category || cuisine || undefined,
          description: description || undefined,
        }
      })
      .filter(hasCoordinates)

    return points
  }, [items, provinceName])

  const [activeId, setActiveId] = useState<string | null>(mapPoints[0]?.id ?? null)

  useEffect(() => {
    if (!mapPoints.length) {
      if (activeId) {
        setActiveId(null)
      }
      return
    }
    if (!activeId || !mapPoints.some((point) => point.id === activeId)) {
      setActiveId(mapPoints[0].id)
    }
  }, [mapPoints, activeId])

  const focusOnMap = (resourceId: string) => {
    setActiveId(resourceId)
    requestAnimationFrame(() => {
      mapSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
    })
  }

  const renderCardForVariant = (item: MappableItem) => {
    const key = item.id
    switch (variant) {
      case "activity":
        return <ActivityCard key={key} {...(item as Activity)} onFocusRequest={focusOnMap} />
      case "festival":
        return <FestivalCard key={key} {...(item as Festival)} onFocusRequest={focusOnMap} />
      case "restaurant":
        return <RestaurantCard key={key} {...(item as Restaurant)} onFocusRequest={focusOnMap} />
      default:
        return null
    }
  }

  return (
    <div className="space-y-6">
      {mapPoints.length > 0 && (
        <div ref={mapSectionRef} className="rounded-xl border border-border p-4 scroll-mt-8">
          <h3 className="text-sm font-semibold text-foreground/70 mb-2">Bản đồ {provinceName}</h3>
          <ProvinceMap
            provinceName={provinceName}
            points={mapPoints}
            activePointId={activeId}
            onPointSelect={(id) => setActiveId(id)}
            height={420}
          />
        </div>
      )}

      <div className={gridClassName}>{items.map((item) => renderCardForVariant(item))}</div>
    </div>
  )
}
