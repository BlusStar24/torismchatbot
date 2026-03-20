"use client"

import { useEffect, useRef, useState } from "react"

export interface ProvinceMapPoint {
  id: string
  name: string
  latitude?: number
  longitude?: number
  address?: string
  category?: string
  description?: string
}

interface ProvinceMapProps {
  provinceName: string
  points: ProvinceMapPoint[]
  height?: number
  activePointId?: string | null
  onPointSelect?: (id: string) => void
}

type MaplibreModule = {
  Map: new (options: any) => any
  NavigationControl: new (options?: any) => any
  Popup: new (options?: any) => any
  LngLatBounds: new (sw: [number, number], ne: [number, number]) => any
  Marker: new (options?: any) => any
}

type DeckModule = {
  ScatterplotLayer: new (options: any) => any
  MapboxOverlay: new (options: any) => any
}

declare global {
  interface Window {
    maplibregl?: MaplibreModule
    deck?: DeckModule
  }
}

const MAPLIBRE_JS_URL = "https://unpkg.com/maplibre-gl@4.3.2/dist/maplibre-gl.js"
const MAPLIBRE_CSS_URL = "https://unpkg.com/maplibre-gl@4.3.2/dist/maplibre-gl.css"
const DECK_JS_URL = "https://unpkg.com/deck.gl@8.9.33/dist.min.js"
const ROUTE_SOURCE_ID = "province-map-route"
const ROUTE_LAYER_ID = "province-map-route-line"
const ROUTING_API_URL = "https://router.project-osrm.org/route/v1/driving"
const EMPTY_ROUTE_GEOJSON = {
  type: "FeatureCollection",
  features: [],
} as const

type Coordinate = [number, number]

type RouteGeometry = {
  type: "LineString"
  coordinates: Coordinate[]
}

type RouteResult = {
  geometry: RouteGeometry
  distanceKm: number
  durationMinutes: number
}

const OSM_RASTER_STYLE = {
  version: 8,
  name: "OSM Raster",
  sources: {
    osm: {
      type: "raster",
      tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
      tileSize: 256,
      attribution: "© OpenStreetMap contributors",
      maxzoom: 19,
    },
  },
  layers: [
    {
      id: "osm-layer",
      type: "raster",
      source: "osm",
    },
  ],
} as const

let maplibrePromise: Promise<MaplibreModule | null> | null = null
let deckPromise: Promise<DeckModule | null> | null = null
let cssInjected = false

const ensureMaplibreModule = async (): Promise<MaplibreModule | null> => {
  if (typeof window === "undefined") return null
  if (window.maplibregl) return window.maplibregl

  if (!cssInjected) {
    const link = document.createElement("link")
    link.rel = "stylesheet"
    link.href = MAPLIBRE_CSS_URL
    document.head.appendChild(link)
    cssInjected = true
  }

  if (!maplibrePromise) {
    maplibrePromise = new Promise((resolve) => {
      const script = document.createElement("script")
      script.src = MAPLIBRE_JS_URL
      script.async = true
      script.onload = () => resolve(window.maplibregl ?? null)
      script.onerror = () => resolve(null)
      document.head.appendChild(script)
    })
  }

  return maplibrePromise
}

const ensureDeckModule = async (): Promise<DeckModule | null> => {
  if (typeof window === "undefined") return null
  if (window.deck) return window.deck

  if (!deckPromise) {
    deckPromise = new Promise((resolve) => {
      const script = document.createElement("script")
      script.src = DECK_JS_URL
      script.async = true
      script.onload = () => resolve(window.deck ?? null)
      script.onerror = () => resolve(null)
      document.head.appendChild(script)
    })
  }

  return deckPromise
}

const fetchDrivingRoute = async (start: Coordinate, end: Coordinate): Promise<RouteResult | null> => {
  const params = new URLSearchParams({
    overview: "full",
    geometries: "geojson",
  })
  const url = `${ROUTING_API_URL}/${start[0]},${start[1]};${end[0]},${end[1]}?${params.toString()}`

  try {
    const response = await fetch(url)
    if (!response.ok) {
      console.warn("Driving route request failed", response.status, response.statusText)
      return null
    }
    const data = await response.json()
    const route = data.routes?.[0]
    if (!route?.geometry?.coordinates?.length) return null
    return {
      geometry: route.geometry,
      distanceKm: route.distance / 1000,
      durationMinutes: route.duration / 60,
    }
  } catch (error) {
    console.warn("Failed to fetch driving route", error)
    return null
  }
}

const getMidpointCoordinate = (coordinates: Coordinate[]): Coordinate | null => {
  if (!coordinates.length) return null
  return coordinates[Math.floor(coordinates.length / 2)]
}

const hasCoordinates = (point: ProvinceMapPoint) =>
  typeof point.latitude === "number" && typeof point.longitude === "number"

const buildPopupHtml = (point: ProvinceMapPoint, provinceName: string) => {
  const descriptionHtml = point.description
    ? `<div style="font-size:12px;color:#475569;margin-top:4px;">${point.description}</div>`
    : ""
  return `<strong>${point.name}</strong><br/>${point.address || provinceName}<br/><span style="font-size:12px;color:#64748b;">${point.category || ""
    }</span>${descriptionHtml}`
}

export function ProvinceMap({
  provinceName,
  points,
  height = 360,
  activePointId = null,
  onPointSelect,
}: ProvinceMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<any>(null)
  const maplibreModuleRef = useRef<MaplibreModule | null>(null)
  const deckModuleRef = useRef<DeckModule | null>(null)
  const overlayRef = useRef<any>(null)
  const popupRef = useRef<any>(null)
  const pointsRef = useRef<ProvinceMapPoint[]>([])
  const mapLoadedRef = useRef(false)
  const userLocationRef = useRef<[number, number] | null>(null)
  const userLocationMarkerRef = useRef<any>(null)
  const pendingLocationPromiseRef = useRef<Promise<[number, number] | null> | null>(null)
  const routeLabelMarkerRef = useRef<any>(null)
  const routeRequestIdRef = useRef(0)
  const [localActiveId, setLocalActiveId] = useState<string | null>(activePointId ?? null)
  const activePointRef = useRef<string | null>(localActiveId)

  useEffect(() => {
    activePointRef.current = localActiveId
  }, [localActiveId])

  useEffect(() => {
    setLocalActiveId(activePointId ?? null)
  }, [activePointId])

  const showPopup = (point: ProvinceMapPoint, coordinate?: [number, number]) => {
    const maplibre = maplibreModuleRef.current
    const map = mapRef.current
    if (!maplibre || !map || typeof point.latitude !== "number" || typeof point.longitude !== "number") return

    popupRef.current?.remove?.()
    popupRef.current = new maplibre.Popup({ closeButton: false, offset: 12 })
      .setLngLat(coordinate || [point.longitude, point.latitude])
      .setHTML(buildPopupHtml(point, provinceName))
      .addTo(map)
  }

  const updateOverlay = (data: ProvinceMapPoint[], highlightedId: string | null) => {
    const deckModule = deckModuleRef.current
    const overlay = overlayRef.current
    if (!deckModule || !overlay || !data.length) return

    overlay.setProps({
      layers: [
        new deckModule.ScatterplotLayer({
          id: "province-map-layer",
          data,
          pickable: true,
          opacity: 0.85,
          filled: true,
          stroked: true,
          radiusMinPixels: 12,
          radiusMaxPixels: 80,
          radiusScale: 40,
          lineWidthMinPixels: 2,
          getPosition: (item: ProvinceMapPoint) => [item.longitude!, item.latitude!],
          getFillColor: (item: ProvinceMapPoint) => (item.id === highlightedId ? [234, 88, 12, 230] : [29, 78, 216, 220]),
          getLineColor: [255, 255, 255, 255],
          onClick: ({ object, coordinate }: { object?: ProvinceMapPoint; coordinate?: [number, number] }) => {
            if (!object) return
            if (object.id === activePointRef.current) {
              onPointSelect?.(object.id)
              focusOnPoint(object, coordinate)
            } else {
              setLocalActiveId(object.id)
              onPointSelect?.(object.id)
            }
          },
        }),
      ],
    })
  }

  const ensureRouteLayer = () => {
    const map = mapRef.current
    if (!map || !mapLoadedRef.current) return
    if (!map.getSource(ROUTE_SOURCE_ID)) {
      map.addSource(ROUTE_SOURCE_ID, {
        type: "geojson",
        data: EMPTY_ROUTE_GEOJSON,
      })
    }
    if (!map.getLayer(ROUTE_LAYER_ID)) {
      map.addLayer({
        id: ROUTE_LAYER_ID,
        type: "line",
        source: ROUTE_SOURCE_ID,
        layout: {
          "line-cap": "round",
          "line-join": "round",
        },
        paint: {
          "line-color": "#ea580c",
          "line-width": 3,
          "line-opacity": 0.8,
        },
      })
    }
  }

  const clearRouteLabel = () => {
    if (routeLabelMarkerRef.current) {
      try {
        routeLabelMarkerRef.current.remove()
      } catch (err) {
        console.warn("Failed to remove route label marker", err)
      }
      routeLabelMarkerRef.current = null
    }
  }

  const clearRouteVisualization = () => {
    clearRouteLabel()
    if (!mapLoadedRef.current || !mapRef.current) return
    const source = mapRef.current.getSource(ROUTE_SOURCE_ID) as any
    source?.setData(EMPTY_ROUTE_GEOJSON)
  }

  const updateUserLocationMarker = (coordinate: [number, number]) => {
    const maplibre = maplibreModuleRef.current
    const map = mapRef.current
    if (!maplibre || !map) return

    if (userLocationMarkerRef.current) {
      userLocationMarkerRef.current.setLngLat(coordinate)
    } else {
      userLocationMarkerRef.current = new maplibre.Marker({
        color: "#0ea5e9",
      })
        .setLngLat(coordinate)
        .addTo(map)
    }
  }

  const removeUserLocationMarker = () => {
    if (userLocationMarkerRef.current) {
      try {
        userLocationMarkerRef.current.remove()
      } catch (err) {
        console.warn("Failed to remove user location marker", err)
      }
      userLocationMarkerRef.current = null
    }
  }

  const updateRouteLabel = (distanceKm: number, coordinates: Coordinate[]) => {
    const maplibre = maplibreModuleRef.current
    const map = mapRef.current
    if (!maplibre || !map) return

    const midpoint = getMidpointCoordinate(coordinates)
    if (!midpoint) return

    clearRouteLabel()
    const label = document.createElement("div")
    label.textContent = `${distanceKm.toFixed(1)} km`
    label.style.padding = "4px 10px"
    label.style.borderRadius = "9999px"
    label.style.background = "rgba(15,23,42,0.9)"
    label.style.color = "#f8fafc"
    label.style.fontSize = "12px"
    label.style.fontWeight = "600"
    label.style.boxShadow = "0 6px 18px rgba(15,23,42,0.3)"
    label.style.whiteSpace = "nowrap"

    routeLabelMarkerRef.current = new maplibre.Marker({
      element: label,
      anchor: "center",
    })
      .setLngLat(midpoint)
      .addTo(map)
  }

  const updateRouteLine = (geometry: RouteGeometry, distanceKm: number) => {
    const map = mapRef.current
    if (!map || !mapLoadedRef.current) return
    const source = map.getSource(ROUTE_SOURCE_ID) as any
    if (!source) return
    source.setData({
      type: "FeatureCollection",
      features: [
        {
          type: "Feature",
          properties: { distanceKm },
          geometry,
        },
      ],
    })
    updateRouteLabel(distanceKm, geometry.coordinates)
  }

  const requestUserLocation = async () => {
    if (userLocationRef.current) return userLocationRef.current
    if (pendingLocationPromiseRef.current) return pendingLocationPromiseRef.current
    if (typeof window === "undefined" || typeof navigator === "undefined" || !navigator.geolocation) {
      return null
    }

    pendingLocationPromiseRef.current = new Promise<[number, number] | null>((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          resolve([position.coords.longitude, position.coords.latitude])
        },
        (error) => {
          console.warn("Failed to get user location", error)
          resolve(null)
        },
        {
          enableHighAccuracy: true,
          timeout: 15000,
          maximumAge: 0,
        },
      )
    })

    const location = await pendingLocationPromiseRef.current
    pendingLocationPromiseRef.current = null
    if (location) {
      userLocationRef.current = location
    }
    return location
  }

  const focusOnPoint = (point: ProvinceMapPoint, coordinate?: [number, number]) => {
    if (!mapRef.current || typeof point.latitude !== "number" || typeof point.longitude !== "number") return
    const { latitude, longitude } = point
    showPopup(point, coordinate ?? [longitude, latitude])
    mapRef.current.flyTo({
      center: [longitude, latitude],
      zoom: 11,
      essential: true,
    })

    requestUserLocation()
      .then((location) => {
        if (!mapRef.current) return
        if (location) {
          ensureRouteLayer()
          updateUserLocationMarker(location)
          clearRouteVisualization()
          const destinationCoordinate: Coordinate = [longitude, latitude]
          const requestId = ++routeRequestIdRef.current
          fetchDrivingRoute(location, destinationCoordinate)
            .then((route) => {
              if (!mapRef.current || routeRequestIdRef.current !== requestId) return
              if (route) {
                updateRouteLine(route.geometry, route.distanceKm)
              } else {
                clearRouteVisualization()
              }
            })
            .catch((error) => {
              if (routeRequestIdRef.current !== requestId) return
              console.warn("Driving route promise rejected", error)
              clearRouteVisualization()
            })
        } else {
          clearRouteVisualization()
          removeUserLocationMarker()
        }
      })
      .catch((error) => {
        console.warn("User location promise rejected", error)
      })
  }

  useEffect(() => {
    if (typeof window === "undefined") return undefined

    let disposed = false
    let createdMap: any = null

    const initializeMap = async () => {
      const maplibre = await ensureMaplibreModule()
      const deckModule = await ensureDeckModule()
      if (!maplibre || !deckModule || disposed) return
      maplibreModuleRef.current = maplibre
      deckModuleRef.current = deckModule

      const validPoints = points.filter(hasCoordinates)
      pointsRef.current = validPoints

      if (!validPoints.length) {
        if (mapRef.current) {
          try {
            if (overlayRef.current) {
              mapRef.current.removeControl(overlayRef.current)
            }
            mapRef.current.remove()
          } catch (err) {
            console.warn("Failed to remove maplibre instance cleanly", err)
          }
          overlayRef.current = null
          popupRef.current?.remove?.()
          popupRef.current = null
          mapRef.current = null
        }
        return
      }

      if (!containerRef.current) return

      if (mapRef.current) {
        try {
          if (overlayRef.current) {
            mapRef.current.removeControl(overlayRef.current)
            overlayRef.current = null
          }
          popupRef.current?.remove?.()
          popupRef.current = null
          mapRef.current.remove()
        } catch (err) {
          console.warn("Failed to remove maplibre instance cleanly", err)
        }
        mapRef.current = null
      }

      const initialPoint = validPoints.find((point) => point.id === activePointRef.current) ?? validPoints[0]
      const map = new maplibre.Map({
        container: containerRef.current,
        style: OSM_RASTER_STYLE,
        center: [initialPoint.longitude!, initialPoint.latitude!],
        zoom: 9,
        attributionControl: { compact: true },
      })

      createdMap = map
      mapRef.current = map
      map.addControl(new maplibre.NavigationControl(), "top-right")

      const overlay = new deckModule.MapboxOverlay({ layers: [] })
      overlayRef.current = overlay
      map.addControl(overlay)
      updateOverlay(validPoints, activePointRef.current)

      map.once("load", () => {
        mapLoadedRef.current = true
        ensureRouteLayer()

        if (validPoints.length > 1) {
          const bounds = new maplibre.LngLatBounds(
            [validPoints[0].longitude!, validPoints[0].latitude!],
            [validPoints[0].longitude!, validPoints[0].latitude!],
          )
          validPoints.forEach((point) => bounds.extend([point.longitude!, point.latitude!]))
          map.fitBounds(bounds, { padding: 50, duration: 0 })
        }

        if (activePointRef.current) {
          const target = validPoints.find((point) => point.id === activePointRef.current)
          if (target) {
            focusOnPoint(target)
          }
        }
      })
    }

    initializeMap()

    return () => {
      disposed = true
      popupRef.current?.remove?.()
      popupRef.current = null
      removeUserLocationMarker()
      if (createdMap) {
        try {
          if (overlayRef.current) {
            createdMap.removeControl(overlayRef.current)
            overlayRef.current = null
          }
          createdMap.remove()
        } catch (err) {
          console.warn("Failed to remove maplibre instance during cleanup", err)
        }
        if (mapRef.current === createdMap) {
          mapRef.current = null
        }
      }
      mapLoadedRef.current = false
      userLocationRef.current = null
    }
  }, [points, provinceName])

  useEffect(() => {
    if (!mapRef.current || !overlayRef.current || !pointsRef.current.length) return
    updateOverlay(pointsRef.current, localActiveId)

    if (!localActiveId) {
      popupRef.current?.remove?.()
      popupRef.current = null
      clearRouteVisualization()
      removeUserLocationMarker()
      return
    }

    const target = pointsRef.current.find((point) => point.id === localActiveId)
    if (!target) {
      clearRouteVisualization()
      removeUserLocationMarker()
      return
    }

    if (mapLoadedRef.current) {
      focusOnPoint(target)
    }
  }, [localActiveId])

  if (!points.some(hasCoordinates)) {
    return null
  }

  return (
    <div
      ref={containerRef}
      className="w-full rounded-xl border border-border overflow-hidden"
      style={{ minHeight: height }}
    />
  )
}
