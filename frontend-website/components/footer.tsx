"use client"

import Link from "next/link"
import { MapPin, Mail } from "lucide-react"
import { CONTACT_OPTIONS } from "@/lib/contact-options"
import { useTranslation } from "@/hooks/use-translation"

export function Footer() {
  const { t, tp, isLoaded } = useTranslation()
  if (!isLoaded) return null

  const year = new Date().getFullYear()

  return (
    <footer className="bg-foreground text-background pt-16 pb-12">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
        {/* CONTENT */}
        <div className="grid gap-10 lg:grid-cols-[2fr,1.2fr] items-start">
          <div className="grid gap-10 sm:grid-cols-2">
            {/* Brand */}
            <div className="space-y-6">
              <div className="flex items-center gap-4">
                <span className="h-12 w-12 rounded-full bg-background/10 flex items-center justify-center">
                  <MapPin className="w-5 h-5" />
                </span>
                <div>
                  <p className="text-xs uppercase tracking-[0.2em] text-background/60">TravelMate</p>
                  <p className="text-2xl font-semibold leading-tight">TravelMate VietNam</p>
                </div>
              </div>
              <p className="text-base text-background/80 leading-relaxed">
                {t("footer.description")}
              </p>
              <div className="grid gap-4 text-sm text-background/70">
                <div>
                  <p className="text-background font-semibold">TP. Hồ Chí Minh</p>
                  <p>140 Lê Trọng Tấn, Tân Phú</p>
                </div>
                <div>
                  <p className="text-background font-semibold">TravelMate Lab</p>
                  <p>Sáng tạo công cụ du lịch thông minh cho mọi người.</p>
                </div>
              </div>
            </div>

            {/* Quick Links */}
            <div className="space-y-6">
              <div>
                <h3 className="text-lg font-semibold mb-2">{t("footer.explore")}</h3>
                <p className="text-sm text-background/60">
                  {t("footer.description")}
                </p>
              </div>
              <div className="space-y-4">
                <Link
                  href="/destinations"
                  className="flex items-center justify-between rounded-2xl border border-background/10 px-4 py-3 text-sm font-medium hover:bg-background/10 transition"
                >
                  <span>{t("footer.allDestinations")}</span>
                  <span className="text-base">↗</span>
                </Link>
                <Link
                  href="/explore"
                  className="flex items-center justify-between rounded-2xl border border-background/10 px-4 py-3 text-sm font-medium hover:bg-background/10 transition"
                >
                  <span>{t("footer.exploreProvinces")}</span>
                  <span className="text-base">↗</span>
                </Link>
              </div>
              <div className="rounded-2xl border border-background/10 p-4 text-sm text-background/70">
                <p className="font-semibold text-background mb-1">Cộng đồng TravelMate</p>
                <p>
                  Cập nhật hành trình mới, bộ sưu tập hình ảnh và chia sẻ kinh nghiệm từ sinh viên HUIT.
                </p>
              </div>
            </div>
          </div>

          {/* Contact */}
          <div className="rounded-3xl bg-background text-foreground p-6 shadow-2xl border border-black/5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-lg font-semibold">Liên hệ hỗ trợ</p>
                <p className="text-sm text-foreground/60">Chọn kênh phù hợp với bạn</p>
              </div>
              <span className="h-10 w-10 rounded-full bg-primary/10 text-primary flex items-center justify-center">
                <Mail className="w-4 h-4" />
              </span>
            </div>

            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              {CONTACT_OPTIONS.map((option) => {
                const Icon = option.icon
                return (
                  <a
                    key={option.id}
                    href={option.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex h-full flex-col gap-2 rounded-2xl border border-border/60 bg-foreground/5 p-4 hover:-translate-y-0.5 hover:border-primary hover:bg-primary/5 transition"
                  >
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-full bg-primary/10 text-primary flex items-center justify-center">
                        <Icon className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-foreground">{option.label}</p>
                        <p className="text-xs text-foreground/60">{option.helper}</p>
                      </div>
                    </div>
                    <p className="text-sm font-medium text-primary">{option.value}</p>
                  </a>
                )
              })}
            </div>
          </div>
        </div>

        {/* MAP FULL WIDTH */}
        <section className="space-y-4">
          <div className="flex items-center justify-between text-sm text-background/70">
            <div>
              <p className="text-base font-semibold text-background">Bản đồ TravelMate</p>
              <p>Thăm văn phòng dự án tại Trường Đại học Công Thương TP.HCM.</p>
            </div>
            <p className="hidden sm:block">Google Maps</p>
          </div>
          <div className="rounded-3xl overflow-hidden border border-background/15 shadow-2xl">
            <iframe
              title="TravelMate VietNam Location"
              src="https://www.google.com/maps/embed?pb=!1m14!1m8!1m3!1d15676.26938571208!2d106.628666!3d10.806154!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x31752be27d8b4f4d%3A0x92dcba2950430867!2zVHLGsOG7nW5nIMSQ4bqhaSBo4buNYyBDw7RuZyBUaMawxqFuZyBUUC4gSOG7kyBDaMOtIE1pbmggKEhVSVQp!5e0!3m2!1svi!2sus!4v1763462309743!5m2!1svi!2sus"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              allowFullScreen
              className="w-full h-72 md:h-80 border-0"
            />
          </div>
        </section>

        {/* COPYRIGHT */}
        <div className="pt-6 border-t border-background/20 text-center text-sm text-background/60">
          <p>{tp("footer.copyright", { year })}</p>
        </div>
      </div>
    </footer>
  )
}
