import { createBrowserClient } from "@/lib/supabase/client"

export type AuditAction = "Upload" | "AI Validation" | "Human Review" | "Approval" | "Rejection" | "Edit"

interface LogAuditParams {
  actionType: AuditAction
  recordId?: string
  recordName?: string
  performedBy: string
  details?: Record<string, any>
}

export async function logAudit({ actionType, recordId, recordName, performedBy, details }: LogAuditParams) {
  const supabase = createBrowserClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    console.error("[v0] Cannot log audit: User not authenticated")
    return
  }

  const { error } = await supabase.from("audit_logs").insert({
    action_type: actionType,
    record_id: recordId,
    record_name: recordName,
    performed_by: performedBy,
    user_id: user.id,
    details: details || {},
  })

  if (error) {
    console.error("[v0] Error logging audit:", error)
  } else {
    console.log(`[v0] Audit logged: ${actionType} for ${recordName || recordId}`)
  }
}
