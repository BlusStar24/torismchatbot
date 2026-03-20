import Link from "next/link"
import { withBasePath } from "@/lib/environment"

const ERROR_MESSAGES: Record<string, string> = {
  AccessDenied: "Tài khoản Google không được phép truy cập ứng dụng này.",
  OAuthCallback: "Không thể hoàn tất đăng nhập với Google. Vui lòng thử lại.",
  OAuthAccountNotLinked:
    "Email Google này đã tồn tại với phương thức khác. Vui lòng đăng nhập bằng phương thức ban đầu.",
}

export default async function AuthErrorPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>
}) {
  const params = await searchParams
  const code = params.error ?? "OAuthCallback"
  const message =
    ERROR_MESSAGES[code] ||
    "Có lỗi xảy ra trong quá trình đăng nhập. Vui lòng thử lại hoặc dùng phương thức khác."

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 px-4 text-center text-white">
      <div className="max-w-md space-y-4 rounded-2xl border border-white/10 bg-white/5 p-8 shadow-2xl backdrop-blur">
        <p className="text-sm font-semibold uppercase tracking-widest text-emerald-300">
          Lỗi đăng nhập
        </p>
        <h1 className="text-3xl font-bold">Không thể đăng nhập</h1>
        <p className="text-base text-slate-200">{message}</p>
        <div className="rounded-lg bg-black/30 p-3 text-sm text-slate-300">
          Mã lỗi: <span className="font-mono text-emerald-300">{code}</span>
        </div>
        <div className="flex flex-col gap-3 pt-2">
          <Link
            href={withBasePath("/")}
            className="rounded-lg bg-emerald-500 px-4 py-2 font-semibold text-white transition hover:bg-emerald-400"
          >
            Quay lại trang đăng nhập
          </Link>
          <Link
            href="mailto:support@travelmate.local"
            className="text-sm text-slate-300 underline hover:text-white"
          >
            Liên hệ hỗ trợ
          </Link>
        </div>
      </div>
    </main>
  )
}
