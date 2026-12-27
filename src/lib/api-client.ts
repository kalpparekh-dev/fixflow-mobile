import { getSupabaseClient } from "@/lib/supabase";

const rawApiBaseUrl = process.env.EXPO_PUBLIC_API_BASE_URL?.trim() ?? "";

function parseApiBaseUrl(raw: string): {
  url: string | null;
  configError: string | null;
} {
  if (!raw) {
    return { url: null, configError: null };
  }

  const trimmed = raw.replace(/\/+$/, "");
  if (
    trimmed.startsWith("https://") ||
    trimmed.startsWith("http://localhost") ||
    trimmed.startsWith("http://127.0.0.1") ||
    trimmed.startsWith("http://10.0.2.2") ||
    /^http:\/\/192\.168\.\d+\.\d+(?::\d+)?$/i.test(trimmed)
  ) {
    return { url: trimmed, configError: null };
  }

  return {
    url: null,
    configError:
      "Invalid EXPO_PUBLIC_API_BASE_URL. Use an https:// origin (or local dev http://10.0.2.2 / localhost / 192.168.x.x).",
  };
}

const parsedApiConfig = parseApiBaseUrl(rawApiBaseUrl);

export const API_BASE_URL = parsedApiConfig.url;
export const API_CONFIG_ERROR = parsedApiConfig.configError;
export const IS_WEB_API_MODE = Boolean(API_BASE_URL);

let unauthorizedHandler: (() => void) | null = null;

export function registerUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

export class ApiClientError extends Error {
  status: number;
  retryable: boolean;

  constructor(message: string, status: number, retryable = false) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.retryable = retryable;
  }
}

export async function callFixFlowApi<T>(
  path: string,
  options: {
    method?: "GET" | "POST" | "PATCH" | "DELETE";
    body?: Record<string, unknown>;
  } = {}
): Promise<T> {
  if (API_CONFIG_ERROR) {
    throw new ApiClientError(API_CONFIG_ERROR, 0, false);
  }
  if (!API_BASE_URL) {
    throw new ApiClientError(
      "Web API base URL is not configured.",
      0,
      false
    );
  }

  const supabase = getSupabaseClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session?.access_token) {
    unauthorizedHandler?.();
    throw new ApiClientError("Your session expired. Please sign in again.", 401, false);
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method: options.method ?? "GET",
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${session.access_token}`,
        ...(options.body ? { "Content-Type": "application/json" } : {}),
      },
      ...(options.body ? { body: JSON.stringify(options.body) } : {}),
    });
  } catch {
    throw new ApiClientError(
      "Unable to reach the FixFlow web API. Check your network connection and retry.",
      0,
      true
    );
  }

  const payload = (await response.json().catch(() => ({}))) as {
    error?: string;
  } & T;

  if (!response.ok) {
    if (response.status === 401) {
      unauthorizedHandler?.();
      throw new ApiClientError(
        payload?.error || "Your session is invalid or expired. Please sign in again.",
        401,
        false
      );
    }

    const retryable = response.status >= 500 || response.status === 429;
    const message =
      payload?.error ??
      (response.status === 403
        ? "You are not authorized to perform this action."
        : response.status === 404
          ? "Requested record was not found."
          : response.status === 409
            ? "This action conflicts with the current record state."
            : response.status === 422
              ? "Validation failed. Check your input values."
              : response.status >= 500
                ? "FixFlow server error. Please try again."
                : "API request failed.");
    throw new ApiClientError(message, response.status, retryable);
  }

  return payload;
}
