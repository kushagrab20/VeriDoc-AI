"use client"

import { useEffect, useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Bar, BarChart, Cell, Pie, PieChart, ResponsiveContainer, XAxis, YAxis, Tooltip, Legend } from "recharts"
import { createBrowserClient } from "@/lib/supabase/client"

interface BeforeAfterData {
  category: string
  before: number
  after: number
}

interface AutomationData {
  name: string
  value: number
  color: string
}

export function AnalyticsCharts() {
  const [beforeAfterData, setBeforeAfterData] = useState<BeforeAfterData[]>([])
  const [automationData, setAutomationData] = useState<AutomationData[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    loadAnalytics()

    const supabase = createBrowserClient()

    const channel = supabase
      .channel("analytics-changes")
      .on("postgres_changes", { event: "*", schema: "public", table: "provider_data" }, (payload) => {
        console.log("[v0] Analytics data changed, reloading...", payload)
        setTimeout(() => loadAnalytics(), 500)
      })
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [])

  const loadAnalytics = async () => {
    setLoading(true)

    const supabase = createBrowserClient()

    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      setLoading(false)
      return
    }

    console.log("[v0] Loading analytics for user:", user.id)

    const { data, error } = await supabase.from("provider_data").select("*").eq("user_id", user.id)

    if (error) {
      console.error("[v0] Error loading analytics:", error)
      setLoading(false)
      return
    }

    console.log("[v0] Analytics data loaded:", data?.length, "records")
    console.log("[v0] Provider names:", data?.map((d) => d.provider_name).join(", "))

    const totalRecords = data?.length || 0
    const verifiedRecords = data?.filter((d) => d.status === "Verified").length || 0
    const needsReviewRecords =
      data?.filter((d) => d.confidence_score < 85 || d.status === "Pending" || d.status === "Flagged").length || 0
    const aiAutomatedRecords = totalRecords - needsReviewRecords

    const automationRate = totalRecords > 0 ? (aiAutomatedRecords / totalRecords) * 100 : 0
    const errorRate = totalRecords > 0 ? (needsReviewRecords / totalRecords) * 100 : 0

    console.log("[v0] Calculated metrics:", {
      totalRecords,
      verifiedRecords,
      needsReviewRecords,
      aiAutomatedRecords,
      automationRate,
    })

    setBeforeAfterData([
      { category: "Manual Review Time", before: 45, after: Math.max(5, 45 - automationRate * 0.4) },
      { category: "Error Rate", before: 15, after: Math.max(1, errorRate) },
      { category: "Processing Cost", before: 100, after: Math.max(20, 100 - automationRate) },
      { category: "Throughput", before: 50, after: Math.min(95, 50 + automationRate) },
    ])

    setAutomationData([
      { name: "AI Automated", value: aiAutomatedRecords, color: "rgb(37, 99, 235)" },
      { name: "Human Review", value: needsReviewRecords, color: "rgb(20, 184, 166)" },
    ])

    setLoading(false)
  }

  if (loading) {
    return (
      <div className="rounded-md border p-8 text-center">
        <p className="text-muted-foreground">Loading analytics...</p>
      </div>
    )
  }

  if (automationData.every((d) => d.value === 0)) {
    return (
      <div className="rounded-md border p-8 text-center">
        <p className="text-muted-foreground">No data available yet. Upload files to see analytics.</p>
      </div>
    )
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Card className="col-span-1">
        <CardHeader>
          <CardTitle>Before vs After VeriDoc AI</CardTitle>
          <CardDescription>Performance improvements across key metrics</CardDescription>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={beforeAfterData}>
              <XAxis
                dataKey="category"
                fontSize={12}
                tickLine={false}
                axisLine={false}
                tick={{ fill: "rgb(100, 116, 139)" }}
              />
              <YAxis fontSize={12} tickLine={false} axisLine={false} tick={{ fill: "rgb(100, 116, 139)" }} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "white",
                  border: "1px solid rgb(226, 232, 240)",
                  borderRadius: "0.5rem",
                  boxShadow: "0 1px 3px 0 rgb(0 0 0 / 0.1)",
                }}
                cursor={{ fill: "rgb(241, 245, 249)" }}
              />
              <Legend />
              <Bar dataKey="before" fill="rgb(148, 163, 184)" radius={[8, 8, 0, 0]} name="Before" />
              <Bar dataKey="after" fill="rgb(37, 99, 235)" radius={[8, 8, 0, 0]} name="After" />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <Card className="col-span-1">
        <CardHeader>
          <CardTitle>AI Automation vs Human Review</CardTitle>
          <CardDescription>Distribution of validation methods</CardDescription>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={300}>
            <PieChart>
              <Pie
                data={automationData}
                cx="50%"
                cy="50%"
                labelLine={false}
                label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                outerRadius={100}
                innerRadius={60}
                fill="rgb(37, 99, 235)"
                dataKey="value"
              >
                {automationData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={index === 0 ? "rgb(37, 99, 235)" : "rgb(20, 184, 166)"} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{
                  backgroundColor: "white",
                  border: "1px solid rgb(226, 232, 240)",
                  borderRadius: "0.5rem",
                  boxShadow: "0 1px 3px 0 rgb(0 0 0 / 0.1)",
                }}
              />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </div>
  )
}
