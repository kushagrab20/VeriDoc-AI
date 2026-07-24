"use client"

import { useEffect, useState } from "react"
import { ProviderTable } from "@/components/provider-table"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { createBrowserClient } from "@/lib/supabase/client"

export default function ValidationPage() {
  const [stats, setStats] = useState({
    total: 0,
    verified: 0,
    needsReview: 0,
  })
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    loadStats()

    const supabase = createBrowserClient()

    const channel = supabase
      .channel("validation-changes")
      .on("postgres_changes", { event: "*", schema: "public", table: "provider_data" }, (payload) => {
        console.log("[v0] Validation data changed, reloading...", payload)
        loadStats()
      })
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [])

  const loadStats = async () => {
    const supabase = createBrowserClient()

    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      setLoading(false)
      return
    }

    console.log("[v0] Loading validation stats for user:", user.id)

    const { data, error } = await supabase
      .from("provider_data")
      .select("status, confidence_score")
      .eq("user_id", user.id)

    if (error) {
      console.error("[v0] Error loading stats:", error)
      setLoading(false)
      return
    }

    const total = data?.length || 0
    const verified = data?.filter((d) => d.status === "Verified").length || 0
    const needsReview =
      data?.filter((d) => d.status === "Pending" || d.status === "Flagged" || d.confidence_score < 85).length || 0

    console.log("[v0] Validation stats:", { total, verified, needsReview })

    setStats({ total, verified, needsReview })
    setLoading(false)
  }

  return (
    <div className="space-y-6 animate-fade-in-up">
      <div>
        <h2 className="text-3xl font-bold tracking-tight">AI Validation & Confidence Scoring</h2>
        <p className="text-muted-foreground mt-2">Review provider records with AI-generated confidence scores</p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="animate-fade-in-up">
          <CardHeader className="pb-3">
            <CardDescription>Total Records</CardDescription>
            <CardTitle className="text-3xl text-[rgb(37,99,235)]">{loading ? "..." : stats.total}</CardTitle>
          </CardHeader>
        </Card>
        <Card className="animate-fade-in-up animation-delay-100">
          <CardHeader className="pb-3">
            <CardDescription>Verified</CardDescription>
            <CardTitle className="text-3xl text-[rgb(34,197,94)]">{loading ? "..." : stats.verified}</CardTitle>
          </CardHeader>
        </Card>
        <Card className="animate-fade-in-up animation-delay-200">
          <CardHeader className="pb-3">
            <CardDescription>Needs Review</CardDescription>
            <CardTitle className="text-3xl text-[rgb(245,158,11)]">{loading ? "..." : stats.needsReview}</CardTitle>
          </CardHeader>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Provider Records</CardTitle>
          <CardDescription>AI-validated healthcare provider information</CardDescription>
        </CardHeader>
        <CardContent>
          <ProviderTable />
        </CardContent>
      </Card>
    </div>
  )
}
