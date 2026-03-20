"use client"

import { useEffect, useMemo, useRef, useState } from "react"

import type { Destination } from "@/lib/tourism-types"
import { DestinationCard } from "@/components/destination-card"
import { ProvinceMap } from "@/components/province-map"
import { useTranslation } from "@/hooks/use-translation"

interface DestinationKeywordFilterProps {
  destinations: Destination[]
  provinceName: string
  totalCount: number
}

const extractKeywords = (category?: string) =>
  (category || "")
    .split(/[|,\/]/)
    .map((keyword) => keyword.trim())
    .filter(Boolean)

const hasCoordinates = (destination: Destination) =>
  typeof destination.latitude === "number" && typeof destination.longitude === "number"

export function DestinationKeywordFilter({ destinations, provinceName, totalCount }: DestinationKeywordFilterProps) {
  const { t, tp, isLoaded } = useTranslation()
  const categorizedDestinations = useMemo(
    () =>
      destinations.map((destination) => ({
        destination,
        keywords: extractKeywords(destination.category),
      })),
    [destinations],
  )

  const keywordOptions = useMemo(() => {
    const keywordMap = new Map<string, string>()
    categorizedDestinations.forEach(({ keywords }) => {
      keywords.forEach((keyword) => {
        const normalized = keyword.toLowerCase()
        if (!keywordMap.has(normalized)) {
          keywordMap.set(normalized, keyword)
        }
      })
    })
    return Array.from(keywordMap.values()).sort((a, b) => a.localeCompare(b))
  }, [categorizedDestinations])

  const [selectedKeyword, setSelectedKeyword] = useState<string | null>(null)
  const [activeDestinationId, setActiveDestinationId] = useState<string | null>(null)
  const mapSectionRef = useRef<HTMLDivElement | null>(null)

  const filteredDestinations = useMemo(() => {
    if (!selectedKeyword) return destinations

    const normalizedSelected = selectedKeyword.toLowerCase()
    return categorizedDestinations
      .filter(({ keywords }) => keywords.some((keyword) => keyword.toLowerCase() === normalizedSelected))
      .map(({ destination }) => destination)
  }, [selectedKeyword, categorizedDestinations, destinations])

  const mapPoints = useMemo(
    () =>
      filteredDestinations
        .filter(hasCoordinates)
        .map((destination) => ({
          id: destination.id,
          name: destination.name,
          latitude: destination.latitude,
          longitude: destination.longitude,
          address: destination.address || destination.province,
          category: destination.category,
          description: destination.description,
        })),
    [filteredDestinations],
  )

  useEffect(() => {
    if (!mapPoints.length) {
      if (activeDestinationId) {
        setActiveDestinationId(null)
      }
      return
    }

    if (!activeDestinationId || !mapPoints.some((point) => point.id === activeDestinationId)) {
      setActiveDestinationId(mapPoints[0].id)
    }
  }, [mapPoints, activeDestinationId])

  const focusDestinationOnMap = (destinationId: string) => {
    setActiveDestinationId(destinationId)
    if (!mapPoints.length) return
    requestAnimationFrame(() => {
      mapSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
    })
  }

  if (!isLoaded) return null

  return (
    <div className="space-y-6">
      <div className="text-sm text-foreground/70">
        {tp("keywordFilter.summary", {
          current: filteredDestinations.length,
          total: totalCount,
          province: provinceName,
        })}
      </div>
      {keywordOptions.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <p className="text-sm text-foreground/70">{t("keywordFilter.filterLabel")}</p>
            {selectedKeyword && (
              <button
                type="button"
                className="text-xs text-primary hover:underline"
                onClick={() => setSelectedKeyword(null)}
              >
                {t("keywordFilter.clear")}
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={`px-3 py-1 rounded-full border text-sm transition-colors ${
                selectedKeyword === null
                  ? "bg-primary text-primary-foreground border-primary"
                  : "border-border text-foreground/70 hover:border-primary/60"
              }`}
              onClick={() => setSelectedKeyword(null)}
            >
              {t("keywordFilter.all")}
            </button>
            {keywordOptions.map((keyword) => {
              const isActive = selectedKeyword === keyword
              return (
                <button
                  key={keyword}
                  type="button"
                  className={`px-3 py-1 rounded-full border text-sm capitalize transition-colors ${
                    isActive
                      ? "bg-primary text-primary-foreground border-primary"
                      : "border-border text-foreground/70 hover:border-primary/60"
                  }`}
                  onClick={() => setSelectedKeyword(keyword)}
                >
                  {keyword}
                </button>
              )
            })}
          </div>
        </div>
      )}

      {mapPoints.length > 0 && (
        <div ref={mapSectionRef} className="rounded-xl border border-border p-4 scroll-mt-8">
          <h3 className="text-sm font-semibold text-foreground/70 mb-2">
            {tp("keywordFilter.mapHeading", { province: provinceName })}
          </h3>
          <ProvinceMap
            provinceName={provinceName}
            points={mapPoints}
            activePointId={activeDestinationId}
            onPointSelect={(id) => setActiveDestinationId(id)}
            height={420}
          />
        </div>
      )}

      {filteredDestinations.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredDestinations.map((destination) => (
            <DestinationCard
              key={destination.id}
              {...destination}
              onFocusRequest={focusDestinationOnMap}
            />
          ))}
        </div>
      ) : (
        <div className="p-6 rounded-lg bg-card border border-border text-center space-y-2">
          <p className="font-semibold text-foreground">{t("keywordFilter.emptyTitle")}</p>
          <p className="text-sm text-foreground/70">{t("keywordFilter.emptyDescription")}</p>
        </div>
      )}
    </div>
  )
}
