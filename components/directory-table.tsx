"use client"

import { useState, useEffect } from "react"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Search, Download, CheckCircle2, Loader2 } from "lucide-react"
import { createBrowserClient } from "@/lib/supabase/client"

export function DirectoryTable() {
  const [search, setSearch] = useState("")
  const [specialtyFilter, setSpecialtyFilter] = useState("all")
  const [confidenceFilter, setConfidenceFilter] = useState("all")
  const [providers, setProviders] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [specialties, setSpecialties] = useState<string[]>([])

  useEffect(() => {
    loadVerifiedProviders()
  }, [])

  const loadVerifiedProviders = async () => {
    try {
      const supabase = createBrowserClient()

      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) {
        setLoading(false)
        return
      }

      console.log("[v0] Loading verified providers for user:", user.id)

      const { data, error } = await supabase
        .from("provider_data")
        .select("*")
        .eq("user_id", user.id)
        .eq("status", "Verified")
        .gte("confidence_score", 85)
        .order("uploaded_at", { ascending: false })

      if (error) {
        console.error("[v0] Error loading verified providers:", error)
        setLoading(false)
        return
      }

      console.log("[v0] Verified providers loaded:", data?.length)
      setProviders(data || [])

      // Extract unique specialties for filter
      const uniqueSpecialties = Array.from(new Set(data?.map((p) => p.specialty).filter(Boolean)))
      setSpecialties(uniqueSpecialties as string[])

      setLoading(false)
    } catch (error) {
      console.error("[v0] Error in loadVerifiedProviders:", error)
      setLoading(false)
    }
  }

  useEffect(() => {
    const supabase = createBrowserClient()

    const channel = supabase
      .channel("verified-providers-changes")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "provider_data",
        },
        () => {
          console.log("[v0] Provider data changed, reloading verified providers")
          loadVerifiedProviders()
        },
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [])

  const filteredProviders = providers.filter((provider) => {
    const matchesSearch =
      provider.provider_name?.toLowerCase().includes(search.toLowerCase()) ||
      provider.license_number?.toLowerCase().includes(search.toLowerCase())

    const matchesSpecialty = specialtyFilter === "all" || provider.specialty === specialtyFilter

    const matchesConfidence =
      confidenceFilter === "all" ||
      (confidenceFilter === "90-100" && provider.confidence_score >= 90) ||
      (confidenceFilter === "80-89" && provider.confidence_score >= 80 && provider.confidence_score < 90)

    return matchesSearch && matchesSpecialty && matchesConfidence
  })

  const handleExport = () => {
    if (filteredProviders.length === 0) {
      alert("No data to export")
      return
    }

    const headers = [
      "Provider Name",
      "License Number",
      "Specialty",
      "Hospital",
      "Phone",
      "Email",
      "Status",
      "Confidence",
    ]
    const rows = filteredProviders.map((p) => [
      p.provider_name,
      p.license_number,
      p.specialty,
      p.hospital_name,
      p.phone,
      p.email,
      p.status,
      `${p.confidence_score}%`,
    ])

    const csv = [headers, ...rows].map((row) => row.join(",")).join("\n")
    const blob = new Blob([csv], { type: "text/csv" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `verified-providers-${new Date().toISOString().split("T")[0]}.csv`
    a.click()
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-8 animate-fade-in">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (providers.length === 0) {
    return (
      <div className="text-center py-8 animate-fade-in-up">
        <p className="text-muted-foreground">
          No verified providers yet. Upload and validate data to see verified providers here.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-4 animate-fade-in-up">
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by name or license ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10"
          />
        </div>
        <Select value={specialtyFilter} onValueChange={setSpecialtyFilter}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Specialty" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Specialties</SelectItem>
            {specialties.map((specialty) => (
              <SelectItem key={specialty} value={specialty}>
                {specialty}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={confidenceFilter} onValueChange={setConfidenceFilter}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Confidence" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Scores</SelectItem>
            <SelectItem value="90-100">90-100%</SelectItem>
            <SelectItem value="80-89">80-89%</SelectItem>
          </SelectContent>
        </Select>
        <Button variant="outline" onClick={handleExport}>
          <Download className="h-4 w-4 mr-2" />
          Export
        </Button>
      </div>

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Provider Name</TableHead>
              <TableHead>License ID</TableHead>
              <TableHead>Specialty</TableHead>
              <TableHead>Hospital</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Confidence</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredProviders.map((provider) => (
              <TableRow key={provider.id} className="transition-colors duration-150 hover:bg-muted/50">
                <TableCell className="font-medium">{provider.provider_name}</TableCell>
                <TableCell className="font-mono text-sm">{provider.license_number || "N/A"}</TableCell>
                <TableCell>{provider.specialty || "N/A"}</TableCell>
                <TableCell className="text-sm">{provider.hospital_name || "N/A"}</TableCell>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-green-600" />
                    <span className="text-sm">Verified</span>
                  </div>
                </TableCell>
                <TableCell>
                  <Badge className="bg-green-600 text-white">{provider.confidence_score}%</Badge>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {filteredProviders.length === 0 && (
        <p className="text-center text-sm text-muted-foreground py-4 animate-fade-in">
          No providers match your search criteria
        </p>
      )}
    </div>
  )
}
