"use client"

import { useEffect, useState } from "react"
import { ReviewList } from "@/components/review-list"
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { createBrowserClient } from "@/lib/supabase/client"

export default function ReviewPage() {
  const [reviewCount, setReviewCount] = useState(0)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    loadReviewCount()

    const supabase = createBrowserClient()

    const channel = supabase
      .channel("review-count-changes")
      .on("postgres_changes", { event: "*", schema: "public", table: "provider_data" }, () => {
        console.log("[v0] Review count changed, reloading...")
        loadReviewCount()
      })
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [])

  const loadReviewCount = async () => {
    const supabase = createBrowserClient()

    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      setLoading(false)
      return
    }

    const { count, error } = await supabase
      .from("provider_data")
      .select("*", { count: "exact", head: true })
      .eq("user_id", user.id)
      .or("confidence_score.lt.85,status.eq.Pending,status.eq.Flagged")

    if (error) {
      console.error("[v0] Error loading review count:", error)
      setLoading(false)
      return
    }

    console.log("[v0] Review count loaded:", count)
    setReviewCount(count || 0)
    setLoading(false)
  }

  return (
    <div className="space-y-6 animate-fade-in-up">
      <div>
        <h2 className="text-3xl font-bold tracking-tight">Human-in-the-Loop Review</h2>
        <p className="text-muted-foreground mt-2">Review and approve low-confidence provider records</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            Records Requiring Review
            {!loading && reviewCount > 0 && (
              <span className="inline-flex items-center justify-center rounded-full bg-yellow-100 dark:bg-yellow-900/30 px-2 py-0.5 text-xs font-medium text-yellow-800 dark:text-yellow-300 animate-subtle-pulse">
                {reviewCount}
              </span>
            )}
          </CardTitle>
          <CardDescription>
            {loading
              ? "Loading..."
              : `${reviewCount} provider record${reviewCount !== 1 ? "s" : ""} with confidence scores below 85% need manual review`}
          </CardDescription>
        </CardHeader>
      </Card>

      <ReviewList />
    </div>
  )
}
