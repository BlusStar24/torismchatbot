"use client"

import { useState } from "react"
import { useAuth } from "@/app/auth-context"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Compass, Eye, EyeOff, Loader2 } from "lucide-react"

export function LoginForm() {
  const { login, register, loginWithGoogle, isLoading } = useAuth()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [name, setName] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [mode, setMode] = useState<"login" | "register">("login")

  const isBusy = submitting || isLoading

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError(null)
    setSubmitting(true)

    try {
      if (mode === "register") {
        await register({ email, password, name })
      }
      await login(email, password)
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : mode === "register"
            ? "Đăng ký không thành công. Vui lòng thử lại."
            : "Đăng nhập không thành công. Vui lòng thử lại."
      setError(message)
    } finally {
      setSubmitting(false)
    }
  }

  const handleGoogleLogin = async () => {
    setError(null)
    setSubmitting(true)
    try {
      await loginWithGoogle()
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Không thể kết nối tới Google. Vui lòng thử lại."
      setError(message)
      setSubmitting(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-sky-50 via-emerald-50 to-teal-50 p-4 dark:from-slate-900 dark:via-slate-800 dark:to-slate-900">
      <div className="w-full max-w-md">
        <div className="rounded-2xl border border-emerald-200 bg-white p-8 shadow-lg dark:border-slate-700 dark:bg-slate-800">
          <div className="mb-8 flex flex-col items-center gap-3">
            <div className="rounded-lg bg-gradient-to-br from-teal-500 to-emerald-600 p-3">
              <Compass className="h-6 w-6 text-white" />
            </div>
            <h1 className="text-3xl font-bold text-gradient">TravelMate VietNam</h1>
            <p className="text-center text-sm text-muted-foreground">
              Trợ lý du lịch thông minh của bạn
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === "register" && (
              <div>
                <label htmlFor="name" className="block text-sm font-medium text-foreground">
                  Họ tên
                </label>
                <Input
                  id="name"
                  type="text"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Nguyễn Văn A"
                  disabled={isBusy}
                  className="mt-2 border-emerald-200 focus-visible:ring-teal-500 dark:border-slate-600"
                  required
                />
              </div>
            )}
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-foreground">
                Email
              </label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="user@example.com"
                disabled={isBusy}
                className="mt-2 border-emerald-200 focus-visible:ring-teal-500 dark:border-slate-600"
                required
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-medium text-foreground">
                Mật khẩu
              </label>
              <div className="relative mt-2">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="••••••••"
                  disabled={isBusy}
                  className="border-emerald-200 pr-10 focus-visible:ring-teal-500 dark:border-slate-600"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div className="rounded-lg bg-red-50 p-3 text-sm text-red-600 dark:bg-red-900/20 dark:text-red-400">
                {error}
              </div>
            )}

            <Button
              type="submit"
              disabled={isBusy}
              className="w-full bg-gradient-to-r from-teal-500 to-emerald-600 hover:from-teal-600 hover:to-emerald-700"
            >
              {isBusy ? (
                <span className="flex items-center justify-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Đang xử lý...
                </span>
              ) : mode === "register" ? (
                "Đăng ký"
              ) : (
                "Đăng nhập"
              )}
            </Button>
          </form>

          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-emerald-200 dark:border-slate-600" />
            </div>
            <div className="relative flex justify-center text-sm">
              <span className="bg-white px-2 text-muted-foreground dark:bg-slate-800">
                hoặc tiếp tục với
              </span>
            </div>
          </div>

          <Button
            type="button"
            onClick={handleGoogleLogin}
            disabled={isBusy}
            className="w-full border border-slate-200 bg-white text-foreground hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-700 dark:hover:bg-slate-600"
          >
            {isBusy ? (
              <span className="flex items-center justify-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin" />
                Đang mở Google...
              </span>
            ) : (
              "Đăng nhập với Google"
            )}
          </Button>

          <div className="mt-4 text-center text-sm">
            {mode === "login" ? (
              <p>
                Chưa có tài khoản?{" "}
                <button
                  type="button"
                  onClick={() => {
                    setMode("register")
                    setError(null)
                  }}
                  className="font-semibold text-emerald-600 hover:underline"
                >
                  Đăng ký ngay
                </button>
              </p>
            ) : (
              <p>
                Đã có tài khoản?{" "}
                <button
                  type="button"
                  onClick={() => {
                    setMode("login")
                    setError(null)
                  }}
                  className="font-semibold text-emerald-600 hover:underline"
                >
                  Đăng nhập
                </button>
              </p>
            )}
          </div>

          <div className="mt-6 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-muted-foreground dark:border-slate-600 dark:bg-slate-700/50">
            <p className="font-medium text-foreground">Gợi ý:</p>
            <p className="mt-1">
              Đăng nhập bằng Google để đồng bộ cuộc trò chuyện trên mọi thiết bị.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
