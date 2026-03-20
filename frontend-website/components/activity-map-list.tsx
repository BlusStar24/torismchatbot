"use client"

import type { Activity } from "@/lib/tourism-types"
import { ResourceMapList } from "@/components/resource-map-list"

interface ActivityMapListProps {
  items: Activity[]
  provinceName: string
}

export function ActivityMapList({ items, provinceName }: ActivityMapListProps) {
  return (
    <ResourceMapList variant="activity" items={items} provinceName={provinceName} />
  )
}
