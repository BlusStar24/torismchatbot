import { Header } from "@/components/header"
import { Footer } from "@/components/footer"
import { ExploreTicker } from "@/components/explore-ticker"
import { ExploreContent } from "./explore-content"

export const metadata = {
  title: "Explore Vietnam by Province",
  description: "Select your province to explore destinations, festivals, activities, hotels, and restaurants",
}

export default function ExplorePage() {
  return (
    <div className="flex flex-col min-h-screen">
      <Header />
      <ExploreTicker />
      <main className="flex-1">
        <ExploreContent />
      </main>
      <Footer />
    </div>
  )
}
