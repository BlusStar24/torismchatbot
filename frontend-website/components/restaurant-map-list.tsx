"use client"

import type { Restaurant } from "@/lib/tourism-types"
import { ResourceMapList } from "@/components/resource-map-list"

interface RestaurantMapListProps {
  items: Restaurant[]
  provinceName: string
}

export function RestaurantMapList({ items, provinceName }: RestaurantMapListProps) {
  return (
    <ResourceMapList variant="restaurant" items={items} provinceName={provinceName} />
  )
}
