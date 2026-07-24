"use client"

import type React from "react"
import { logAudit } from "@/lib/audit-logger"

import { useState, useRef, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { Upload, FileText, CheckCircle2, X } from "lucide-react"
import { useRouter } from "next/navigation"
import Papa from "papaparse"
import * as XLSX from "xlsx"
import { createBrowserClient } from "@/lib/supabase/client"
import { Badge } from "@/components/ui/badge"

function calculateConfidenceScore(row: any) {
  const getField = (field: string) => {
    const value =
      row[field] ||
      row[field.toLowerCase()] ||
      row[field.replace(/_/g, " ")] ||
      row[
        field
          .replace(/_/g, " ")
          .split(" ")
          .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
          .join(" ")
      ] ||
      null

    if (value === null || value === undefined) return null
    const trimmed = String(value).trim()
    return trimmed === "" ? null : trimmed
  }

  const providerName = getField("provider_name")
  const specialty = getField("specialty")
  const licenseNumber = getField("license_number")
  const licenseExpiry = getField("license_expiry")
  const phone = getField("phone")
  const email = getField("email")
  const hospitalName = getField("hospital_name")

  // STEP 1: Initialize confidence score to 100
  let confidenceScore = 100
  const deductions: string[] = []
  const validationIssues: string[] = []

  // STEP 2: Mandatory field validation
  if (!providerName) {
    confidenceScore -= 20
    deductions.push("Missing provider_name (-20)")
    validationIssues.push("Provider name is missing")
  }
  if (!specialty) {
    confidenceScore -= 10
    deductions.push("Missing specialty (-10)")
    validationIssues.push("Medical specialty is not specified")
  }
  if (!licenseNumber) {
    confidenceScore -= 20
    deductions.push("Missing license_number (-20)")
    validationIssues.push("Medical license number is missing")
  }
  if (!hospitalName) {
    confidenceScore -= 10
    deductions.push("Missing hospital_name (-10)")
    validationIssues.push("Hospital or clinic name is missing")
  }

  // STEP 3: License validity check
  if (!licenseExpiry) {
    confidenceScore -= 30
    deductions.push("Missing license_expiry (-30)")
    validationIssues.push("License expiry date is not provided")
  } else {
    const expiryDate = new Date(licenseExpiry)
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    expiryDate.setHours(0, 0, 0, 0)

    console.log(
      `[v0] Checking expiry: ${licenseExpiry} -> Date: ${expiryDate.toISOString()} vs Today: ${today.toISOString()}`,
    )

    if (isNaN(expiryDate.getTime())) {
      confidenceScore -= 30
      deductions.push(`Invalid date format: ${licenseExpiry} (-30)`)
      validationIssues.push(`License expiry date format is invalid: ${licenseExpiry}`)
    } else if (expiryDate < today) {
      confidenceScore -= 40
      deductions.push(`License EXPIRED on ${licenseExpiry} (-40)`)
      validationIssues.push(`Medical license expired on ${new Date(licenseExpiry).toLocaleDateString()}`)
      console.log(`[v0] ⚠️ EXPIRED LICENSE DETECTED: ${licenseExpiry}`)
    }
  }

  // STEP 4: Contact information validation
  if (!phone) {
    confidenceScore -= 20
    deductions.push("Missing phone (-20)")
    validationIssues.push("Contact phone number is missing")
  } else {
    const phoneDigits = phone.replace(/\D/g, "")
    if (phoneDigits.length < 10) {
      confidenceScore -= 15
      deductions.push(`Phone has only ${phoneDigits.length} digits (-15)`)
      validationIssues.push(`Phone number appears incomplete (only ${phoneDigits.length} digits)`)
    }
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  if (!email) {
    confidenceScore -= 10
    deductions.push("Missing email (-10)")
    validationIssues.push("Email address is missing")
  } else if (!emailRegex.test(email)) {
    confidenceScore -= 10
    deductions.push("Invalid email format (-10)")
    validationIssues.push(`Email format appears invalid: ${email}`)
  }

  // STEP 5: AI-assisted consistency rules
  if (!phone && !email) {
    confidenceScore -= 15
    deductions.push("Both phone and email missing (-15)")
    validationIssues.push("No contact information available (both phone and email missing)")
  }

  if (!providerName && !licenseNumber) {
    confidenceScore -= 20
    deductions.push("Both provider_name and license_number missing (-20)")
    validationIssues.push("Cannot identify provider (both name and license number missing)")
  }

  if (hospitalName && email && emailRegex.test(email)) {
    const hospitalWords = hospitalName
      .toLowerCase()
      .replace(/[^a-z0-9]/g, " ")
      .split(" ")
      .filter((w) => w.length > 3)
    const emailDomain = email.toLowerCase().split("@")[1] || ""
    const hasMatch = hospitalWords.some((word) => emailDomain.includes(word))
    if (!hasMatch) {
      confidenceScore -= 10
      deductions.push("Email domain mismatch (-10)")
      validationIssues.push("Email domain does not match hospital name")
    }
  }

  // STEP 6: Normalize score
  confidenceScore = Math.max(0, Math.min(100, confidenceScore))

  // STEP 7: Status and review routing
  const needsReview = confidenceScore < 85
  const status = confidenceScore >= 85 ? "Verified" : "Pending"

  return {
    providerName: providerName || "Unknown Provider",
    licenseNumber,
    licenseExpiry,
    specialty,
    hospitalName,
    phone,
    email,
    confidenceScore,
    status,
    needsReview,
    deductions,
    validationIssues,
  }
}

export default function DataUploadPage() {
  const router = useRouter()
  const [uploading, setUploading] = useState(false)
  const [progress, setProgress] = useState(0)
  const [uploadedFiles, setUploadedFiles] = useState<File[]>([])
  const [analyzing, setAnalyzing] = useState(false)
  const [parsedData, setParsedData] = useState<any[]>([])
  const [totalRecords, setTotalRecords] = useState(0)
  const [clearing, setClearing] = useState(false)
  const [recalculating, setRecalculating] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    loadTotalRecords()
  }, [])

  const loadTotalRecords = async () => {
    const supabase = createBrowserClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) return

    const { count } = await supabase
      .from("provider_data")
      .select("*", { count: "exact", head: true })
      .eq("user_id", user.id)

    setTotalRecords(count || 0)
  }

  const handleRecalculateAll = async () => {
    setRecalculating(true)
    const supabase = createBrowserClient()

    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      alert("You must be logged in to recalculate data.")
      setRecalculating(false)
      return
    }

    const { data: existingRecords, error: fetchError } = await supabase
      .from("provider_data")
      .select("*")
      .eq("user_id", user.id)

    if (fetchError || !existingRecords) {
      console.error("[v0] Error fetching records:", fetchError)
      alert("Error fetching records. Please try again.")
      setRecalculating(false)
      return
    }

    console.log(`[v0] Recalculating ${existingRecords.length} records...`)

    const updatedRecords = existingRecords.map((record: any) => {
      const result = calculateConfidenceScore({
        provider_name: record.provider_name,
        specialty: record.specialty,
        license_number: record.license_number,
        license_expiry: record.license_expiry,
        phone: record.phone,
        email: record.email,
        hospital_name: record.hospital_name,
      })

      console.log(`[v0] Recalculated - Provider: ${result.providerName}, Score: ${result.confidenceScore}%`)
      if (result.validationIssues.length > 0) {
        console.log(`[v0] Issues:`, result.validationIssues)
      }

      return {
        id: record.id,
        confidence_score: result.confidenceScore,
        status: result.status,
        needs_review: result.needsReview,
        validation_issues: result.validationIssues,
      }
    })

    for (const record of updatedRecords) {
      const { error: updateError } = await supabase
        .from("provider_data")
        .update({
          confidence_score: record.confidence_score,
          status: record.status,
          needs_review: record.needs_review,
          validation_issues: record.validation_issues,
        })
        .eq("id", record.id)

      if (updateError) {
        console.error("[v0] Error updating record:", record.id, updateError)
      }
    }

    console.log("[v0] ✅ Recalculation complete!")
    alert(`Successfully recalculated ${existingRecords.length} records!`)
    setRecalculating(false)
  }

  const handleClearAllData = async () => {
    if (
      !confirm(
        "⚠️ Are you sure you want to delete ALL provider records from the database? This action cannot be undone.",
      )
    ) {
      return
    }

    setClearing(true)
    const supabase = createBrowserClient()

    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      alert("You must be logged in to clear data.")
      setClearing(false)
      return
    }

    const { error } = await supabase.from("provider_data").delete().eq("user_id", user.id)

    if (error) {
      console.error("[v0] Error clearing data:", error)
      alert("Error clearing data. Please try again.")
      setClearing(false)
      return
    }

    console.log("[v0] All data cleared successfully")
    setTotalRecords(0)
    setClearing(false)

    window.location.reload()
  }

  const handleDeleteInvalidRecords = async () => {
    if (
      !confirm(
        "Delete all records with 0% confidence (Unknown Provider, Provider 6, etc.)? This will help clean up old test data.",
      )
    ) {
      return
    }

    setClearing(true)
    const supabase = createBrowserClient()

    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      alert("You must be logged in to delete records.")
      setClearing(false)
      return
    }

    const { error } = await supabase
      .from("provider_data")
      .delete()
      .eq("user_id", user.id)
      .or("confidence_score.eq.0,provider_name.eq.Unknown Provider,provider_name.ilike.Provider%")

    if (error) {
      console.error("[v0] Error deleting invalid records:", error)
      alert("Error deleting invalid records. Please try again.")
      setClearing(false)
      return
    }

    console.log("[v0] Invalid records deleted successfully")
    setClearing(false)

    window.location.reload()
  }

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files || files.length === 0) return

    const validFiles = Array.from(files).filter((file) => {
      const validTypes = [".csv", ".xlsx", ".xls", ".pdf"]
      const extension = "." + file.name.split(".").pop()?.toLowerCase()
      const isValidType = validTypes.includes(extension)
      const isValidSize = file.size <= 50 * 1024 * 1024

      if (!isValidType) {
        alert(`File ${file.name} has invalid format. Only CSV, XLSX, PDF are supported.`)
        return false
      }
      if (!isValidSize) {
        alert(`File ${file.name} is too large. Maximum size is 50MB.`)
        return false
      }
      return true
    })

    if (validFiles.length > 0) {
      uploadFiles(validFiles)
    }
  }

  const uploadFiles = (files: File[]) => {
    setUploading(true)
    setProgress(0)

    const interval = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          clearInterval(interval)
          setUploading(false)
          setUploadedFiles(files)
          return 100
        }
        return prev + 10
      })
    }, 200)
  }

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    const files = e.dataTransfer.files
    if (files && files.length > 0) {
      const fileArray = Array.from(files)
      const validFiles = fileArray.filter((file) => {
        const validTypes = [".csv", ".xlsx", ".xls", ".pdf"]
        const extension = "." + file.name.split(".").pop()?.toLowerCase()
        return validTypes.includes(extension) && file.size <= 50 * 1024 * 1024
      })
      if (validFiles.length > 0) {
        uploadFiles(validFiles)
      }
    }
  }

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
  }

  const removeFile = (index: number) => {
    setUploadedFiles((files) => files.filter((_, i) => i !== index))
  }

  const parseFile = async (file: File): Promise<any[]> => {
    const extension = file.name.split(".").pop()?.toLowerCase()

    if (extension === "csv") {
      return new Promise((resolve, reject) => {
        Papa.parse(file, {
          header: true,
          skipEmptyLines: true,
          complete: (results) => {
            console.log("[v0] Parsed CSV data:", results.data)
            resolve(results.data)
          },
          error: (error) => {
            console.error("[v0] CSV parsing error:", error)
            reject(error)
          },
        })
      })
    } else if (extension === "xlsx" || extension === "xls") {
      return new Promise((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = (e) => {
          try {
            const data = e.target?.result
            const workbook = XLSX.read(data, { type: "binary" })
            const sheetName = workbook.SheetNames[0]
            const worksheet = workbook.Sheets[sheetName]
            const jsonData = XLSX.utils.sheet_to_json(worksheet)
            console.log("[v0] Parsed Excel data:", jsonData)
            resolve(jsonData)
          } catch (error) {
            console.error("[v0] Excel parsing error:", error)
            reject(error)
          }
        }
        reader.onerror = reject
        reader.readAsBinaryString(file)
      })
    }

    return []
  }

  const handleAnalyze = async () => {
    if (uploadedFiles.length === 0) return

    setAnalyzing(true)

    try {
      const allData: any[] = []
      for (const file of uploadedFiles) {
        const data = await parseFile(file)
        allData.push(...data)
      }

      const validData = allData.filter((row) => {
        const hasAnyData = Object.values(row).some((val) => val && String(val).trim() !== "")
        return hasAnyData
      })

      console.log("[v0] Total parsed records:", validData.length)

      if (validData.length > 0) {
        const requiredColumns = [
          "provider_name",
          "specialty",
          "license_number",
          "license_expiry",
          "phone",
          "email",
          "hospital_name",
        ]
        const firstRow = validData[0]
        const csvColumns = Object.keys(firstRow).map((col) => col.toLowerCase().trim())

        const hasAllRequired = requiredColumns.every((col) =>
          csvColumns.some((csvCol) => csvCol === col || csvCol === col.replace("_", " ")),
        )

        if (!hasAllRequired) {
          alert(
            `CSV must contain exactly these columns:\n${requiredColumns.join(", ")}\n\nFound columns:\n${csvColumns.join(", ")}`,
          )
          setAnalyzing(false)
          return
        }
      }

      setParsedData(validData)

      const supabase = createBrowserClient()

      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (!user) {
        alert("You must be logged in to upload data.")
        setAnalyzing(false)
        return
      }

      const providerRecords = validData.map((row) => {
        const result = calculateConfidenceScore(row)

        console.log(
          `[v0] Provider: ${result.providerName}, Confidence: ${result.confidenceScore}%, Status: ${result.status}`,
        )
        if (result.deductions.length > 0) {
          console.log(`[v0] Deductions:`, result.deductions)
        }
        if (result.validationIssues.length > 0) {
          console.log(`[v0] Validation Issues:`, result.validationIssues)
        }

        return {
          user_id: user.id,
          provider_name: result.providerName,
          license_number: result.licenseNumber,
          license_expiry: result.licenseExpiry,
          specialty: result.specialty,
          hospital_name: result.hospitalName,
          phone: result.phone,
          email: result.email,
          confidence_score: result.confidenceScore,
          status: result.status,
          needs_review: result.needsReview,
          validation_issues: result.validationIssues,
        }
      })

      console.log("[v0] Transformed provider records:", providerRecords.length)

      const { data: insertedRecords, error: insertError } = await supabase
        .from("provider_data")
        .insert(
          providerRecords.map((item) => ({
            ...item,
            user_id: user.id,
          })),
        )
        .select()

      if (insertError) {
        console.error("[v0] Error saving to database:", insertError)
        alert("Error saving data to database. Please try again.")
        setAnalyzing(false)
        return
      }

      console.log("[v0] Successfully saved records:", providerRecords.length)

      await logAudit({
        actionType: "Upload",
        performedBy: "User",
        details: {
          file_name: uploadedFiles[0]?.name,
          records_count: providerRecords.length,
        },
      })

      // Log AI validation for each record
      for (const record of providerRecords) {
        await logAudit({
          actionType: "AI Validation",
          recordId: insertedRecords?.find((r) => r.provider_name === record.provider_name)?.id,
          recordName: record.provider_name,
          performedBy: "AI System",
          details: {
            confidence_score: record.confidence_score,
            status: record.status,
            needs_review: record.needs_review,
          },
        })

        // If needs review, log that too
        if (record.needs_review) {
          await logAudit({
            actionType: "Human Review",
            recordId: insertedRecords?.find((r) => r.provider_name === record.provider_name)?.id,
            recordName: record.provider_name,
            performedBy: "AI System",
            details: {
              reason: "Confidence score below 85%",
              confidence_score: record.confidence_score,
            },
          })
        }
      }

      await loadTotalRecords()

      setTimeout(() => {
        router.push("/dashboard/validation")
      }, 1000)
    } catch (error) {
      console.error("[v0] Error analyzing files:", error)
      alert("Error analyzing files. Please check file format and try again.")
      setAnalyzing(false)
    }
  }

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return "0 Bytes"
    const k = 1024
    const sizes = ["Bytes", "KB", "MB", "GB"]
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + " " + sizes[i]
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Data Upload</h2>
          <p className="text-muted-foreground mt-2">Upload provider data files for AI validation</p>
        </div>
        {totalRecords > 0 && (
          <div className="flex gap-3">
            <Badge variant="outline" className="px-3 py-1">
              {totalRecords} records in database
            </Badge>
            <Button
              onClick={handleDeleteInvalidRecords}
              variant="outline"
              size="sm"
              disabled={clearing}
              className="text-yellow-600 border-yellow-600 hover:bg-yellow-50 bg-transparent"
            >
              {clearing ? "Deleting..." : "Delete Invalid"}
            </Button>
            <Button
              onClick={handleRecalculateAll}
              variant="outline"
              size="sm"
              disabled={recalculating}
              className="text-blue-600 border-blue-600 hover:bg-blue-50 bg-transparent"
            >
              {recalculating ? "Recalculating..." : "Recalculate All"}
            </Button>
            <Button onClick={handleClearAllData} variant="destructive" size="sm" disabled={clearing}>
              {clearing ? "Clearing..." : "Clear All Data"}
            </Button>
          </div>
        )}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Upload Provider Data</CardTitle>
          <CardDescription>Drag and drop your CSV, Excel, or PDF files containing provider information</CardDescription>
        </CardHeader>
        <CardContent>
          <div
            className="border-2 border-dashed border-border rounded-lg p-12 text-center hover:border-primary transition-colors cursor-pointer"
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
            <p className="text-lg font-medium mb-2">Drop files here or click to browse</p>
            <p className="text-sm text-muted-foreground">Supported formats: CSV, XLSX, PDF (Max 50MB)</p>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".csv,.xlsx,.xls,.pdf"
              onChange={handleFileSelect}
              className="hidden"
            />
            <Button className="mt-4" disabled={uploading}>
              Select Files
            </Button>
          </div>
        </CardContent>
      </Card>

      {uploading && (
        <Card>
          <CardHeader>
            <CardTitle>Uploading...</CardTitle>
          </CardHeader>
          <CardContent>
            <Progress value={progress} className="mb-2" />
            <p className="text-sm text-muted-foreground">{progress}% complete</p>
          </CardContent>
        </Card>
      )}

      {uploadedFiles.length > 0 && !uploading && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-green-600" />
              Upload Complete
            </CardTitle>
            <CardDescription>
              {uploadedFiles.length} file{uploadedFiles.length > 1 ? "s" : ""} ready for validation
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {uploadedFiles.map((file, index) => (
              <div key={index} className="flex items-center justify-between p-4 border border-border rounded-lg">
                <div className="flex items-center gap-3">
                  <FileText className="h-8 w-8 text-muted-foreground" />
                  <div>
                    <p className="font-medium">{file.name}</p>
                    <p className="text-sm text-muted-foreground">{formatFileSize(file.size)}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-5 w-5 text-green-600" />
                  <Button variant="ghost" size="icon" onClick={() => removeFile(index)}>
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))}
            <Button className="w-full" onClick={handleAnalyze} disabled={analyzing}>
              {analyzing ? "Starting Analysis..." : "Start AI Validation"}
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
