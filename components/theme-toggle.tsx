"use client"

import * as React from "react"
import { Moon, Sun } from "lucide-react"
import { useTheme } from "next-themes"
import { Button } from "@/components/ui/button"

export function ThemeToggle() {
  const { theme, setTheme } = useTheme()
  const [mounted, setMounted] = React.useState(false)

  React.useEffect(() => {
    setMounted(true)
  }, [])

  React.useEffect(() => {
    if (mounted && theme) {
      console.log("[v0] Current theme:", theme)
      console.log("[v0] Theme in localStorage:", localStorage.getItem("veridoc-ai-theme"))
      console.log("[v0] HTML class:", document.documentElement.className)
    }
  }, [theme, mounted])

  if (!mounted) {
    return <Button variant="ghost" size="icon" className="h-9 w-9" />
  }

  const toggleTheme = () => {
    const newTheme = theme === "dark" ? "light" : "dark"
    console.log("[v0] Switching theme from", theme, "to", newTheme)
    setTheme(newTheme)
  }

  return (
    <Button variant="ghost" size="icon" className="h-9 w-9" onClick={toggleTheme}>
      {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
      <span className="sr-only">Toggle theme</span>
    </Button>
  )
}
