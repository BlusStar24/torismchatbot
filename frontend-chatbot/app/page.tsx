"use client"

import { useAuth } from "@/app/auth-context"
import { LoginForm } from "@/components/login-form"
import { ChatInterface } from "@/components/chat-interface"

function AppContent() {
  const { isLoggedIn, isLoading } = useAuth()

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-slate-900">
        <p className="text-sm text-muted-foreground">Đang kiểm tra phiên đăng nhập...</p>
      </div>
    )
  }

  if (!isLoggedIn) {
    return <LoginForm />
  }

  return <ChatInterface />
}

export default function Home() {
  return (
    <AppContent />
  )
}
