"use client"

import { BeforeAfterComparison } from "@/components/before-after-comparison"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

export default function ComparisonPage() {
  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div>
        <h2 className="text-3xl font-bold tracking-tight">Before vs After</h2>
        <p className="text-muted-foreground mt-2">
          See the operational impact of VeriDoc AI on your provider data validation process
        </p>
      </div>

      <BeforeAfterComparison />

      <Card>
        <CardHeader>
          <CardTitle>About This Comparison</CardTitle>
          <CardDescription>Understanding the transformation in your data validation workflow</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 text-sm text-muted-foreground">
          <div>
            <h4 className="font-semibold text-foreground mb-2">Manual Processing (Before)</h4>
            <p>
              Traditional provider data validation required extensive manual review, with staff members individually
              verifying each record's credentials, license status, and contact information. This process was
              time-consuming, error-prone, and required significant operational resources.
            </p>
          </div>
          <div>
            <h4 className="font-semibold text-foreground mb-2">AI-Driven Validation (After)</h4>
            <p>
              VeriDoc AI automates the initial validation process, instantly analyzing provider records, checking
              license expiry dates, validating contact information, and calculating confidence scores. Only records that
              need human attention are flagged for review, dramatically reducing processing time and improving accuracy.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
