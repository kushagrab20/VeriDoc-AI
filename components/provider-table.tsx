"use client"

import { useEffect, useState } from "react"
import { Badge } from "@/components/ui/badge"
import { CheckCircle2, AlertTriangle, AlertCircle, Info } from "lucide-react"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { createBrowserClient } from "@/lib/supabase/client"

interface Provider {
  id: string
  provider_name: string
  license_number: string | null
  license_expiry: string | null
  specialty: string | null
  hospital_name: string | null
  phone: string | null
  email: string | null
  confidence_score: number
  status: string
  needs_review: boolean
  validation_issues: string[] | null // Add validation issues field
}

function getConfidenceBadge(score: number) {
  if (score >= 90) {
    return <Badge className="bg-green-600 text-white hover:bg-green-700 transition-colors duration-200">{score}%</Badge>
  } else if (score >= 60) {
    return (
      <Badge className="bg-yellow-600 text-white hover:bg-yellow-700 transition-colors duration-200">{score}%</Badge>
    )
  } else {
    return <Badge className="bg-red-600 text-white hover:bg-red-700 transition-colors duration-200">{score}%</Badge>
  }
}

function getStatusIcon(status: string) {
  if (status === "Verified") {
    return <CheckCircle2 className="h-4 w-4 text-green-600" />
  } else if (status === "Pending") {
    return <AlertTriangle className="h-4 w-4 text-yellow-600" />
  } else {
    return <AlertCircle className="h-4 w-4 text-red-600" />
  }
}

function getStatusLabel(status: string) {
  if (status === "Verified") return "Verified"
  if (status === "Pending") return "Review Needed"
  if (status === "Flagged") return "Flagged"
  return status
}

export function ProviderTable() {
  const [providers, setProviders] = useState<Provider[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    loadProviders()
  }, [])

  const loadProviders = async () => {
    const supabase = createBrowserClient()

    // Get current user
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      console.log("[v0] No user found")
      setLoading(false)
      return
    }

    console.log("[v0] Loading providers for user:", user.id)

    // Fetch provider data from Supabase
    const { data, error } = await supabase
      .from("provider_data")
      .select("*")
      .eq("user_id", user.id)
      .order("uploaded_at", { ascending: false })

    if (error) {
      console.error("[v0] Error loading providers:", error)
      setLoading(false)
      return
    }

    console.log("[v0] Loaded providers:", data?.length)
    setProviders(data || [])
    setLoading(false)
  }

  if (loading) {
    return (
      <div className="rounded-md border p-8 text-center animate-fade-in">
        <div className="space-y-3">
          <div className="h-4 bg-muted rounded animate-pulse w-3/4 mx-auto"></div>
          <div className="h-4 bg-muted rounded animate-pulse w-1/2 mx-auto"></div>
        </div>
      </div>
    )
  }

  if (providers.length === 0) {
    return (
      <div className="rounded-md border p-8 text-center animate-fade-in-up">
        <p className="text-muted-foreground">No provider data uploaded yet. Upload a file to get started.</p>
      </div>
    )
  }

  return (
    <div className="rounded-md border animate-fade-in-up">
      <TooltipProvider>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Provider Name</TableHead>
              <TableHead>License Number</TableHead>
              <TableHead>License Expiry</TableHead>
              <TableHead>Specialty</TableHead>
              <TableHead>Hospital Name</TableHead>
              <TableHead>Phone</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Confidence Score</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {providers.map((provider) => (
              <TableRow key={provider.id} className="transition-colors duration-150 hover:bg-muted/50">
                <TableCell className="font-medium">{provider.provider_name}</TableCell>
                <TableCell className="font-mono text-sm">{provider.license_number || "N/A"}</TableCell>
                <TableCell className="text-sm">
                  {provider.license_expiry ? new Date(provider.license_expiry).toLocaleDateString() : "N/A"}
                </TableCell>
                <TableCell className="text-sm">{provider.specialty || "N/A"}</TableCell>
                <TableCell className="text-sm">{provider.hospital_name || "N/A"}</TableCell>
                <TableCell className="text-sm">{provider.phone || "N/A"}</TableCell>
                <TableCell>
                  <div className="flex items-center gap-2">
                    {getStatusIcon(provider.status)}
                    <span className="text-sm">{getStatusLabel(provider.status)}</span>
                  </div>
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-2">
                    {getConfidenceBadge(provider.confidence_score)}
                    {provider.validation_issues && provider.validation_issues.length > 0 && (
                      <Tooltip>
                        <TooltipTrigger>
                          <Info className="h-4 w-4 text-muted-foreground hover:text-foreground cursor-help transition-colors duration-200" />
                        </TooltipTrigger>
                        <TooltipContent className="max-w-xs">
                          <div className="space-y-1">
                            <p className="font-semibold text-xs">Validation Issues:</p>
                            <ul className="text-xs space-y-1">
                              {provider.validation_issues.map((issue, idx) => (
                                <li key={idx} className="flex items-start gap-1">
                                  <span className="text-red-500 mt-0.5">•</span>
                                  <span>{issue}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        </TooltipContent>
                      </Tooltip>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TooltipProvider>
    </div>
  )
}
