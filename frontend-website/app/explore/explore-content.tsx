"use client"

import { ProvinceSelector } from "@/components/province-selector"
import { useTranslation } from "@/hooks/use-translation"

export function ExploreContent() {
  const { t, isLoaded } = useTranslation()

  if (!isLoaded) return null

  return (
    <>
      <section className="bg-gradient-to-b from-primary/10 to-background py-12 md:py-16 border-b border-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h1 className="text-4xl md:text-5xl font-bold text-foreground mb-4 text-balance">{t("explore.heroTitle")}</h1>
          <p className="text-lg text-foreground/70 max-w-2xl mx-auto text-balance">{t("explore.heroSubtitle")}</p>
        </div>
      </section>

      <ProvinceSelector />
    </>
  )
}
