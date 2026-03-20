import type { LucideIcon } from "lucide-react"
import { Facebook, MessageSquare, Phone, Mail } from "lucide-react"

export interface ContactOption {
  id: string
  label: string
  value: string
  href: string
  icon: LucideIcon
  helper: string
}

export const CONTACT_OPTIONS: ContactOption[] = [
  {
    id: "facebook",
    label: "Facebook",
    value: "facebook.com/cuong.entic",
    href: "https://www.facebook.com/cuong.entic/",
    icon: Facebook,
    helper: "Nhắn tin qua Facebook",
  },
  {
    id: "zalo",
    label: "Zalo",
    value: "0706 608 882",
    href: "https://zalo.me/0706608882",
    icon: MessageSquare,
    helper: "Kết nối qua Zalo",
  },
  {
    id: "phone",
    label: "Điện thoại",
    value: "0706 608 882",
    href: "tel:0706608882",
    icon: Phone,
    helper: "Gọi trực tiếp",
  },
  {
    id: "email",
    label: "Gmail",
    value: "cuongvnabc@gmail.com",
    href: "mailto:cuongvnabc@gmail.com",
    icon: Mail,
    helper: "Gửi email",
  },
]
