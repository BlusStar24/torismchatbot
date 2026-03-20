"use client"

import Link from "next/link"
import { ArrowUpRight, MapPin } from "lucide-react"
import type { LinkCard } from "@/app/chat-context"

interface LinkCardGridProps {
  cards?: LinkCard[]
}

const formatLabel = (value?: string) => (value || "").replace(/_/g, " ")

export function LinkCardGrid({ cards }: LinkCardGridProps) {
  if (!cards || cards.length === 0) {
    return null
  }

  return (
    <div className="mt-3 space-y-2">
      {cards.map((card, index) => {
        const badge = card.goal || card.sourceTool
        return (
          <Link
            key={`${card.href}-${index}`}
            href={card.href}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-stretch gap-3 rounded-2xl border border-emerald-100 bg-emerald-50/50 p-3 text-sm transition hover:border-emerald-400 hover:bg-emerald-50 dark:border-slate-600/60 dark:bg-slate-800/60 dark:hover:border-emerald-500"
          >
            <div className="h-16 w-16 flex-shrink-0 overflow-hidden rounded-xl border border-emerald-100 bg-white shadow-sm dark:border-slate-600">
              {card.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={card.image}
                  alt={card.title}
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-emerald-100 to-emerald-200 text-emerald-700">
                  <MapPin className="h-6 w-6" />
                </div>
              )}
            </div>
            <div className="flex flex-1 flex-col gap-1">
              <div className="flex items-start justify-between gap-2">
                <p className="font-semibold text-emerald-900 dark:text-emerald-100">{card.title}</p>
                {badge && (
                  <span className="rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-600 shadow dark:bg-slate-900/80">
                    {formatLabel(badge)}
                  </span>
                )}
              </div>
              {card.subtitle && <p className="text-xs text-muted-foreground">{card.subtitle}</p>}
              <div className="flex flex-wrap items-center gap-2 text-xs text-emerald-700 dark:text-emerald-200">
                {card.province && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3 w-3" />
                    {card.province}
                  </span>
                )}
                {card.description && (
                  <span className="line-clamp-2 text-[11px] text-slate-600 dark:text-slate-300">
                    {card.description}
                  </span>
                )}
              </div>
            </div>
            <ArrowUpRight className="mt-1 h-4 w-4 text-emerald-500" />
          </Link>
        )
      })}
    </div>
  )
}
