import type React from "react"
import { ProvinceHeader } from "@/components/province-header"
import { CategoryTabs } from "@/components/category-tabs"
import { VIETNAM_PROVINCES } from "@/lib/provinces"

interface ProvinceLayoutProps {
  children: React.ReactNode
  params: Promise<{ province: string }>
}

export async function generateStaticParams() {
  return VIETNAM_PROVINCES.map((province) => ({
    province: province.id,
  }))
}

export default async function ProvinceLayout({ children, params }: ProvinceLayoutProps) {
  const { province: provinceId } = await params
  const province = VIETNAM_PROVINCES.find((p) => p.id === provinceId)

  if (!province) {
    return <div>Province not found</div>
  }

  return (
    <div className="flex flex-col min-h-screen">
      <ProvinceHeader currentProvince={provinceId} provinceName={province.name} />
      <CategoryTabs provinceId={provinceId} />
      {children}
    </div>
  )
}
