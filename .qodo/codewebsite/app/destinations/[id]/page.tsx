"use client"

import { useState } from "react"
import { Header } from "@/components/header"
import { Footer } from "@/components/footer"
import { Breadcrumb } from "@/components/breadcrumb"
import Link from "next/link"
import { Star, MapPin, Bookmark, Share2 } from "lucide-react"
import { Button } from "@/components/ui/button"

// Sample destination details - will be replaced with FastAPI backend call
const DESTINATION_DETAILS: Record<string, any> = {
  "1": {
    id: "1",
    name: "Ha Long Bay",
    region: "North",
    category: "Beach",
    description: "UNESCO World Heritage site featuring thousands of limestone islands and emerald waters.",
    rating: 4.8,
    reviews: 2450,
    bestTime: "October - April",
    coordinates: { lat: 20.8517, lng: 107.1909 },
    longDescription:
      "Ha Long Bay is the stunning centerpiece of northeastern Vietnam. With nearly 2,000 karst limestone peaks rising from the turquoise waters and thousands of islands, it's one of the most visually spectacular UNESCO World Heritage Sites. The bay covers an area of approximately 1,553 square kilometers.",
    highlights: [
      "Limestone karst formations",
      "Emerald green waters",
      "Island cave explorations",
      "Sunrise boat cruises",
      "Floating villages",
      "Water sports activities",
    ],
    highlights_description: [
      "Explore thousands of dramatic limestone peaks shaped over millions of years",
      "Crystal clear waters perfect for swimming and snorkeling",
      "Visit mysterious caves filled with stalactites and stalagmites",
      "Experience magical sunrise views from the water",
      "Visit traditional fishing communities living on the water",
      "Try kayaking, rock climbing, and other water sports",
    ],
    practical_info: [
      { title: "Getting There", content: "Ha Long City is about 160km from Hanoi (2-3 hours by car or bus)" },
      {
        title: "Best Time to Visit",
        content: "October to April offers the best weather with temperatures between 15-25°C",
      },
      { title: "Duration", content: "Most visitors spend 2-3 days exploring the bay" },
      { title: "Accommodation", content: "Options range from luxury cruise ships to budget guesthouses" },
    ],
    tips: [
      "Book cruises in advance during peak season (Oct-Apr)",
      "Bring seasickness medication if prone to motion sickness",
      "Pack sunscreen and a hat for sun protection",
      "Consider an overnight cruise for a more immersive experience",
      "Early morning departures offer the best photo opportunities",
    ],
  },
  "2": {
    id: "2",
    name: "Hanoi",
    region: "North",
    category: "Cultural",
    description: "Vietnam's capital city blending ancient traditions with modern urban life.",
    rating: 4.6,
    reviews: 3200,
    bestTime: "September - November",
    coordinates: { lat: 21.0285, lng: 105.8542 },
    longDescription:
      "Hanoi is the heart and soul of Vietnam. This ancient capital seamlessly blends 1,000 years of tradition with modern development. From the chaotic energy of Old Quarter markets to the serene lakes and French colonial architecture, Hanoi offers an authentic Vietnamese experience.",
    highlights: [
      "Old Quarter street food",
      "Hoan Kiem Lake",
      "French colonial architecture",
      "Water puppet theater",
      "Museum visits",
      "Temple and pagoda explorations",
    ],
    highlights_description: [
      "Navigate narrow streets filled with shops, restaurants, and traditional crafts",
      "Walk around the tranquil lake in the heart of the city",
      "Admire centuries-old French buildings and tree-lined streets",
      "Watch traditional water puppetry performances",
      "Explore Vietnam's history and culture through museums",
      "Visit spiritual sites and ancient temples throughout the city",
    ],
    practical_info: [
      { title: "Getting There", content: "Noi Bai International Airport is about 25km north of the city" },
      { title: "Best Time to Visit", content: "September to November offers pleasant weather and minimal rainfall" },
      { title: "Duration", content: "3-4 days is ideal for exploring major sites" },
      { title: "Accommodation", content: "Options throughout the city from budget hostels to 5-star hotels" },
    ],
    tips: [
      "The Old Quarter is chaotic but worth exploring on foot",
      "Eat at street stalls for authentic food and local interaction",
      "Take a cyclo (pedicab) ride for a unique perspective",
      "Visit lakes early morning for a peaceful atmosphere",
      "Haggle respectfully at markets",
    ],
  },
}

interface DestinationPageProps {
  params: {
    id: string
  }
}

export default function DestinationDetailPage({ params }: DestinationPageProps) {
  const destination = DESTINATION_DETAILS[params.id]
  const [isSaved, setIsSaved] = useState(false)

  if (!destination) {
    return (
      <div className="flex flex-col min-h-screen">
        <Header />
        <main className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <h1 className="text-2xl font-bold mb-4">Destination Not Found</h1>
            <p className="text-foreground/70 mb-6">Sorry, we couldn't find the destination you're looking for.</p>
            <Link
              href="/destinations"
              className="inline-flex items-center justify-center px-6 py-2 rounded-lg bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors"
            >
              Back to Destinations
            </Link>
          </div>
        </main>
        <Footer />
      </div>
    )
  }

  return (
    <div className="flex flex-col min-h-screen">
      <Header />

      <main className="flex-1">
        {/* Hero Section with Image */}
        <section className="relative h-96 md:h-[500px] bg-gradient-to-br from-primary/20 to-secondary/20 flex items-center justify-center">
          <div className="text-center text-foreground/60">
            <MapPin className="w-16 h-16 mx-auto mb-4 opacity-30" />
            <p className="text-lg">{destination.name}</p>
          </div>
        </section>

        {/* Content Section */}
        <section className="py-12 md:py-16 bg-background">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
            {/* Breadcrumb */}
            <Breadcrumb items={[{ label: "Destinations", href: "/destinations" }, { label: destination.name }]} />

            {/* Header with Title and Actions */}
            <div className="mb-8">
              <div className="flex items-start justify-between gap-4 mb-4">
                <div>
                  <p className="text-sm font-semibold text-primary/60 uppercase tracking-wider mb-2">
                    {destination.region}
                  </p>
                  <h1 className="text-4xl md:text-5xl font-bold text-foreground mb-4 text-balance">
                    {destination.name}
                  </h1>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => setIsSaved(!isSaved)}
                    className={`p-2 rounded-lg border transition-colors ${
                      isSaved
                        ? "bg-primary/10 border-primary text-primary"
                        : "bg-card border-border text-foreground/60 hover:text-foreground"
                    }`}
                  >
                    <Bookmark className="w-5 h-5" />
                  </button>
                  <button className="p-2 rounded-lg border border-border text-foreground/60 hover:text-foreground transition-colors">
                    <Share2 className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Rating */}
              <div className="flex items-center gap-4 mb-6">
                <div className="flex items-center gap-2">
                  <div className="flex items-center">
                    {[...Array(5)].map((_, i) => (
                      <Star
                        key={i}
                        className={`w-4 h-4 ${i < Math.floor(destination.rating) ? "fill-accent text-accent" : "text-muted-foreground"}`}
                      />
                    ))}
                  </div>
                  <span className="font-semibold">{destination.rating.toFixed(1)}</span>
                  <span className="text-foreground/60">({destination.reviews} reviews)</span>
                </div>
              </div>

              <p className="text-lg text-foreground/80 leading-relaxed text-balance">{destination.longDescription}</p>
            </div>

            {/* Highlights Section */}
            <div className="mb-12 pb-12 border-b border-border">
              <h2 className="text-2xl font-bold mb-6">Must-See Highlights</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {destination.highlights.map((highlight: string, index: number) => (
                  <div key={index} className="p-4 bg-card border border-border rounded-lg">
                    <h3 className="font-semibold text-foreground mb-2">{highlight}</h3>
                    <p className="text-sm text-foreground/70">{destination.highlights_description[index]}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Practical Information */}
            <div className="mb-12 pb-12 border-b border-border">
              <h2 className="text-2xl font-bold mb-6">Practical Information</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {destination.practical_info.map((info: any, index: number) => (
                  <div key={index}>
                    <h3 className="font-semibold text-foreground mb-2">{info.title}</h3>
                    <p className="text-foreground/70">{info.content}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Travel Tips */}
            <div className="mb-12">
              <h2 className="text-2xl font-bold mb-6">Travel Tips</h2>
              <ul className="space-y-3">
                {destination.tips.map((tip: string, index: number) => (
                  <li key={index} className="flex gap-3 text-foreground/70">
                    <span className="text-primary font-bold mt-1">•</span>
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Call to Action */}
            <div className="bg-primary/10 border border-primary/20 rounded-lg p-8 text-center">
              <h3 className="text-2xl font-bold mb-3">Ready to explore {destination.name}?</h3>
              <p className="text-foreground/70 mb-6">
                Use our AI chatbot to get personalized recommendations and tips.
              </p>
              <div className="flex flex-col sm:flex-row gap-3 justify-center">
                <Button asChild size="lg">
                  <a href="#chat">Chat with AI Assistant</a>
                </Button>
                <Button asChild variant="outline" size="lg">
                  <Link href="/destinations">View Other Destinations</Link>
                </Button>
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  )
}
