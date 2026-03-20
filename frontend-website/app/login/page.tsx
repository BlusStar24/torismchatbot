"use client"

import { useAuth } from "@/app/auth-context"
import { LoginForm } from "@/components/login-form"
import Link from "next/link"

export default function LoginPage() {
  const { isLoggedIn } = useAuth()

  if (isLoggedIn) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-background px-4 text-center">
        <div className="max-w-md space-y-2">
          <h1 className="text-3xl font-semibold text-foreground">Bạn đã đăng nhập</h1>
          <p className="text-foreground/70">
            Tiếp tục khám phá TravelMate VietNam hoặc mở chatbot để trải nghiệm đồng bộ.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-4">
          <Link
            href="/"
            className="rounded-full bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground shadow hover:bg-primary/90"
          >
            Quay lại trang chủ
          </Link>
          <Link
            href="https://chatbot.bluestarxc.dpdns.org/"
            className="rounded-full border border-border px-6 py-3 text-sm font-semibold text-foreground hover:border-primary hover:text-primary"
          >
            Mở chatbot
          </Link>
        </div>
      </div>
    )
  }

  return <LoginForm />
}
