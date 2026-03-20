"use client"

import type { Festival } from "@/lib/tourism-types"
import { ResourceMapList } from "@/components/resource-map-list"

interface FestivalMapListProps {
  items: Festival[]
  provinceName: string
}

export function FestivalMapList({ items, provinceName }: FestivalMapListProps) {
  return (
    <ResourceMapList variant="festival" items={items} provinceName={provinceName} />
  )
}
