import {
  API_CONFIG_ERROR,
  ApiClientError,
  callFixFlowApi,
  IS_WEB_API_MODE,
} from "@/lib/api-client";
import { getSupabaseClient } from "@/lib/supabase";
import {
  ALLOWED_MEDIA_MIME_TYPES,
  MAX_ATTACHMENT_BYTES,
  MAX_ATTACHMENTS_PER_COMPLAINT,
  type UserRole,
} from "@/lib/validation";

export interface DepartmentOption {
  id: string;
  name: string;
  code: string | null;
  slaHours: number;
}

export interface LocationOption {
  id: string;
  name: string;
  label: string;
}

export interface ComplaintSummary {
  id: string;
  ticketCode: string;
  title: string;
  category: string;
  priority: string;
  status: string;
  departmentName: string | null;
  locationLabel: string | null;
  dueAt: string | null;
  isOverdue: boolean;
  createdAt: string;
}

export interface ComplaintAttachment {
  id: string;
  attachmentType: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
  signedUrl: string | null;
}

export interface ComplaintTimelineItem {
  id: string;
  updateType: string;
  oldStatus: string | null;
  newStatus: string | null;
  message: string;
  isInternal: boolean;
  actorName: string;
  createdAt: string;
}

export interface TechnicianAssignmentSummary {
  id: string;
  complaintId: string;
  technicianId: string;
  technicianName: string;
  status: string;
  isActive: boolean;
  notes: string | null;
  acceptedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  complaint: ComplaintSummary | null;
}

export interface ComplaintDetail {
  id: string;
  ticketCode: string;
  title: string;
  description: string;
  category: string;
  priority: string;
  status: string;
  source: string;
  aiCategory: string | null;
  aiPriority: string | null;
  aiSummary: string | null;
  department: DepartmentOption | null;
  locationLabel: string | null;
  reporterName: string | null;
  isReporterOwner: boolean;
  dueAt: string | null;
  resolvedAt: string | null;
  closedAt: string | null;
  createdAt: string;
  updatedAt: string;
  activeAssignment: {
    id: string;
    technicianId: string;
    technicianName: string;
    status: string;
    notes: string | null;
    acceptedAt: string | null;
    completedAt: string | null;
  } | null;
  attachments: ComplaintAttachment[];
  timeline: ComplaintTimelineItem[];
  feedback: {
    id: string;
    rating: number;
    resolvedConfirmed: boolean;
    comment: string | null;
    createdAt: string;
  } | null;
  technicians: { id: string; fullName: string; email: string }[];
}

export interface NotificationItem {
  id: string;
  complaintId: string | null;
  type: string;
  title: string;
  body: string;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
}

export interface MemberOverview {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  departmentName: string | null;
}

export interface AiSuggestion {
  category: string;
  priority: string;
  confidence: number;
  summary: string;
  explanation?: string;
  priorityRationale?: string;
  safetyAdvisory?: string;
  recommendedDepartment?: {
    id: string | null;
    name: string | null;
    code: string | null;
    reason: string;
    manualAssignmentRequired: boolean;
  };
  usedAi?: boolean;
}

function assertValidApiMode(): boolean {
  if (API_CONFIG_ERROR) {
    throw new ApiClientError(API_CONFIG_ERROR, 0, false);
  }
  return IS_WEB_API_MODE;
}

function formatLocationLabel(row: {
  name: string;
  building: string | null;
  floor: string | null;
  room_code: string | null;
}): string {
  const parts = [
    row.building,
    row.floor ? `Floor ${row.floor}` : null,
    row.room_code || row.name,
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(" · ") : row.name;
}

function createRandomUuid(): string {
  const g = globalThis as { crypto?: { randomUUID?: () => string } };
  if (g.crypto?.randomUUID) {
    return g.crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/**
 * Direct Supabase RLS read: active departments & non-token location labels.
 */
export async function fetchDepartmentsAndLocations(
  organizationId: string
): Promise<{
  departments: DepartmentOption[];
  locations: LocationOption[];
}> {
  const supabase = getSupabaseClient();
  const [deptRes, locRes] = await Promise.all([
    supabase
      .from("departments")
      .select("id, name, code, sla_hours")
      .eq("organization_id", organizationId)
      .eq("is_active", true)
      .order("name", { ascending: true }),
    supabase
      .from("locations")
      .select("id, name, building, floor, room_code")
      .eq("organization_id", organizationId)
      .eq("is_active", true)
      .order("name", { ascending: true }),
  ]);

  if (deptRes.error) throw deptRes.error;
  if (locRes.error) throw locRes.error;

  return {
    departments: (deptRes.data ?? []).map((d) => ({
      id: d.id,
      name: d.name,
      code: d.code,
      slaHours: d.sla_hours,
    })),
    locations: (locRes.data ?? []).map((l) => ({
      id: l.id,
      name: l.name,
      label: formatLocationLabel(l),
    })),
  };
}

/**
 * Web API only: requires EXPO_PUBLIC_API_BASE_URL (server Gemini triage).
 */
export async function requestAiClassification(
  title: string,
  description: string
): Promise<AiSuggestion | null> {
  if (!assertValidApiMode()) {
    return null;
  }

  const res = await callFixFlowApi<{ classification?: AiSuggestion }>(
    "/api/ai/classify",
    {
      method: "POST",
      body: { title, description },
    }
  );
  return res.classification ?? null;
}

/**
 * Web API when configured (`POST /api/onboarding/organization`),
 * or standalone RLS RPC `onboard_organization` when Web API URL is unset.
 */
export async function onboardOrganization(input: {
  name: string;
  slug: string;
  orgType: string;
}): Promise<void> {
  if (assertValidApiMode()) {
    await callFixFlowApi("/api/onboarding/organization", {
      method: "POST",
      body: input,
    });
    return;
  }

  const supabase = getSupabaseClient();
  const { error } = await supabase.rpc("onboard_organization", {
    p_name: input.name,
    p_slug: input.slug,
    p_org_type: input.orgType,
  });
  if (error) throw error;
}

/**
 * Web API when configured (`POST /api/invites/accept`),
 * or standalone RLS RPC `accept_organization_invite` when Web API URL is unset.
 */
export async function acceptOrganizationInvite(token: string): Promise<void> {
  if (assertValidApiMode()) {
    await callFixFlowApi("/api/invites/accept", {
      method: "POST",
      body: { token },
    });
    return;
  }

  const supabase = getSupabaseClient();
  const { error } = await supabase.rpc("accept_organization_invite", {
    p_token: token,
  });
  if (error) throw error;
}

/**
 * Web API when configured (`POST /api/complaints`),
 * or standalone RLS insert + trigger defaults when Web API URL is unset.
 */
export async function createMobileComplaint(input: {
  title: string;
  description: string;
  category: string;
  priority: string;
  departmentId: string | null;
  locationId: string | null;
}): Promise<{ id: string; ticketCode: string }> {
  if (assertValidApiMode()) {
    const apiRes = await callFixFlowApi<{
      complaint: { id: string; ticket_code: string };
    }>("/api/complaints", {
      method: "POST",
      body: {
        title: input.title,
        description: input.description,
        category: input.category,
        priority: input.priority,
        departmentId: input.departmentId,
        locationId: input.locationId,
        source: "mobile",
      },
    });
    return {
      id: apiRes.complaint.id,
      ticketCode: apiRes.complaint.ticket_code,
    };
  }

  const supabase = getSupabaseClient();
  const {
    data: { user },
    error: userErr,
  } = await supabase.auth.getUser();
  if (userErr || !user) {
    throw new Error("Please sign in again before submitting a complaint.");
  }

  const { data: profile, error: profErr } = await supabase
    .from("profiles")
    .select("organization_id, is_active")
    .eq("id", user.id)
    .single();
  if (profErr || !profile?.organization_id || !profile.is_active) {
    throw new Error("Active organization membership is required.");
  }

  const { data: complaint, error } = await supabase
    .from("complaints")
    .insert({
      organization_id: profile.organization_id,
      reporter_id: user.id,
      title: input.title,
      description: input.description,
      category: input.category,
      priority: input.priority,
      department_id: input.departmentId,
      location_id: input.locationId,
      status: "open",
      source: "mobile",
    })
    .select("id, ticket_code")
    .single();

  if (error || !complaint) {
    throw error ?? new Error("Unable to create complaint.");
  }

  await supabase.from("complaint_updates").insert({
    organization_id: profile.organization_id,
    complaint_id: complaint.id,
    actor_id: user.id,
    update_type: "status_change",
    new_status: "open",
    message: "Complaint submitted via Android app.",
    is_internal: false,
  });

  return {
    id: complaint.id,
    ticketCode: complaint.ticket_code,
  };
}

/**
 * Web API signed upload flow (`/upload-url` -> `uploadToSignedUrl` -> `POST /attachments`)
 * when Web API URL is configured, or standalone Storage RLS upload when unset.
 */
export async function uploadComplaintMediaFile(input: {
  complaintId: string;
  attachmentType: "complaint_photo" | "repair_evidence";
  uri: string;
  mimeType: string;
  sizeBytes: number;
}): Promise<void> {
  const extension = ALLOWED_MEDIA_MIME_TYPES[input.mimeType.toLowerCase()];
  if (!extension) {
    throw new Error("Unsupported image format. Use JPEG, PNG, WEBP, or HEIC.");
  }
  if (input.sizeBytes < 1 || input.sizeBytes > MAX_ATTACHMENT_BYTES) {
    throw new Error("Image must be 10 MB or smaller.");
  }

  const useWebApi = assertValidApiMode();
  const supabase = getSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    throw new Error("Please sign in again.");
  }

  const fileRes = await fetch(input.uri);
  const arrayBuffer = await fileRes.arrayBuffer();
  const actualSize = arrayBuffer.byteLength || input.sizeBytes;
  if (actualSize > MAX_ATTACHMENT_BYTES) {
    throw new Error("Selected photo exceeds the 10 MB file size limit.");
  }

  if (useWebApi) {
    const signed = await callFixFlowApi<{
      token: string;
      path?: string;
      storagePath?: string;
    }>(`/api/complaints/${input.complaintId}/attachments/upload-url`, {
      method: "POST",
      body: {
        attachmentType: input.attachmentType,
        mimeType: input.mimeType,
        sizeBytes: actualSize,
      },
    });

    const uploadPath = signed.path ?? signed.storagePath;
    if (!uploadPath || !signed.token) {
      throw new Error("Upload URL response did not include a valid storage path.");
    }

    const { error: uploadErr } = await supabase.storage
      .from("complaint-media")
      .uploadToSignedUrl(uploadPath, signed.token, arrayBuffer, {
        contentType: input.mimeType,
      });
    if (uploadErr) throw uploadErr;

    await callFixFlowApi(`/api/complaints/${input.complaintId}/attachments`, {
      method: "POST",
      body: {
        attachmentType: input.attachmentType,
        storagePath: uploadPath,
        mimeType: input.mimeType,
        sizeBytes: actualSize,
      },
    });
    return;
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("organization_id")
    .eq("id", user.id)
    .single();
  if (!profile?.organization_id) {
    throw new Error("Organization membership required.");
  }

  const { count } = await supabase
    .from("attachments")
    .select("id", { count: "exact", head: true })
    .eq("complaint_id", input.complaintId)
    .eq("organization_id", profile.organization_id);

  if ((count ?? 0) >= MAX_ATTACHMENTS_PER_COMPLAINT) {
    throw new Error(
      `Maximum of ${MAX_ATTACHMENTS_PER_COMPLAINT} attachments per complaint reached.`
    );
  }

  const storagePath = `${profile.organization_id}/${input.complaintId}/${
    input.attachmentType === "repair_evidence" ? "repair" : "photo"
  }_${createRandomUuid()}.${extension}`;

  const { error: uploadErr } = await supabase.storage
    .from("complaint-media")
    .upload(storagePath, arrayBuffer, {
      contentType: input.mimeType,
      upsert: false,
    });
  if (uploadErr) throw uploadErr;

  const { error: insertErr } = await supabase.from("attachments").insert({
    organization_id: profile.organization_id,
    complaint_id: input.complaintId,
    uploaded_by: user.id,
    attachment_type: input.attachmentType,
    storage_bucket: "complaint-media",
    storage_path: storagePath,
    mime_type: input.mimeType,
    size_bytes: actualSize,
  });
  if (insertErr) throw insertErr;
}

/**
 * Direct Supabase RLS read: joins department & location labels for mobile lists.
 */
export async function fetchComplaintsPage(input: {
  organizationId: string;
  role: UserRole;
  userId: string;
  search?: string;
  status?: string;
  priority?: string;
  offset?: number;
  limit?: number;
}): Promise<{ complaints: ComplaintSummary[]; total: number }> {
  const supabase = getSupabaseClient();
  const limit = input.limit ?? 20;
  const offset = input.offset ?? 0;

  let query = supabase
    .from("complaints")
    .select(
      "id, ticket_code, title, category, priority, status, due_at, created_at, department_id, location_id",
      { count: "exact" }
    )
    .eq("organization_id", input.organizationId)
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);

  if (input.role === "reporter") {
    query = query.eq("reporter_id", input.userId);
  }
  if (input.status) {
    query = query.eq("status", input.status);
  }
  if (input.priority) {
    query = query.eq("priority", input.priority);
  }
  if (input.search?.trim()) {
    const safe = input.search.trim().replace(/[\\%_,()]/g, "");
    if (safe) {
      query = query.or(`title.ilike.%${safe}%,ticket_code.ilike.%${safe}%`);
    }
  }

  const [compRes, refData] = await Promise.all([
    query,
    fetchDepartmentsAndLocations(input.organizationId),
  ]);
  if (compRes.error) throw compRes.error;

  const deptMap = new Map(refData.departments.map((d) => [d.id, d.name]));
  const locMap = new Map(refData.locations.map((l) => [l.id, l.label]));

  return {
    complaints: (compRes.data ?? []).map((row) => ({
      id: row.id,
      ticketCode: row.ticket_code,
      title: row.title,
      category: row.category,
      priority: row.priority,
      status: row.status,
      departmentName: row.department_id
        ? deptMap.get(row.department_id) ?? null
        : null,
      locationLabel: row.location_id ? locMap.get(row.location_id) ?? null : null,
      dueAt: row.due_at,
      isOverdue:
        Boolean(row.due_at) &&
        !["resolved", "closed"].includes(row.status) &&
        new Date(row.due_at!).getTime() < Date.now(),
      createdAt: row.created_at,
    })),
    total: compRes.count ?? 0,
  };
}

/**
 * Direct Supabase RLS read: no dedicated GET /api/complaints/[id] endpoint exists in web.
 * Signed storage URLs expire after 300s and internal notes are gated by both RLS & UI.
 */
export async function fetchComplaintDetail(input: {
  complaintId: string;
  organizationId: string;
  role: UserRole;
  userId: string;
}): Promise<ComplaintDetail | null> {
  const supabase = getSupabaseClient();
  const { data: c, error } = await supabase
    .from("complaints")
    .select("*")
    .eq("id", input.complaintId)
    .eq("organization_id", input.organizationId)
    .maybeSingle();

  if (error) throw error;
  if (!c) return null;

  const [refData, updatesRes, attachmentsRes, assignRes, feedbackRes] =
    await Promise.all([
      fetchDepartmentsAndLocations(input.organizationId),
      supabase
        .from("complaint_updates")
        .select(
          "id, actor_id, update_type, old_status, new_status, message, is_internal, created_at"
        )
        .eq("complaint_id", c.id)
        .eq("organization_id", input.organizationId)
        .order("created_at", { ascending: true }),
      supabase
        .from("attachments")
        .select(
          "id, attachment_type, storage_bucket, storage_path, mime_type, size_bytes, created_at"
        )
        .eq("complaint_id", c.id)
        .eq("organization_id", input.organizationId)
        .order("created_at", { ascending: true }),
      supabase
        .from("assignments")
        .select(
          "id, technician_id, status, notes, accepted_at, completed_at, is_active"
        )
        .eq("complaint_id", c.id)
        .eq("organization_id", input.organizationId)
        .eq("is_active", true)
        .maybeSingle(),
      supabase
        .from("feedback")
        .select("id, rating, resolved_confirmed, comment, created_at")
        .eq("complaint_id", c.id)
        .eq("organization_id", input.organizationId)
        .maybeSingle(),
    ]);

  if (updatesRes.error) throw updatesRes.error;
  if (attachmentsRes.error) throw attachmentsRes.error;

  const department =
    refData.departments.find((d) => d.id === c.department_id) ?? null;
  const locationLabel =
    refData.locations.find((l) => l.id === c.location_id)?.label ?? null;

  let profileMap = new Map<string, string>();
  let technicians: { id: string; fullName: string; email: string }[] = [];

  if (input.role === "admin" || input.role === "technician") {
    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, full_name, email, role, is_active")
      .eq("organization_id", input.organizationId);

    profileMap = new Map(
      (profiles ?? []).map((p) => [p.id, p.full_name || p.email || "Member"])
    );
    if (input.role === "admin") {
      technicians = (profiles ?? [])
        .filter((p) => p.role === "technician" && p.is_active)
        .map((p) => ({
          id: p.id,
          fullName: p.full_name || p.email || "Technician",
          email: p.email ?? "",
        }));
    }
  } else {
    profileMap.set(input.userId, "You");
  }

  const signedAttachments = await Promise.all(
    (attachmentsRes.data ?? []).map(async (row) => {
      const { data: signed } = await supabase.storage
        .from(row.storage_bucket)
        .createSignedUrl(row.storage_path, 300);

      return {
        id: row.id,
        attachmentType: row.attachment_type,
        mimeType: row.mime_type,
        sizeBytes: row.size_bytes,
        createdAt: row.created_at,
        signedUrl: signed?.signedUrl ?? null,
      };
    })
  );

  const filteredUpdates = (updatesRes.data ?? []).filter(
    (u) => !u.is_internal || input.role === "admin" || input.role === "technician"
  );

  return {
    id: c.id,
    ticketCode: c.ticket_code,
    title: c.title,
    description: c.description,
    category: c.category,
    priority: c.priority,
    status: c.status,
    source: c.source,
    aiCategory: c.ai_category,
    aiPriority: c.ai_priority,
    aiSummary: c.ai_summary,
    department,
    locationLabel,
    reporterName: profileMap.get(c.reporter_id) ?? "Reporter",
    isReporterOwner: c.reporter_id === input.userId,
    dueAt: c.due_at,
    resolvedAt: c.resolved_at,
    closedAt: c.closed_at,
    createdAt: c.created_at,
    updatedAt: c.updated_at,
    activeAssignment: assignRes.data
      ? {
          id: assignRes.data.id,
          technicianId: assignRes.data.technician_id,
          technicianName:
            profileMap.get(assignRes.data.technician_id) ?? "Technician",
          status: assignRes.data.status,
          notes: assignRes.data.notes,
          acceptedAt: assignRes.data.accepted_at,
          completedAt: assignRes.data.completed_at,
        }
      : null,
    attachments: signedAttachments,
    timeline: filteredUpdates.map((u) => ({
      id: u.id,
      updateType: u.update_type,
      oldStatus: u.old_status,
      newStatus: u.new_status,
      message: u.message,
      isInternal: u.is_internal,
      actorName: u.actor_id
        ? profileMap.get(u.actor_id) ?? "Staff"
        : "System",
      createdAt: u.created_at,
    })),
    feedback: feedbackRes.data
      ? {
          id: feedbackRes.data.id,
          rating: feedbackRes.data.rating,
          resolvedConfirmed: feedbackRes.data.resolved_confirmed,
          comment: feedbackRes.data.comment,
          createdAt: feedbackRes.data.created_at,
        }
      : null,
    technicians,
  };
}

/**
 * Direct Supabase RLS read for active technician assignments & complaint cards.
 */
export async function fetchTechnicianAssignments(input: {
  organizationId: string;
  technicianId: string;
}): Promise<TechnicianAssignmentSummary[]> {
  const supabase = getSupabaseClient();
  const [assignRes, refData] = await Promise.all([
    supabase
      .from("assignments")
      .select(
        "id, complaint_id, technician_id, status, is_active, notes, accepted_at, completed_at, created_at"
      )
      .eq("organization_id", input.organizationId)
      .eq("technician_id", input.technicianId)
      .eq("is_active", true)
      .order("created_at", { ascending: false })
      .limit(100),
    fetchDepartmentsAndLocations(input.organizationId),
  ]);

  if (assignRes.error) throw assignRes.error;
  const rows = assignRes.data ?? [];
  if (rows.length === 0) return [];

  const complaintIds = Array.from(new Set(rows.map((r) => r.complaint_id)));
  const { data: complaints, error: cErr } = await supabase
    .from("complaints")
    .select(
      "id, ticket_code, title, category, priority, status, due_at, created_at, department_id, location_id"
    )
    .in("id", complaintIds);

  if (cErr) throw cErr;

  const deptMap = new Map(refData.departments.map((d) => [d.id, d.name]));
  const locMap = new Map(refData.locations.map((l) => [l.id, l.label]));
  const compMap = new Map(
    (complaints ?? []).map((c) => [
      c.id,
      {
        id: c.id,
        ticketCode: c.ticket_code,
        title: c.title,
        category: c.category,
        priority: c.priority,
        status: c.status,
        departmentName: c.department_id
          ? deptMap.get(c.department_id) ?? null
          : null,
        locationLabel: c.location_id ? locMap.get(c.location_id) ?? null : null,
        dueAt: c.due_at,
        isOverdue:
          Boolean(c.due_at) &&
          !["resolved", "closed"].includes(c.status) &&
          new Date(c.due_at!).getTime() < Date.now(),
        createdAt: c.created_at,
      } satisfies ComplaintSummary,
    ])
  );

  return rows.map((r) => ({
    id: r.id,
    complaintId: r.complaint_id,
    technicianId: r.technician_id,
    technicianName: "You",
    status: r.status,
    isActive: r.is_active,
    notes: r.notes,
    acceptedAt: r.accepted_at,
    completedAt: r.completed_at,
    createdAt: r.created_at,
    complaint: compMap.get(r.complaint_id) ?? null,
  }));
}

/**
 * Web API when configured (`POST /api/assignments/[id]/respond`),
 * or standalone RPC `respond_to_assignment` when Web API URL is unset.
 */
export async function respondToAssignmentAction(input: {
  assignmentId: string;
  decision: "accept" | "decline";
  notes?: string;
}): Promise<void> {
  if (assertValidApiMode()) {
    await callFixFlowApi(`/api/assignments/${input.assignmentId}/respond`, {
      method: "POST",
      body: { decision: input.decision, notes: input.notes },
    });
    return;
  }

  const supabase = getSupabaseClient();
  const { error } = await supabase.rpc("respond_to_assignment", {
    p_assignment_id: input.assignmentId,
    p_decision: input.decision,
    p_notes: input.notes,
  });
  if (error) throw error;
}

/**
 * Web API when configured (`PATCH /api/complaints/[id]/status`),
 * or standalone RPC `transition_complaint_status` when Web API URL is unset.
 */
export async function transitionComplaintStatusAction(input: {
  complaintId: string;
  nextStatus: string;
  message?: string;
  isInternal?: boolean;
}): Promise<void> {
  if (assertValidApiMode()) {
    await callFixFlowApi(`/api/complaints/${input.complaintId}/status`, {
      method: "PATCH",
      body: {
        status: input.nextStatus,
        message: input.message,
        isInternal: Boolean(input.isInternal),
      },
    });
    return;
  }

  const supabase = getSupabaseClient();
  const { error } = await supabase.rpc("transition_complaint_status", {
    p_complaint_id: input.complaintId,
    p_next_status: input.nextStatus,
    p_message: input.message,
    p_is_internal: Boolean(input.isInternal),
  });
  if (error) throw error;
}

/**
 * Web API when configured (`POST /api/complaints/[id]/assign`),
 * or standalone RPC `assign_complaint_technician` when Web API URL is unset.
 */
export async function assignTechnicianAction(input: {
  complaintId: string;
  technicianId: string;
  notes?: string;
}): Promise<void> {
  if (assertValidApiMode()) {
    await callFixFlowApi(`/api/complaints/${input.complaintId}/assign`, {
      method: "POST",
      body: {
        technicianId: input.technicianId,
        notes: input.notes,
      },
    });
    return;
  }

  const supabase = getSupabaseClient();
  const { error } = await supabase.rpc("assign_complaint_technician", {
    p_complaint_id: input.complaintId,
    p_technician_id: input.technicianId,
    p_notes: input.notes,
  });
  if (error) throw error;
}

/**
 * Web API when configured (`POST /api/complaints/[id]/feedback`),
 * or standalone RLS feedback insert + transition RPC when Web API URL is unset.
 */
export async function submitReporterFeedbackAction(input: {
  complaintId: string;
  organizationId: string;
  rating: number;
  resolvedConfirmed: boolean;
  comment?: string;
}): Promise<void> {
  if (assertValidApiMode()) {
    await callFixFlowApi(`/api/complaints/${input.complaintId}/feedback`, {
      method: "POST",
      body: {
        rating: input.rating,
        resolvedConfirmed: input.resolvedConfirmed,
        comment: input.comment,
      },
    });
    return;
  }

  const supabase = getSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Please sign in again.");

  const { error: fbError } = await supabase.from("feedback").insert({
    organization_id: input.organizationId,
    complaint_id: input.complaintId,
    reporter_id: user.id,
    rating: input.rating,
    resolved_confirmed: input.resolvedConfirmed,
    comment: input.comment?.trim() || null,
  });
  if (fbError) throw fbError;

  const { error: transErr } = await supabase.rpc("transition_complaint_status", {
    p_complaint_id: input.complaintId,
    p_next_status: input.resolvedConfirmed ? "closed" : "reopened",
    p_message: input.comment?.trim() || undefined,
    p_is_internal: false,
  });
  if (transErr) throw transErr;
}

/**
 * Web API when configured (`GET /api/notifications`), or standalone RLS query.
 */
export async function fetchNotificationsList(input: {
  organizationId: string;
  userId: string;
}): Promise<{ notifications: NotificationItem[]; unreadCount: number }> {
  if (assertValidApiMode()) {
    const res = await callFixFlowApi<{
      notifications: {
        id: string;
        complaint_id: string | null;
        type: string;
        title: string;
        body: string;
        is_read: boolean;
        read_at: string | null;
        created_at: string;
      }[];
      unreadCount: number;
    }>("/api/notifications?limit=50");

    return {
      notifications: res.notifications.map((n) => ({
        id: n.id,
        complaintId: n.complaint_id,
        type: n.type,
        title: n.title,
        body: n.body,
        isRead: n.is_read,
        readAt: n.read_at,
        createdAt: n.created_at,
      })),
      unreadCount: res.unreadCount,
    };
  }

  const supabase = getSupabaseClient();
  const [listRes, countRes] = await Promise.all([
    supabase
      .from("notifications")
      .select("id, complaint_id, type, title, body, is_read, read_at, created_at")
      .eq("organization_id", input.organizationId)
      .eq("recipient_id", input.userId)
      .order("created_at", { ascending: false })
      .limit(50),
    supabase
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", input.organizationId)
      .eq("recipient_id", input.userId)
      .eq("is_read", false),
  ]);

  if (listRes.error) throw listRes.error;
  if (countRes.error) throw countRes.error;

  return {
    notifications: (listRes.data ?? []).map((n) => ({
      id: n.id,
      complaintId: n.complaint_id,
      type: n.type,
      title: n.title,
      body: n.body,
      isRead: n.is_read,
      readAt: n.read_at,
      createdAt: n.created_at,
    })),
    unreadCount: countRes.count ?? 0,
  };
}

/**
 * Web API when configured (`PATCH /api/notifications/[id]/read`), or standalone RLS update.
 */
export async function markNotificationReadAction(input: {
  notificationId: string;
  organizationId: string;
  userId: string;
}): Promise<void> {
  if (assertValidApiMode()) {
    await callFixFlowApi(`/api/notifications/${input.notificationId}/read`, {
      method: "PATCH",
    });
    return;
  }

  const supabase = getSupabaseClient();
  const { error } = await supabase
    .from("notifications")
    .update({ is_read: true, read_at: new Date().toISOString() })
    .eq("id", input.notificationId)
    .eq("organization_id", input.organizationId)
    .eq("recipient_id", input.userId);
  if (error) throw error;
}

/**
 * Web API when configured (`PATCH /api/notifications/read-all`), or standalone RLS update.
 */
export async function markAllNotificationsReadAction(input: {
  organizationId: string;
  userId: string;
}): Promise<void> {
  if (assertValidApiMode()) {
    await callFixFlowApi("/api/notifications/read-all", {
      method: "PATCH",
    });
    return;
  }

  const supabase = getSupabaseClient();
  const { error } = await supabase
    .from("notifications")
    .update({ is_read: true, read_at: new Date().toISOString() })
    .eq("organization_id", input.organizationId)
    .eq("recipient_id", input.userId)
    .eq("is_read", false);
  if (error) throw error;
}

/**
 * Web API when configured (`GET /api/admin/members`), or standalone RLS query.
 */
export async function fetchOrganizationMembersOverview(
  organizationId: string
): Promise<MemberOverview[]> {
  if (assertValidApiMode()) {
    const res = await callFixFlowApi<{
      members: {
        id: string;
        fullName: string;
        email: string;
        role: UserRole;
        isActive: boolean;
        departmentName: string | null;
      }[];
    }>("/api/admin/members?pageSize=50");
    return res.members;
  }

  const supabase = getSupabaseClient();
  const [profRes, deptRes] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, full_name, email, role, is_active, department_id")
      .eq("organization_id", organizationId)
      .order("full_name", { ascending: true }),
    supabase
      .from("departments")
      .select("id, name")
      .eq("organization_id", organizationId),
  ]);
  if (profRes.error) throw profRes.error;
  if (deptRes.error) throw deptRes.error;

  const deptMap = new Map((deptRes.data ?? []).map((d) => [d.id, d.name]));

  return (profRes.data ?? []).map((p) => ({
    id: p.id,
    fullName: p.full_name || p.email || "Member",
    email: p.email ?? "",
    role: p.role as UserRole,
    isActive: p.is_active,
    departmentName: p.department_id ? deptMap.get(p.department_id) ?? null : null,
  }));
}
