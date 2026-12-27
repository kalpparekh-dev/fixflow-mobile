import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  createClient,
  processLock,
  type SupabaseClient,
} from "@supabase/supabase-js";
import { AppState, Platform, type NativeEventSubscription } from "react-native";
import type { Database } from "@/types/database";

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim() ?? "";
const supabasePublishableKey = (
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ??
  ""
).trim();

export const isSupabaseConfigured = Boolean(
  supabaseUrl && supabasePublishableKey
);

export function getSupabaseConfigError(): string | null {
  if (isSupabaseConfigured) {
    return null;
  }
  return "Missing EXPO_PUBLIC_SUPABASE_URL or EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY.";
}

const storageAdapter =
  Platform.OS === "web" && typeof window === "undefined"
    ? undefined
    : AsyncStorage;

type FixFlowGlobal = typeof globalThis & {
  __fixflowSupabaseClient?: SupabaseClient<Database>;
  __fixflowAppStateSub?: NativeEventSubscription;
};

const globalForFixFlow = globalThis as FixFlowGlobal;

function registerAppStateListener(client: SupabaseClient<Database>): void {
  if (Platform.OS === "web") {
    return;
  }

  // Replace any prior Fast Refresh subscription before attaching a new listener.
  globalForFixFlow.__fixflowAppStateSub?.remove();
  globalForFixFlow.__fixflowAppStateSub = AppState.addEventListener(
    "change",
    (state) => {
      if (state === "active") {
        client.auth.startAutoRefresh();
      } else {
        client.auth.stopAutoRefresh();
      }
    }
  );
}

export function getSupabaseClient(): SupabaseClient<Database> {
  if (globalForFixFlow.__fixflowSupabaseClient) {
    return globalForFixFlow.__fixflowSupabaseClient;
  }

  const configError = getSupabaseConfigError();
  if (configError) {
    throw new Error(configError);
  }

  const client = createClient<Database>(supabaseUrl, supabasePublishableKey, {
    auth: {
      storage: storageAdapter,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
      lock: processLock,
    },
  });

  registerAppStateListener(client);
  globalForFixFlow.__fixflowSupabaseClient = client;
  return client;
}

// Lazy proxy prevents module-import crashes when env vars are missing at startup.
export const supabase = new Proxy({} as SupabaseClient<Database>, {
  get(_target, prop, receiver) {
    const client = getSupabaseClient();
    const value = Reflect.get(client, prop, receiver);
    return typeof value === "function" ? value.bind(client) : value;
  },
});
