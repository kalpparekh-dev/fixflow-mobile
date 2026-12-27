export type UserRole = "reporter" | "technician" | "admin";

export const VALID_COMPLAINT_CATEGORIES = [
  { value: "plumbing", label: "Plumbing" },
  { value: "electrical", label: "Electrical" },
  { value: "hvac", label: "HVAC" },
  { value: "carpentry", label: "Carpentry" },
  { value: "it_network", label: "IT & Network" },
  { value: "housekeeping", label: "Housekeeping" },
  { value: "security", label: "Security" },
  { value: "general", label: "General" },
] as const;

export const VALID_PRIORITIES = [
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
  { value: "urgent", label: "Urgent" },
] as const;

export const VALID_ORG_TYPES = [
  { value: "college", label: "College / Campus" },
  { value: "hostel", label: "Hostel / Dorm" },
  { value: "apartment_society", label: "Apartment Society" },
  { value: "office", label: "Office / Workplace" },
  { value: "other", label: "Other Facility" },
] as const;

export const FIELD_LIMITS = {
  orgNameMin: 2,
  orgNameMax: 120,
  orgSlugMin: 2,
  orgSlugMax: 80,
  titleMin: 3,
  titleMax: 160,
  descriptionMin: 5,
  descriptionMax: 4000,
  notesMax: 1000,
  messageMax: 2000,
  commentMax: 1000,
  inviteTokenMin: 16,
  inviteTokenMax: 256,
} as const;

export const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;
export const MAX_ATTACHMENTS_PER_COMPLAINT = 20;
export const MAX_COMPOSER_PHOTOS = 5;

export const ALLOWED_MEDIA_MIME_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/heic": "heic",
};

const MIME_BY_EXT: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  heic: "image/heic",
};

export function inferMediaMimeType(
  providedMimeType?: string | null,
  fileNameOrUri?: string | null
): string | null {
  if (providedMimeType) {
    const normalized = providedMimeType.trim().toLowerCase();
    if (normalized === "image/jpg") {
      return "image/jpeg";
    }
    if (normalized in ALLOWED_MEDIA_MIME_TYPES) {
      return normalized;
    }
  }

  if (fileNameOrUri) {
    const clean = fileNameOrUri.split("?")[0]?.split("#")[0] ?? "";
    const ext = clean.split(".").pop()?.toLowerCase() ?? "";
    if (ext in MIME_BY_EXT) {
      return MIME_BY_EXT[ext];
    }
  }

  return null;
}

export function normalizeSlug(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function formatShortDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function extractSafeErrorMessage(
  err: unknown,
  fallback = "Something went wrong. Please try again."
): string {
  if (err instanceof Error && err.message) {
    const msg = err.message.trim();
    if (/network request failed|failed to fetch/i.test(msg)) {
      return "Unable to reach the server. Check your internet connection and try again.";
    }
    if (/jwt expired|session.*missing|invalid refresh token/i.test(msg)) {
      return "Your session expired. Please sign in again.";
    }
    return msg;
  }
  if (typeof err === "object" && err !== null && "message" in err) {
    const msg = String((err as { message?: unknown }).message ?? "").trim();
    if (msg) return msg;
  }
  return fallback;
}
