"use client"

import { useEffect, useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { CheckCircle2, XCircle, Edit2, ChevronDown, ChevronUp } from "lucide-react"
import { createBrowserClient } from "@/lib/supabase/client"
import { logAudit } from "@/lib/audit-logger"

interface ReviewItem {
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
  validation_issues: string[] | null // Add validation issues field
}

export function ReviewList() {
  const [items, setItems] = useState<ReviewItem[]>([])
  const [loading, setLoading] = useState(true)
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editForm, setEditForm] = useState<any>(null)

  useEffect(() => {
    loadReviewItems()

    const supabase = createBrowserClient()

    const channel = supabase
      .channel("review-changes")
      .on("postgres_changes", { event: "*", schema: "public", table: "provider_data" }, (payload) => {
        console.log("[v0] Review data changed, reloading...", payload)
        loadReviewItems()
      })
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [])

  const loadReviewItems = async () => {
    const supabase = createBrowserClient()

    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      setLoading(false)
      return
    }

    console.log("[v0] Loading review items for user:", user.id)

    const { data, error } = await supabase
      .from("provider_data")
      .select("*")
      .eq("user_id", user.id)
      .eq("needs_review", true)
      .order("confidence_score", { ascending: true })

    if (error) {
      console.error("[v0] Error loading review items:", error)
      setLoading(false)
      return
    }

    console.log("[v0] Review items loaded:", data?.length, "items")
    setItems(data || [])
    setLoading(false)
  }

  const calculateConfidenceScore = (data: any) => {
    let confidenceScore = 100
    const validationIssues: string[] = []

    // STEP 2: Mandatory field validation
    if (!data.provider_name || String(data.provider_name).trim() === "") {
      confidenceScore -= 20
      validationIssues.push("Provider name is missing")
    }
    if (!data.specialty || String(data.specialty).trim() === "") {
      confidenceScore -= 10
      validationIssues.push("Medical specialty is not specified")
    }
    if (!data.license_number || String(data.license_number).trim() === "") {
      confidenceScore -= 20
      validationIssues.push("Medical license number is missing")
    }
    if (!data.hospital_name || String(data.hospital_name).trim() === "") {
      confidenceScore -= 10
      validationIssues.push("Hospital or clinic name is missing")
    }

    // STEP 3: License validity check
    if (!data.license_expiry || String(data.license_expiry).trim() === "") {
      confidenceScore -= 30
      validationIssues.push("License expiry date is not provided")
    } else {
      const expiryDate = new Date(data.license_expiry)
      const today = new Date()
      if (expiryDate < today) {
        confidenceScore -= 40
        validationIssues.push(`Medical license expired on ${expiryDate.toLocaleDateString()}`)
      }
    }

    // STEP 4: Contact information validation
    if (!data.phone || String(data.phone).trim() === "") {
      confidenceScore -= 20
      validationIssues.push("Contact phone number is missing")
    } else {
      const phoneDigits = String(data.phone).replace(/\D/g, "")
      if (phoneDigits.length < 10) {
        confidenceScore -= 15
        validationIssues.push(`Phone number appears incomplete (only ${phoneDigits.length} digits)`)
      }
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!data.email || String(data.email).trim() === "") {
      confidenceScore -= 10
      validationIssues.push("Email address is missing")
    } else if (!emailRegex.test(String(data.email))) {
      confidenceScore -= 10
      validationIssues.push(`Email format appears invalid: ${data.email}`)
    }

    // STEP 5: AI-assisted consistency rules
    if ((!data.phone || String(data.phone).trim() === "") && (!data.email || String(data.email).trim() === "")) {
      confidenceScore -= 15
      validationIssues.push("No contact information available (both phone and email missing)")
    }

    if (
      (!data.provider_name || String(data.provider_name).trim() === "") &&
      (!data.license_number || String(data.license_number).trim() === "")
    ) {
      confidenceScore -= 20
      validationIssues.push("Cannot identify provider (both name and license number missing)")
    }

    if (
      data.hospital_name &&
      String(data.hospital_name).trim() !== "" &&
      data.email &&
      String(data.email).trim() !== ""
    ) {
      const hospitalWords = String(data.hospital_name)
        .toLowerCase()
        .replace(/[^a-z0-9]/g, " ")
        .split(" ")
        .filter((w) => w.length > 3)
      const emailDomain = String(data.email).toLowerCase().split("@")[1] || ""
      const hasMatch = hospitalWords.some((word) => emailDomain.includes(word))
      if (!hasMatch) {
        confidenceScore -= 10
        validationIssues.push("Email domain does not match hospital name")
      }
    }

    // STEP 6: Normalize score
    return {
      score: Math.max(0, Math.min(100, confidenceScore)),
      issues: validationIssues,
    }
  }

  const handleApprove = async (id: string) => {
    const supabase = createBrowserClient()

    const item = items.find((i) => i.id === id)

    const { error } = await supabase
      .from("provider_data")
      .update({
        status: "Verified",
        needs_review: false,
      })
      .eq("id", id)

    if (error) {
      console.error("[v0] Error approving item:", error)
      return
    }

    if (item) {
      await logAudit({
        actionType: "Approval",
        recordId: id,
        recordName: item.provider_name,
        performedBy: "Human Reviewer",
        details: {
          confidence_score: item.confidence_score,
        },
      })
    }

    console.log("[v0] Approved provider:", id)
    setItems(items.filter((item) => item.id !== id))
  }

  const handleReject = async (id: string) => {
    const supabase = createBrowserClient()

    const item = items.find((i) => i.id === id)

    const { error } = await supabase.from("provider_data").delete().eq("id", id)

    if (error) {
      console.error("[v0] Error rejecting item:", error)
      return
    }

    if (item) {
      await logAudit({
        actionType: "Rejection",
        recordId: id,
        recordName: item.provider_name,
        performedBy: "Human Reviewer",
        details: {
          confidence_score: item.confidence_score,
          reason: "Rejected by human reviewer",
        },
      })
    }

    console.log("[v0] Rejected provider:", id)
    setItems(items.filter((item) => item.id !== id))
  }

  const handleEdit = (item: ReviewItem) => {
    setEditingId(item.id)
    setEditForm(item)
  }

  const handleSaveEdit = async () => {
    if (!editingId || !editForm) return

    const supabase = createBrowserClient()

    // Recalculate confidence score with updated data
    const result = calculateConfidenceScore(editForm)

    console.log("[v0] Recalculated confidence score:", result.score)
    console.log("[v0] Validation issues:", result.issues)

    const { error } = await supabase
      .from("provider_data")
      .update({
        provider_name: editForm.provider_name,
        license_number: editForm.license_number,
        license_expiry: editForm.license_expiry,
        specialty: editForm.specialty,
        hospital_name: editForm.hospital_name,
        phone: editForm.phone,
        email: editForm.email,
        confidence_score: result.score,
        validation_issues: result.issues,
        status: "Verified",
        needs_review: false,
      })
      .eq("id", editingId)

    if (error) {
      console.error("[v0] Error saving edit:", error)
      return
    }

    await logAudit({
      actionType: "Edit",
      recordId: editingId,
      recordName: editForm.provider_name,
      performedBy: "Human Reviewer",
      details: {
        old_confidence_score: items.find((i) => i.id === editingId)?.confidence_score,
        new_confidence_score: result.score,
        changes: "Provider information updated",
      },
    })

    await logAudit({
      actionType: "Approval",
      recordId: editingId,
      recordName: editForm.provider_name,
      performedBy: "Human Reviewer",
      details: {
        confidence_score: result.score,
        edited: true,
      },
    })

    console.log("[v0] Edited and approved provider:", editingId)
    setItems(items.filter((item) => item.id !== editingId))
    setEditingId(null)
    setEditForm(null)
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

  if (items.length === 0) {
    return (
      <div className="rounded-md border p-8 text-center animate-fade-in-up">
        <p className="text-muted-foreground">No items need review. All records are verified!</p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {items.map((item, index) => {
        const isExpanded = expandedId === item.id
        return (
          <Card
            key={item.id}
            className="animate-fade-in-up transition-shadow duration-200 hover:shadow-lg"
            style={{ animationDelay: `${index * 50}ms` }}
          >
            <CardHeader>
              <div className="flex items-start justify-between">
                <div className="space-y-1">
                  <CardTitle className="text-xl">{item.provider_name}</CardTitle>
                  <div className="flex items-center gap-2">
                    <Badge
                      className={`bg-yellow-600 text-white transition-all duration-200 ${
                        item.confidence_score < 50 ? "animate-subtle-pulse" : ""
                      }`}
                    >
                      Confidence: {item.confidence_score}%
                    </Badge>
                    <span className="text-sm text-muted-foreground font-mono">{item.license_number || "N/A"}</span>
                  </div>
                  {item.validation_issues && item.validation_issues.length > 0 && (
                    <div className="mt-2 p-3 bg-yellow-50 dark:bg-yellow-950/20 rounded-md border border-yellow-200 dark:border-yellow-900 animate-fade-in">
                      <p className="text-xs font-semibold text-yellow-900 dark:text-yellow-400 mb-1">Issues Found:</p>
                      <ul className="text-xs text-yellow-800 dark:text-yellow-300 space-y-0.5">
                        {item.validation_issues.map((issue, idx) => (
                          <li key={idx} className="flex items-start gap-1">
                            <span className="text-yellow-600 mt-0.5">•</span>
                            <span>{issue}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setExpandedId(isExpanded ? null : item.id)}
                  className="transition-transform duration-200"
                >
                  {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </Button>
              </div>
            </CardHeader>
            {isExpanded && (
              <CardContent className="space-y-4 animate-fade-in">
                <div className="grid gap-3 text-sm">
                  <div className="grid grid-cols-3 gap-2">
                    <span className="text-muted-foreground">Hospital:</span>
                    <span className="col-span-2">{item.hospital_name || "N/A"}</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <span className="text-muted-foreground">Specialty:</span>
                    <span className="col-span-2">{item.specialty || "N/A"}</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <span className="text-muted-foreground">License Expiry:</span>
                    <span className="col-span-2">
                      {item.license_expiry ? new Date(item.license_expiry).toLocaleDateString() : "N/A"}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <span className="text-muted-foreground">Phone:</span>
                    <span className="col-span-2">{item.phone || "N/A"}</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <span className="text-muted-foreground">Email:</span>
                    <span className="col-span-2">{item.email || "N/A"}</span>
                  </div>
                </div>
                <div className="flex gap-2 pt-2">
                  <Button
                    variant="default"
                    size="sm"
                    className="flex-1 bg-green-600 hover:bg-green-700"
                    onClick={() => handleApprove(item.id)}
                  >
                    <CheckCircle2 className="h-4 w-4 mr-2" />
                    Approve
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex-1 bg-transparent"
                    onClick={() => handleEdit(item)}
                  >
                    <Edit2 className="h-4 w-4 mr-2" />
                    Edit & Approve
                  </Button>
                  <Button variant="destructive" size="sm" className="flex-1" onClick={() => handleReject(item.id)}>
                    <XCircle className="h-4 w-4 mr-2" />
                    Reject
                  </Button>
                </div>
              </CardContent>
            )}
          </Card>
        )
      })}

      <Dialog open={editingId !== null} onOpenChange={() => setEditingId(null)}>
        <DialogContent className="max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit & Approve Provider</DialogTitle>
            <DialogDescription>
              Update provider information. Confidence score will be recalculated automatically.
            </DialogDescription>
          </DialogHeader>
          {editForm && (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Provider Name *</Label>
                <Input
                  value={editForm.provider_name}
                  onChange={(e) => setEditForm({ ...editForm, provider_name: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label>License Number *</Label>
                <Input
                  value={editForm.license_number || ""}
                  onChange={(e) => setEditForm({ ...editForm, license_number: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label>License Expiry (YYYY-MM-DD)</Label>
                <Input
                  type="date"
                  value={editForm.license_expiry || ""}
                  onChange={(e) => setEditForm({ ...editForm, license_expiry: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label>Specialty</Label>
                <Input
                  value={editForm.specialty || ""}
                  onChange={(e) => setEditForm({ ...editForm, specialty: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label>Hospital Name</Label>
                <Input
                  value={editForm.hospital_name || ""}
                  onChange={(e) => setEditForm({ ...editForm, hospital_name: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label>Phone</Label>
                <Input
                  value={editForm.phone || ""}
                  onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label>Email</Label>
                <Input
                  type="email"
                  value={editForm.email || ""}
                  onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingId(null)}>
              Cancel
            </Button>
            <Button onClick={handleSaveEdit} className="bg-green-600 hover:bg-green-700">
              <CheckCircle2 className="h-4 w-4 mr-2" />
              Save & Approve
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
