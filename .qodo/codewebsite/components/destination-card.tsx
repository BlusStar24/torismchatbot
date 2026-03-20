import Link from "next/link"
import { Star, MapPin } from "lucide-react"

interface DestinationCardProps {
  id: string
  name: string
  region: string
  description: string
  image: string
  rating: number
  bestTime: string
}

export function DestinationCard({ id, name, region, description, image, rating, bestTime }: DestinationCardProps) {
  return (
    <Link href={`/destinations/${id}`}>
      <div className="group rounded-lg overflow-hidden bg-card border border-border hover:border-primary/50 transition-all duration-300 h-full flex flex-col cursor-pointer hover:shadow-lg">
        {/* Image */}
        <div className="relative h-48 sm:h-56 overflow-hidden bg-muted">
          <div className="w-full h-full bg-gradient-to-br from-primary/20 to-secondary/20 flex items-center justify-center">
            <div className="text-center text-muted-foreground">
              <MapPin className="w-12 h-12 mx-auto mb-2 opacity-50" />
              <p className="text-sm">{name}</p>
            </div>
          </div>
          <div className="absolute top-3 right-3 bg-background/80 backdrop-blur px-3 py-1 rounded-full text-sm font-semibold flex items-center gap-1">
            <Star className="w-4 h-4 fill-accent text-accent" />
            <span>{rating.toFixed(1)}</span>
          </div>
        </div>

        {/* Content */}
        <div className="p-4 sm:p-5 flex-1 flex flex-col">
          <div className="mb-2">
            <p className="text-xs font-semibold text-primary/60 uppercase tracking-wider">{region}</p>
            <h3 className="text-lg sm:text-xl font-bold text-foreground group-hover:text-primary transition-colors">
              {name}
            </h3>
          </div>

          <p className="text-sm text-foreground/70 mb-4 line-clamp-2 flex-1">{description}</p>

          <div className="pt-4 border-t border-border">
            <p className="text-xs text-foreground/60">
              <span className="font-semibold">Best time:</span> {bestTime}
            </p>
          </div>
        </div>
      </div>
    </Link>
  )
}
