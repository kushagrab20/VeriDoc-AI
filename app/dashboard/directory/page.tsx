"use client"

import { useState, useEffect } from "react"
import { DirectoryTable } from "@/components/directory-table"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { createBrowserClient } from "@/lib/supabase/client"

export default function DirectoryPage() {
  const [verifiedCount, setVerifiedCount] = useState(0)

  useEffect(() => {
    loadVerifiedCount()
  }, [])

  const loadVerifiedCount = async () => {
    try {
      const supabase = createBrowserClient()
      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (!user) return

      const { count, error } = await supabase
        .from("provider_data")
        .select("*", { count: "exact", head: true })
        .eq("user_id", user.id)
        .eq("status", "Verified")
        .gte("confidence_score", 85)

      if (!error && count !== null) {
        setVerifiedCount(count)
      }
    } catch (error) {
      console.error("[v0] Error loading verified count:", error)
    }
  }

  return (
    <div className="space-y-6 animate-fade-in-up">
      <div>
        <h2 className="text-3xl font-bold tracking-tight">Verified Provider Directory</h2>
        <p className="text-muted-foreground mt-2">Search and export verified healthcare provider information</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Verified Providers</CardTitle>
          <CardDescription>
            {verifiedCount} healthcare provider{verifiedCount !== 1 ? "s" : ""} validated and ready for use
          </CardDescription>
        </CardHeader>
        <CardContent>
          <DirectoryTable />
        </CardContent>
      </Card>
    </div>
  )
}
