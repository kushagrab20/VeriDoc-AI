"use client"

import { useEffect, useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { createBrowserClient } from "@/lib/supabase/client"
import { FileText, Shield, UserCheck, Upload, Edit, XCircle } from "lucide-react"

interface AuditLog {
  id: string
  action_type: string
  record_id: string | null
  record_name: string | null
  performed_by: string
  details: any
  created_at: string
}

export default function AuditLogPage() {
  const [logs, setLogs] = useState<AuditLog[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    loadAuditLogs()

    // Real-time updates
    const supabase = createBrowserClient()
    const channel = supabase
      .channel("audit-changes")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "audit_logs" }, (payload) => {
        console.log("[v0] New audit log entry:", payload)
        loadAuditLogs()
      })
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [])

  const loadAuditLogs = async () => {
    const supabase = createBrowserClient()

    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      setLoading(false)
      return
    }

    const { data, error } = await supabase
      .from("audit_logs")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(100)

    if (error) {
      console.error("[v0] Error loading audit logs:", error)
      setLoading(false)
      return
    }

    console.log("[v0] Audit logs loaded:", data?.length)
    setLogs(data || [])
    setLoading(false)
  }

  const getActionIcon = (actionType: string) => {
    switch (actionType) {
      case "Upload":
        return <Upload className="h-4 w-4" />
      case "AI Validation":
        return <Shield className="h-4 w-4" />
      case "Human Review":
        return <FileText className="h-4 w-4" />
      case "Approval":
        return <UserCheck className="h-4 w-4" />
      case "Edit":
        return <Edit className="h-4 w-4" />
      case "Rejection":
        return <XCircle className="h-4 w-4" />
      default:
        return <FileText className="h-4 w-4" />
    }
  }

  const getActionBadge = (actionType: string) => {
    const variants: Record<string, { className: string }> = {
      Upload: { className: "bg-blue-600 text-white" },
      "AI Validation": { className: "bg-purple-600 text-white" },
      "Human Review": { className: "bg-yellow-600 text-white" },
      Approval: { className: "bg-green-600 text-white" },
      Edit: { className: "bg-orange-600 text-white" },
      Rejection: { className: "bg-red-600 text-white" },
    }

    return (
      <Badge className={variants[actionType]?.className || "bg-gray-600 text-white"}>
        {getActionIcon(actionType)}
        <span className="ml-1.5">{actionType}</span>
      </Badge>
    )
  }

  if (loading) {
    return (
      <div className="p-8">
        <div className="rounded-md border p-8 text-center">
          <p className="text-muted-foreground">Loading audit logs...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Audit Log</h1>
        <p className="text-muted-foreground mt-1">
          Complete history of all system actions for compliance and transparency
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>System Activity Log</CardTitle>
          <CardDescription>All actions are automatically logged and cannot be modified or deleted</CardDescription>
        </CardHeader>
        <CardContent>
          {logs.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No audit logs yet. Activity will be tracked as you use the system.
            </div>
          ) : (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Action</TableHead>
                    <TableHead>Record</TableHead>
                    <TableHead>Performed By</TableHead>
                    <TableHead>Timestamp</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {logs.map((log) => (
                    <TableRow key={log.id}>
                      <TableCell>{getActionBadge(log.action_type)}</TableCell>
                      <TableCell>
                        <div className="space-y-0.5">
                          <div className="font-medium">{log.record_name || "N/A"}</div>
                          {log.record_id && (
                            <div className="text-xs text-muted-foreground font-mono">
                              {log.record_id.slice(0, 8)}...
                            </div>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">{log.performed_by}</Badge>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {new Date(log.created_at).toLocaleString()}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
