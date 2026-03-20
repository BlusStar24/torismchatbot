import type React from "react"
import { Header } from "@/components/header"
import { CategoryTabs } from "@/components/category-tabs"
import { VIETNAM_PROVINCES, findProvince } from "@/lib/provinces"

interface ProvinceLayoutProps {
  children: React.ReactNode
  params: Promise<{ province: string }>
}

export async function generateStaticParams() {
  const params: Array<{ province: string }> = []
  VIETNAM_PROVINCES.forEach((province) => {
    params.push({ province: province.id })
    params.push({ province: String(province.provinceId) })
  })
  return params
}

export default async function ProvinceLayout({ children, params }: ProvinceLayoutProps) {
  const { province: provinceId } = await params
  const province = findProvince(provinceId)

  if (!province) {
    return <div>Province not found</div>
  }

  return (
    <div className="flex flex-col min-h-screen">
      <Header />
      <CategoryTabs provinceId={provinceId} />
      <div className="flex-1">{children}</div>
    </div>
  )
}
