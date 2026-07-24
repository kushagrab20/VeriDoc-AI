"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { Activity, Upload, ShieldCheck, UserCheck, BarChart3, Database, FileText, TrendingUp } from "lucide-react"
import { cn } from "@/lib/utils"

const navItems = [
  {
    title: "Data Upload",
    href: "/dashboard",
    icon: Upload,
  },
  {
    title: "AI Validation",
    href: "/dashboard/validation",
    icon: ShieldCheck,
  },
  {
    title: "Human Review",
    href: "/dashboard/review",
    icon: UserCheck,
  },
  {
    title: "Analytics",
    href: "/dashboard/analytics",
    icon: BarChart3,
  },
  {
    title: "Verified Directory",
    href: "/dashboard/directory",
    icon: Database,
  },
  {
    title: "Audit Log",
    href: "/dashboard/audit",
    icon: FileText,
  },
  {
    title: "Before vs After",
    href: "/dashboard/comparison",
    icon: TrendingUp,
  },
]

export function DashboardSidebar() {
  const pathname = usePathname()

  return (
    <aside className="w-64 border-r border-border bg-card flex flex-col">
      <div className="p-6 border-b border-border">
        <div className="flex items-center gap-2">
          <Activity className="h-6 w-6" />
          <span className="text-xl font-bold">VeriDoc AI</span>
        </div>
      </div>
      <nav className="flex-1 p-4 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon
          const isActive = pathname === item.href
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors",
                isActive
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
              )}
            >
              <Icon className="h-5 w-5" />
              {item.title}
            </Link>
          )
        })}
      </nav>
    </aside>
  )
}
