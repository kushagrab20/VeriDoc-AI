"use client"

import { useEffect, useState } from "react"
import { AnalyticsCharts } from "@/components/analytics-charts"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { TrendingUp, Clock, Target } from "lucide-react"
import { createBrowserClient } from "@/lib/supabase/client"

export default function AnalyticsPage() {
  const [metrics, setMetrics] = useState({
    avgTime: "2.3 min",
    accuracy: "98.5%",
    reduction: "76%",
  })

  useEffect(() => {
    loadMetrics()

    const supabase = createBrowserClient()

    const channel = supabase
      .channel("analytics-metrics-changes")
      .on("postgres_changes", { event: "*", schema: "public", table: "provider_data" }, () => {
        console.log("[v0] Analytics metrics changed, reloading...")
        setTimeout(() => loadMetrics(), 500)
      })
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [])

  const loadMetrics = async () => {
    const supabase = createBrowserClient()

    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) return

    const { data, error } = await supabase.from("provider_data").select("*").eq("user_id", user.id)

    if (error || !data || data.length === 0) return

    const totalRecords = data.length
    const aiAutomatedRecords = data.filter((d) => d.confidence_score >= 85).length
    const avgConfidence = data.reduce((sum, d) => sum + d.confidence_score, 0) / totalRecords
    const automationRate = (aiAutomatedRecords / totalRecords) * 100

    const avgTime = Math.max(1, 45 - automationRate * 0.4).toFixed(1)
    const reduction = Math.min(95, 50 + automationRate).toFixed(0)

    setMetrics({
      avgTime: `${avgTime} min`,
      accuracy: `${avgConfidence.toFixed(1)}%`,
      reduction: `${reduction}%`,
    })
  }

  return (
    <div className="space-y-6 animate-fade-in-up">
      <div>
        <h2 className="text-3xl font-bold tracking-tight">Analytics Dashboard</h2>
        <p className="text-muted-foreground mt-2">Track validation performance and efficiency metrics</p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="animate-fade-in-up">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Avg Validation Time</CardTitle>
            <Clock className="h-4 w-4 text-[rgb(20,184,166)]" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{metrics.avgTime}</div>
            <p className="text-xs text-muted-foreground mt-1">
              <span className="text-[rgb(34,197,94)]">-45%</span> from previous period
            </p>
          </CardContent>
        </Card>
        <Card className="animate-fade-in-up animation-delay-100">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Accuracy Improvement</CardTitle>
            <Target className="h-4 w-4 text-[rgb(20,184,166)]" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{metrics.accuracy}</div>
            <p className="text-xs text-muted-foreground mt-1">
              <span className="text-[rgb(34,197,94)]">+12%</span> from baseline
            </p>
          </CardContent>
        </Card>
        <Card className="animate-fade-in-up animation-delay-200">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Manual Effort Reduction</CardTitle>
            <TrendingUp className="h-4 w-4 text-[rgb(20,184,166)]" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{metrics.reduction}</div>
            <p className="text-xs text-muted-foreground mt-1">
              <span className="text-[rgb(34,197,94)]">+8%</span> this month
            </p>
          </CardContent>
        </Card>
      </div>

      <AnalyticsCharts />
    </div>
  )
}
