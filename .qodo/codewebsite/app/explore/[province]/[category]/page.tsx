import { VIETNAM_PROVINCES, CATEGORIES } from "@/lib/provinces"

interface CategoryPageProps {
  params: Promise<{ province: string; category: string }>
}

export async function generateStaticParams() {
  const params: Array<{ province: string; category: string }> = []
  VIETNAM_PROVINCES.forEach((province) => {
    CATEGORIES.forEach((category) => {
      params.push({ province: province.id, category: category.id })
    })
  })
  return params
}

export default async function CategoryPage({ params }: CategoryPageProps) {
  const { province: provinceId, category: categoryId } = await params
  const province = VIETNAM_PROVINCES.find((p) => p.id === provinceId)
  const category = CATEGORIES.find((c) => c.id === categoryId)

  if (!province || !category) {
    return <div>Page not found</div>
  }

  return (
    <main className="flex-1">
      <section className="bg-gradient-to-b from-primary/10 to-background py-12 md:py-16 border-b border-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h1 className="text-4xl md:text-5xl font-bold text-foreground mb-4 text-balance">
            {category.name} in {province.name}
          </h1>
          <p className="text-lg text-foreground/70 max-w-2xl text-balance">
            Explore {category.name.toLowerCase()} available in {province.name}
          </p>
        </div>
      </section>

      <section className="py-12 md:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            <div className="p-6 rounded-lg bg-card border border-border text-center">
              <p className="text-foreground/70">
                Content will be populated from your FastAPI backend for {category.name.toLowerCase()} in {province.name}
              </p>
            </div>
          </div>
        </div>
      </section>
    </main>
  )
}
