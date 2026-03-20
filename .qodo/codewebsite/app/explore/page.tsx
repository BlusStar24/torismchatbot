import { Header } from "@/components/header"
import { Footer } from "@/components/footer"
import { ProvinceSelector } from "@/components/province-selector"

export const metadata = {
  title: "Explore Vietnam by Province",
  description: "Select your province to explore destinations, festivals, activities, hotels, and restaurants",
}

export default function ExplorePage() {
  return (
    <div className="flex flex-col min-h-screen">
      <Header />
      <main className="flex-1">
        {/* Hero Section */}
        <section className="bg-gradient-to-b from-primary/10 to-background py-12 md:py-16 border-b border-border">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
            <h1 className="text-4xl md:text-5xl font-bold text-foreground mb-4 text-balance">Explore Vietnam</h1>
            <p className="text-lg text-foreground/70 max-w-2xl mx-auto text-balance">
              Start your journey by selecting a province, then discover destinations, festivals, activities, hotels, and
              restaurants.
            </p>
          </div>
        </section>

        <ProvinceSelector />
      </main>
      <Footer />
    </div>
  )
}
