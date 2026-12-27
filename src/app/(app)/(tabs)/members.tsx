import { useCallback, useEffect, useState } from "react";
import { router } from "expo-router";
import { StyleSheet, Text, View } from "react-native";
import {
  AlertBanner,
  BrandHeader,
  Card,
  EmptyState,
  LoadingState,
} from "@/components/ui/fixflow-ui";
import { ScreenContainer } from "@/components/ui/screen-container";
import { FixFlowPalette, Radii } from "@/constants/theme";
import {
  fetchOrganizationMembersOverview,
  type MemberOverview,
} from "@/lib/fixflow-service";
import { extractSafeErrorMessage } from "@/lib/validation";
import { useAuth } from "@/providers/auth-provider";

export default function MembersOverviewScreen() {
  const { profile, organization } = useAuth();
  const [members, setMembers] = useState<MemberOverview[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const orgId = profile?.organizationId;
  const role = profile?.role;

  const loadMembers = useCallback(
    async (isRefresh = false) => {
      if (!orgId || role !== "admin") return;
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setErrorMsg(null);
      try {
        const list = await fetchOrganizationMembersOverview(orgId);
        setMembers(list);
      } catch (err) {
        setErrorMsg(extractSafeErrorMessage(err, "Unable to fetch members."));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [orgId, role]
  );

  useEffect(() => {
    void Promise.resolve().then(() => loadMembers());
  }, [loadMembers]);

  if (profile?.role !== "admin") {
    return (
      <ScreenContainer>
        <BrandHeader
          title="Members Overview"
          subtitle="Organization directory management is limited to administrators."
        />
        <EmptyState
          title="Admin Access Required"
          description="Only organization administrators can inspect the workspace directory."
          actionLabel="Return Home"
          onAction={() => router.replace("/(app)/(tabs)")}
        />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer
      refreshing={refreshing}
      onRefresh={() => void loadMembers(true)}
    >
      <BrandHeader
        title="Organization Team"
        subtitle={`${organization?.name ?? "Workspace"} · ${members.length} members`}
      />

      {errorMsg ? <AlertBanner variant="error" message={errorMsg} /> : null}

      {loading ? (
        <LoadingState message="Loading organization members..." />
      ) : members.length === 0 ? (
        <EmptyState
          title="No members listed"
          description="Invited reporters and technicians will appear once they join."
        />
      ) : (
        <View style={styles.stack}>
          {members.map((m) => (
            <Card key={m.id} style={styles.memberCard}>
              <View style={styles.topRow}>
                <View style={styles.nameBlock}>
                  <Text style={styles.name}>{m.fullName}</Text>
                  {m.email ? (
                    <Text style={styles.email}>{m.email}</Text>
                  ) : null}
                </View>

                <View
                  style={[
                    styles.rolePill,
                    !m.isActive && styles.inactivePill,
                  ]}
                >
                  <Text style={styles.roleText}>
                    {m.isActive ? m.role : `${m.role} · inactive`}
                  </Text>
                </View>
              </View>
              {m.departmentName ? (
                <Text style={styles.deptText}>
                  Department: {m.departmentName}
                </Text>
              ) : null}
            </Card>
          ))}
        </View>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  stack: {
    gap: 10,
  },
  memberCard: {
    gap: 6,
  },
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 10,
  },
  nameBlock: {
    flex: 1,
    gap: 2,
  },
  name: {
    fontSize: 15,
    fontWeight: "700",
    color: FixFlowPalette.charcoal,
  },
  email: {
    fontSize: 13,
    color: FixFlowPalette.charcoalMuted,
  },
  rolePill: {
    backgroundColor: FixFlowPalette.paleMint,
    borderColor: FixFlowPalette.sage,
    borderWidth: 1,
    borderRadius: Radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  inactivePill: {
    backgroundColor: FixFlowPalette.dangerBg,
    borderColor: FixFlowPalette.dangerBorder,
  },
  roleText: {
    fontSize: 11,
    fontWeight: "700",
    color: FixFlowPalette.charcoal,
    textTransform: "capitalize",
  },
  deptText: {
    fontSize: 12,
    color: FixFlowPalette.charcoalSubtle,
  },
});
