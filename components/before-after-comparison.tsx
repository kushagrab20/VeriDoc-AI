"use client"

import { useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { ArrowRight, CheckCircle2, TrendingUp, Clock, Target, DollarSign, Users, ChevronDown } from "lucide-react"

export function BeforeAfterComparison() {
  const [expandedIndex, setExpandedIndex] = useState<number | null>(null)

  const comparisons = [
    {
      metric: "Validation Time",
      icon: Clock,
      before: "Multiple days",
      after: "Minutes",
      description: "Manual processing vs AI-assisted validation",
      details: {
        beforeDetails: [
          "Manual verification of each license number",
          "Phone calls to verify contact information",
          "Email exchanges for credential confirmation",
          "Average 3-5 days per batch of providers",
        ],
        afterDetails: [
          "Instant AI analysis of all records",
          "Automated license expiry checking",
          "Real-time validation scoring",
          "Complete batch processing in minutes",
        ],
      },
    },
    {
      metric: "Data Accuracy",
      icon: Target,
      before: "Moderate accuracy",
      after: "High accuracy",
      description: "Manual errors eliminated with AI + human review",
      details: {
        beforeDetails: [
          "Human transcription errors",
          "Missed expired licenses",
          "Inconsistent validation criteria",
          "Average 85% accuracy rate",
        ],
        afterDetails: [
          "AI eliminates transcription errors",
          "100% license expiry detection",
          "Consistent validation rules",
          "95%+ accuracy with confidence scoring",
        ],
      },
    },
    {
      metric: "Manual Effort",
      icon: Users,
      before: "High manual workload",
      after: "Low intervention",
      description: "Only low-confidence records need manual review",
      details: {
        beforeDetails: [
          "Every record requires manual review",
          "Staff dedicated to data validation",
          "Repetitive, time-consuming tasks",
          "Limited scalability",
        ],
        afterDetails: [
          "AI handles high-confidence records",
          "Staff focuses on exceptions only",
          "Automated repetitive validations",
          "Infinitely scalable process",
        ],
      },
    },
    {
      metric: "Operational Cost",
      icon: DollarSign,
      before: "High cost",
      after: "Reduced cost",
      description: "Automation reduces repetitive manual validation",
      details: {
        beforeDetails: [
          "Multiple FTEs for data validation",
          "High labor costs per record",
          "Overtime during peak periods",
          "Cost per record: $15-25",
        ],
        afterDetails: [
          "Minimal human intervention required",
          "Reduced labor costs",
          "Consistent processing capacity",
          "Cost per record: $2-5",
        ],
      },
    },
  ]

  const toggleExpand = (index: number) => {
    setExpandedIndex(expandedIndex === index ? null : index)
  }

  return (
    <Card className="w-full">
      <CardHeader className="text-center">
        <CardTitle className="text-2xl">Operational Impact Summary</CardTitle>
        <CardDescription>Value Delivered by VeriDoc AI</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {comparisons.map((item, index) => {
            const Icon = item.icon
            const isExpanded = expandedIndex === index
            return (
              <div
                key={index}
                className="border border-border rounded-lg p-6 hover:shadow-md transition-all cursor-pointer hover:border-primary/50"
                onClick={() => toggleExpand(index)}
              >
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                      <Icon className="h-5 w-5 text-primary" />
                    </div>
                    <h3 className="font-semibold text-lg">{item.metric}</h3>
                  </div>
                  <ChevronDown
                    className={`h-5 w-5 text-muted-foreground transition-transform ${isExpanded ? "rotate-180" : ""}`}
                  />
                </div>

                <div className="space-y-4">
                  {/* Before Section */}
                  <div className="flex items-center gap-3">
                    <div className="flex-1">
                      <p className="text-sm text-muted-foreground mb-1">Before VeriDoc AI</p>
                      <p className="font-medium text-muted-foreground">{item.before}</p>
                    </div>
                  </div>

                  {/* Arrow */}
                  <div className="flex items-center justify-center">
                    <ArrowRight className="h-5 w-5 text-primary" />
                  </div>

                  {/* After Section */}
                  <div className="flex items-center gap-3">
                    <div className="flex-1">
                      <p className="text-sm text-muted-foreground mb-1">After VeriDoc AI</p>
                      <div className="flex items-center gap-2">
                        <p className="font-semibold text-green-600">{item.after}</p>
                        <TrendingUp className="h-4 w-4 text-green-600" />
                      </div>
                    </div>
                  </div>
                </div>

                <p className="text-sm text-muted-foreground mt-4 pt-4 border-t border-border">{item.description}</p>

                {isExpanded && (
                  <div className="mt-4 pt-4 border-t border-border space-y-4 animate-in fade-in duration-200">
                    <div>
                      <h4 className="font-semibold text-sm mb-2 text-muted-foreground">Before (Manual Process):</h4>
                      <ul className="space-y-1.5">
                        {item.details.beforeDetails.map((detail, idx) => (
                          <li key={idx} className="text-sm text-muted-foreground flex items-start gap-2">
                            <span className="text-red-500 mt-1">•</span>
                            <span>{detail}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <h4 className="font-semibold text-sm mb-2 text-green-600">After (AI-Powered):</h4>
                      <ul className="space-y-1.5">
                        {item.details.afterDetails.map((detail, idx) => (
                          <li key={idx} className="text-sm text-muted-foreground flex items-start gap-2">
                            <CheckCircle2 className="h-4 w-4 text-green-600 mt-0.5 flex-shrink-0" />
                            <span>{detail}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>

        {/* Summary Section */}
        <div className="mt-6 p-6 bg-primary/5 rounded-lg border border-primary/20">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="h-6 w-6 text-primary mt-0.5 flex-shrink-0" />
            <div>
              <h4 className="font-semibold mb-2">Transform Your Provider Data Validation</h4>
              <p className="text-sm text-muted-foreground">
                VeriDoc AI automates healthcare provider data validation, dramatically reducing processing time from
                days to minutes while improving accuracy and reducing operational costs. Focus human expertise only on
                low-confidence records that truly need review.
              </p>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
