"use client"

import type { ReactNode } from "react"
import { Analytics } from "@vercel/analytics/next"
import { PwaInstallPrompt } from "@/components/pwa-install-prompt"
import { ServiceWorkerRegister } from "@/components/service-worker-register"
import { AuthProvider } from "./auth-context"
import { ChatProvider } from "./chat-context"

interface ProvidersProps {
  children: ReactNode
}

export function Providers({ children }: ProvidersProps) {
  return (
    <AuthProvider>
      <ChatProvider>{children}</ChatProvider>
      <PwaInstallPrompt />
      <ServiceWorkerRegister />
      <Analytics />
    </AuthProvider>
  )
}
