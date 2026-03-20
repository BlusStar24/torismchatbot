import { VIETNAM_PROVINCES, findProvince } from "@/lib/provinces"

interface ProvincePageProps {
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

export default async function ProvincePage({ params }: ProvincePageProps) {
  const { province: provinceId } = await params
  const province = findProvince(provinceId)

  if (!province) {
    return <div>Province not found</div>
  }

  return (
    <main className="flex-1 pt-0">
      <section className="bg-gradient-to-b from-primary/8 via-background to-background py-16 md:py-24 border-b border-border/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-6">
          <div className="space-y-3">
            <h1 className="text-5xl md:text-6xl font-bold text-foreground text-balance leading-tight">
              {province.name}
            </h1>
            <p className="text-lg md:text-xl text-foreground/70 max-w-2xl mx-auto text-balance font-medium leading-relaxed">
              Discover amazing experiences in {province.name}
            </p>
          </div>
          <div className="flex items-center justify-center gap-2 text-sm text-foreground/60 pt-4">
            <div className="h-1 w-12 bg-gradient-to-r from-primary to-secondary rounded-full"></div>
            <span>Explore the best of this region</span>
            <div className="h-1 w-12 bg-gradient-to-r from-secondary to-accent rounded-full"></div>
          </div>
        </div>
      </section>

      {/* Content guidance section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 md:py-20">
        <div className="text-center space-y-4">
          <p className="text-foreground/70 text-lg font-medium">
            Select a category from the menu above to explore {province.name}
          </p>
          <p className="text-foreground/50 text-base">
            Browse destinations, festivals, activities, hotels, and restaurants
          </p>
        </div>
      </section>
    </main>
  )
}
