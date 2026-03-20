"use client"

import { useState } from "react"
import { useChat } from "@/app/chat-context"
import { useAuth } from "@/app/auth-context"
import { Button } from "@/components/ui/button"
import { Plus, Trash2, LogOut, Menu, X } from "lucide-react"

interface ChatSidebarProps {
  isOpen?: boolean
  onClose?: () => void
}

export function ChatSidebar({ isOpen = true, onClose }: ChatSidebarProps) {
  const { conversations, currentConversationId, createConversation, setCurrentConversation, deleteConversation } =
    useChat()
  const { user, logout } = useAuth()
  const [isHovering, setIsHovering] = useState<string | null>(null)

  const handleNewChat = () => {
    const newTitle = "Hộp thoại mới"
    createConversation(newTitle).catch((error) =>
      console.error("Không thể tạo cuộc trò chuyện mới:", error),
    )
  }

  const handleLogout = () => {
    logout().catch((error) => console.error("Đăng xuất thất bại:", error))
  }

  const handleDeleteConversation = (conversationId: string) => {
    if (typeof window !== "undefined") {
      const confirmed = window.confirm("Bạn có chắc chắn muốn xóa hộp thoại này? Thao tác không thể hoàn tác.")
      if (!confirmed) return
    }
    deleteConversation(conversationId).catch((error) =>
      console.error("❌ Không thể xóa cuộc trò chuyện:", error),
    )
  }

  return (
    <div
      className={`flex h-full flex-col border-r border-emerald-200 bg-white dark:border-slate-700 dark:bg-slate-800 ${isOpen ? "w-64" : "w-0 overflow-hidden"}`}
    >
      {/* Header */}
      <div className="border-b border-emerald-200 p-4 dark:border-slate-700">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-foreground">TravelMate VietNam</h2>
          {onClose && (
            <button onClick={onClose} className="md:hidden">
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        <Button
          onClick={handleNewChat}
          variant="outline"
          className="w-full border-emerald-200 hover:bg-emerald-50 dark:border-slate-600 dark:hover:bg-slate-700 bg-transparent"
        >
          <Plus className="mr-2 h-4 w-4" />
          Cuộc trò chuyện mới
        </Button>
      </div>

      {/* Conversations List */}
      <div className="flex-1 overflow-y-auto px-2 py-4">
        <div className="space-y-2">
          {conversations.map((conv) => (
            <div
              key={conv.id}
              onMouseEnter={() => setIsHovering(conv.id)}
              onMouseLeave={() => setIsHovering(null)}
              className="group relative"
            >
              <button
                onClick={() => setCurrentConversation(conv.id)}
                className={`w-full truncate rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                  currentConversationId === conv.id
                    ? "bg-gradient-to-r from-teal-500 to-emerald-600 text-white"
                    : "text-foreground hover:bg-emerald-50 dark:hover:bg-slate-700"
                }`}
              >
                {conv.title}
              </button>
              {isHovering === conv.id && (
                <button
                  onClick={() => handleDeleteConversation(conv.id)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 hover:bg-red-100 dark:hover:bg-red-900/30"
                >
                  <Trash2 className="h-4 w-4 text-red-600 dark:text-red-400" />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* User Info & Logout */}
      <div className="border-t border-emerald-200 p-4 dark:border-slate-700">
        <div className="mb-3 rounded-lg bg-emerald-50 p-3 dark:bg-slate-700/50">
          <p className="truncate text-xs font-medium text-foreground">Đăng nhập:</p>
          <p className="truncate text-xs text-muted-foreground">{user?.email}</p>
        </div>
        <Button
          onClick={handleLogout}
          variant="outline"
          className="w-full border-red-200 text-red-600 hover:bg-red-50 dark:border-red-900/30 dark:text-red-400 dark:hover:bg-red-900/20 bg-transparent"
        >
          <LogOut className="mr-2 h-4 w-4" />
          Đăng xuất
        </Button>
      </div>
    </div>
  )
}

export function MobileSidebarToggle({ isOpen, onToggle }: { isOpen: boolean; onToggle: () => void }) {
  return (
    <button onClick={onToggle} className="inline-flex md:hidden">
      {isOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
    </button>
  )
}
