import type { DefaultSession } from "next-auth"
import type { JWT } from "next-auth/jwt"

declare module "next-auth" {
  interface Session {
    user?: {
      id: string
      provider?: string
    } & DefaultSession["user"]
  }

  interface User {
    id?: string
    provider?: string
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    provider?: string
    accessToken?: string
  }
}
