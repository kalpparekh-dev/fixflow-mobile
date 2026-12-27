import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import * as Linking from "expo-linking";
import { router } from "expo-router";
import type { Session, User } from "@supabase/supabase-js";
import { registerUnauthorizedHandler } from "@/lib/api-client";
import {
  getSupabaseClient,
  getSupabaseConfigError,
  isSupabaseConfigured,
} from "@/lib/supabase";
import type { UserRole } from "@/lib/validation";

export interface MobileProfile {
  id: string;
  organizationId: string | null;
  fullName: string | null;
  email: string | null;
  role: UserRole;
  departmentId: string | null;
  isActive: boolean;
}

export interface MobileOrganization {
  id: string;
  name: string;
  slug: string;
  orgType: string;
  isActive: boolean;
}

export type AuthStatus =
  | "loading"
  | "config_error"
  | "unauthenticated"
  | "email_unverified"
  | "deactivated"
  | "needs_onboarding"
  | "ready";

interface AuthContextValue {
  status: AuthStatus;
  configError: string | null;
  session: Session | null;
  user: User | null;
  profile: MobileProfile | null;
  organization: MobileOrganization | null;
  authError: string | null;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function extractUrlParams(url: string): Record<string, string> {
  const result: Record<string, string> = {};
  const queryStart = url.indexOf("?");
  const hashStart = url.indexOf("#");

  const collect = (part: string) => {
    const cleaned = part.replace(/^[?#]/, "");
    if (!cleaned) return;
    const params = new URLSearchParams(cleaned);
    params.forEach((value, key) => {
      result[key] = value;
    });
  };

  if (queryStart !== -1) {
    const queryEnd = hashStart !== -1 && hashStart > queryStart ? hashStart : url.length;
    collect(url.slice(queryStart + 1, queryEnd));
  }
  if (hashStart !== -1) {
    collect(url.slice(hashStart + 1));
  }
  return result;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<MobileProfile | null>(null);
  const [organization, setOrganization] = useState<MobileOrganization | null>(
    null
  );
  const [loading, setLoading] = useState<boolean>(() => isSupabaseConfigured);
  const [authError, setAuthError] = useState<string | null>(null);

  const configError = getSupabaseConfigError();

  const loadMemberData = useCallback(async (verifiedUser: User) => {
    const supabase = getSupabaseClient();
    const { data: profRow, error: profErr } = await supabase
      .from("profiles")
      .select("id, organization_id, full_name, email, role, department_id, is_active")
      .eq("id", verifiedUser.id)
      .maybeSingle();

    if (profErr) {
      throw profErr;
    }

    if (!profRow) {
      setProfile({
        id: verifiedUser.id,
        organizationId: null,
        fullName:
          typeof verifiedUser.user_metadata?.full_name === "string"
            ? verifiedUser.user_metadata.full_name
            : null,
        email: verifiedUser.email ?? null,
        role: "reporter",
        departmentId: null,
        isActive: true,
      });
      setOrganization(null);
      return;
    }

    const mappedProfile: MobileProfile = {
      id: profRow.id,
      organizationId: profRow.organization_id,
      fullName: profRow.full_name,
      email: profRow.email ?? verifiedUser.email ?? null,
      role: (profRow.role as UserRole) || "reporter",
      departmentId: profRow.department_id,
      isActive: profRow.is_active,
    };
    setProfile(mappedProfile);

    if (profRow.organization_id && profRow.is_active) {
      const { data: orgRow } = await supabase
        .from("organizations")
        .select("id, name, slug, org_type, is_active")
        .eq("id", profRow.organization_id)
        .maybeSingle();

      setOrganization(
        orgRow
          ? {
              id: orgRow.id,
              name: orgRow.name,
              slug: orgRow.slug,
              orgType: orgRow.org_type,
              isActive: orgRow.is_active,
            }
          : null
      );
    } else {
      setOrganization(null);
    }
  }, []);

  const hydrateSession = useCallback(
    async (candidateSession: Session | null) => {
      if (!isSupabaseConfigured) {
        setLoading(false);
        return;
      }

      if (!candidateSession) {
        setSession(null);
        setUser(null);
        setProfile(null);
        setOrganization(null);
        setLoading(false);
        return;
      }

      const supabase = getSupabaseClient();
      try {
        const {
          data: { user: verifiedUser },
          error: userErr,
        } = await supabase.auth.getUser();

        if (userErr || !verifiedUser) {
          await supabase.auth.signOut().catch(() => {});
          setSession(null);
          setUser(null);
          setProfile(null);
          setOrganization(null);
          setAuthError("Your session expired. Please sign in again.");
          return;
        }

        setSession(candidateSession);
        setUser(verifiedUser);
        setAuthError(null);
        await loadMemberData(verifiedUser);
      } catch (err) {
        setAuthError(
          err instanceof Error ? err.message : "Unable to load profile."
        );
      } finally {
        setLoading(false);
      }
    },
    [loadMemberData]
  );

  const refreshProfile = useCallback(async () => {
    if (!isSupabaseConfigured) return;
    const supabase = getSupabaseClient();
    const {
      data: { session: current },
    } = await supabase.auth.getSession();
    await hydrateSession(current);
  }, [hydrateSession]);

  const signOut = useCallback(async () => {
    if (!isSupabaseConfigured) return;
    const supabase = getSupabaseClient();
    await supabase.auth.signOut();
    setSession(null);
    setUser(null);
    setProfile(null);
    setOrganization(null);
    setAuthError(null);
  }, []);

  useEffect(() => {
    registerUnauthorizedHandler(() => {
      if (!isSupabaseConfigured) return;
      const supabase = getSupabaseClient();
      void supabase.auth.signOut().catch(() => {});
      setSession(null);
      setUser(null);
      setProfile(null);
      setOrganization(null);
      setAuthError("Your session expired or is invalid. Please sign in again.");
    });

    return () => {
      registerUnauthorizedHandler(null);
    };
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      return;
    }

    let mounted = true;
    const supabase = getSupabaseClient();

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (mounted) {
          void hydrateSession(data.session);
        }
      })
      .catch(() => {
        if (mounted) setLoading(false);
      });

    const { data: subscription } = supabase.auth.onAuthStateChange(
      (_event, nextSession) => {
        if (mounted) {
          void hydrateSession(nextSession);
        }
      }
    );

    return () => {
      mounted = false;
      subscription.subscription.unsubscribe();
    };
  }, [hydrateSession]);

  // Deep-link handling for Supabase email confirmation & password recovery
  useEffect(() => {
    if (!isSupabaseConfigured) return;

    const handleIncomingUrl = async (url: string | null) => {
      if (!url) return;
      const params = extractUrlParams(url);
      const supabase = getSupabaseClient();

      if (params.code) {
        await supabase.auth.exchangeCodeForSession(params.code);
      } else if (params.access_token && params.refresh_token) {
        await supabase.auth.setSession({
          access_token: params.access_token,
          refresh_token: params.refresh_token,
        });
      }

      if (params.type === "recovery") {
        router.replace("/(auth)/reset-password");
      }
    };

    void Linking.getInitialURL().then(handleIncomingUrl);
    const sub = Linking.addEventListener("url", ({ url }) => {
      void handleIncomingUrl(url);
    });

    return () => {
      sub.remove();
    };
  }, []);

  const status: AuthStatus = useMemo(() => {
    if (configError) return "config_error";
    if (loading) return "loading";
    if (!session || !user) return "unauthenticated";
    if (!user.email_confirmed_at) return "email_unverified";
    if (profile && !profile.isActive) return "deactivated";
    if (!profile?.organizationId || !organization) return "needs_onboarding";
    return "ready";
  }, [configError, loading, session, user, profile, organization]);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      configError,
      session,
      user,
      profile,
      organization,
      authError,
      refreshProfile,
      signOut,
    }),
    [
      status,
      configError,
      session,
      user,
      profile,
      organization,
      authError,
      refreshProfile,
      signOut,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
