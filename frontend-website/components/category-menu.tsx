"use client"

import { CATEGORIES } from "@/lib/provinces"
import { useRouter } from "next/navigation"

interface CategoryMenuProps {
  provinceId: string
}

export function CategoryMenu({ provinceId }: CategoryMenuProps) {
  const router = useRouter()

  const handleCategorySelect = (categoryId: string) => {
    router.push(`/explore/${provinceId}/${categoryId}`)
  }

  return (
    <div className="py-12 md:py-16 bg-gradient-to-b from-primary/5 to-background">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-12">
          <h2 className="text-3xl md:text-4xl font-bold text-foreground mb-4">What are you interested in?</h2>
          <p className="text-lg text-foreground/70">Choose a category to explore</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {CATEGORIES.map((category) => (
            <button
              key={category.id}
              onClick={() => handleCategorySelect(category.id)}
              className="p-6 rounded-lg bg-card border-2 border-border hover:border-primary hover:bg-primary/5 transition-all duration-300 text-center group"
            >
              <div className="text-4xl mb-3 group-hover:scale-110 transition-transform">{category.icon}</div>
              <h3 className="text-xl font-semibold text-foreground group-hover:text-primary transition-colors">
                {category.name}
              </h3>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
