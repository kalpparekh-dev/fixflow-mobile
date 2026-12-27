import { useCallback, useEffect, useState } from "react";
import { router } from "expo-router";
import { StyleSheet, Text, View } from "react-native";
import { ComplaintCard } from "@/components/complaints/complaint-card";
import {
  AlertBanner,
  BrandHeader,
  Card,
  EmptyState,
  LoadingState,
  PrimaryButton,
} from "@/components/ui/fixflow-ui";
import { ScreenContainer } from "@/components/ui/screen-container";
import { FixFlowPalette, Radii } from "@/constants/theme";
import {
  fetchComplaintsPage,
  fetchNotificationsList,
  fetchOrganizationMembersOverview,
  fetchTechnicianAssignments,
  type ComplaintSummary,
  type TechnicianAssignmentSummary,
} from "@/lib/fixflow-service";
import { extractSafeErrorMessage } from "@/lib/validation";
import { useAuth } from "@/providers/auth-provider";

export default function HomeDashboardScreen() {
  const { profile, organization, user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [recentComplaints, setRecentComplaints] = useState<ComplaintSummary[]>(
    []
  );
  const [assignments, setAssignments] = useState<TechnicianAssignmentSummary[]>(
    []
  );
  const [stats, setStats] = useState({
    primaryCount: 0,
    secondaryCount: 0,
    unreadAlerts: 0,
    membersCount: 0,
  });

  const orgId = profile?.organizationId;
  const userId = user?.id;
  const role = profile?.role;

  const loadHome = useCallback(
    async (isRefresh = false) => {
      if (!orgId || !userId || !role) return;
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setErrorMsg(null);

      try {
        const notifPromise = fetchNotificationsList({
          organizationId: orgId,
          userId,
        });

        if (role === "technician") {
          const [assignRows, notifRes] = await Promise.all([
            fetchTechnicianAssignments({
              organizationId: orgId,
              technicianId: userId,
            }),
            notifPromise,
          ]);
          setAssignments(assignRows);
          setStats({
            primaryCount: assignRows.filter((a) => a.status === "pending").length,
            secondaryCount: assignRows.filter((a) =>
              ["accepted", "in_progress"].includes(a.status)
            ).length,
            unreadAlerts: notifRes.unreadCount,
            membersCount: 0,
          });
        } else {
          const [compRes, notifRes, membersRes] = await Promise.all([
            fetchComplaintsPage({
              organizationId: orgId,
              role,
              userId,
              limit: 20,
              offset: 0,
            }),
            notifPromise,
            role === "admin"
              ? fetchOrganizationMembersOverview(orgId)
              : Promise.resolve([]),
          ]);

          setRecentComplaints(compRes.complaints.slice(0, 5));
          const openCount = compRes.complaints.filter((c) =>
            ["open", "assigned", "in_progress", "reopened"].includes(c.status)
          ).length;

          setStats({
            primaryCount: compRes.total,
            secondaryCount: openCount,
            unreadAlerts: notifRes.unreadCount,
            membersCount: membersRes.filter((m) => m.isActive).length,
          });
        }
      } catch (err) {
        setErrorMsg(
          extractSafeErrorMessage(err, "Unable to load workspace summary.")
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [orgId, role, userId]
  );

  useEffect(() => {
    void Promise.resolve().then(() => loadHome());
  }, [loadHome]);

  if (!profile || !organization) {
    return <LoadingState message="Loading workspace..." />;
  }

  const roleLabel =
    profile.role === "admin"
      ? "Administrator"
      : profile.role === "technician"
        ? "Technician"
        : "Reporter";

  return (
    <ScreenContainer
      refreshing={refreshing}
      onRefresh={() => void loadHome(true)}
    >
      <BrandHeader
        title={`Hello, ${profile.fullName || "Member"}`}
        subtitle={`${organization.name} · ${roleLabel}`}
      />

      {errorMsg ? <AlertBanner variant="error" message={errorMsg} /> : null}

      {loading ? (
        <LoadingState message="Syncing your workspace..." />
      ) : (
        <>
          <View style={styles.metricsGrid}>
            <Card variant="mint" style={styles.metricCard}>
              <Text style={styles.metricValue}>{stats.primaryCount}</Text>
              <Text style={styles.metricLabel}>
                {profile.role === "technician"
                  ? "Pending Offers"
                  : profile.role === "admin"
                    ? "Org Complaints"
                    : "My Complaints"}
              </Text>
            </Card>

            <Card variant="cream" style={styles.metricCard}>
              <Text style={styles.metricValue}>{stats.secondaryCount}</Text>
              <Text style={styles.metricLabel}>
                {profile.role === "technician"
                  ? "Active Tasks"
                  : "In Flight"}
              </Text>
            </Card>

            <Card style={styles.metricCard}>
              <Text style={styles.metricValue}>{stats.unreadAlerts}</Text>
              <Text style={styles.metricLabel}>Unread Alerts</Text>
            </Card>

            {profile.role === "admin" ? (
              <Card style={styles.metricCard}>
                <Text style={styles.metricValue}>{stats.membersCount}</Text>
                <Text style={styles.metricLabel}>Active Members</Text>
              </Card>
            ) : null}
          </View>

          <Card style={styles.actionsCard}>
            <Text style={styles.sectionTitle}>Quick Actions</Text>
            {profile.role === "reporter" ? (
              <View style={styles.actionsStack}>
                <PrimaryButton
                  label="Report New Complaint"
                  onPress={() => router.push("/(app)/(tabs)/report")}
                />
                <PrimaryButton
                  label="Browse My Complaints"
                  variant="sage"
                  onPress={() => router.push("/(app)/(tabs)/complaints")}
                />
              </View>
            ) : null}

            {profile.role === "admin" ? (
              <View style={styles.actionsStack}>
                <PrimaryButton
                  label="Review Organization Complaints"
                  onPress={() => router.push("/(app)/(tabs)/complaints")}
                />
                <PrimaryButton
                  label="View Organization Team"
                  variant="sage"
                  onPress={() => router.push("/(app)/(tabs)/members")}
                />
              </View>
            ) : null}

            {profile.role === "technician" ? (
              <View style={styles.actionsStack}>
                <PrimaryButton
                  label="Open Assigned Tasks"
                  onPress={() => router.push("/(app)/(tabs)/tasks")}
                />
                <PrimaryButton
                  label="Check Notifications"
                  variant="sage"
                  onPress={() => router.push("/(app)/(tabs)/notifications")}
                />
              </View>
            ) : null}
          </Card>

          <View style={styles.recentSection}>
            <Text style={styles.sectionTitle}>
              {profile.role === "technician"
                ? "Active & Pending Assignments"
                : "Recent Complaints"}
            </Text>

            {profile.role === "technician" ? (
              assignments.length === 0 ? (
                <EmptyState
                  title="No active assignments"
                  description="Assigned maintenance jobs for your account will appear here."
                />
              ) : (
                assignments
                  .slice(0, 5)
                  .map((a) =>
                    a.complaint ? (
                      <ComplaintCard
                        key={a.id}
                        complaint={a.complaint}
                        onPress={() =>
                          router.push(`/complaints/${a.complaintId}`)
                        }
                      />
                    ) : null
                  )
              )
            ) : recentComplaints.length === 0 ? (
              <EmptyState
                title="No complaints yet"
                description={
                  profile.role === "reporter"
                    ? "Submit your first maintenance complaint to start tracking resolution progress."
                    : "Complaints filed in your organization will appear here."
                }
                actionLabel={
                  profile.role === "reporter" ? "Report Complaint" : undefined
                }
                onAction={
                  profile.role === "reporter"
                    ? () => router.push("/(app)/(tabs)/report")
                    : undefined
                }
              />
            ) : (
              recentComplaints.map((c) => (
                <ComplaintCard
                  key={c.id}
                  complaint={c}
                  onPress={() => router.push(`/complaints/${c.id}`)}
                />
              ))
            )}
          </View>
        </>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  metricsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  metricCard: {
    flexGrow: 1,
    minWidth: "46%",
    borderRadius: Radii.lg,
    gap: 4,
  },
  metricValue: {
    fontSize: 28,
    fontWeight: "700",
    color: FixFlowPalette.charcoal,
  },
  metricLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: FixFlowPalette.charcoalMuted,
  },
  actionsCard: {
    gap: 12,
  },
  actionsStack: {
    gap: 10,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: FixFlowPalette.charcoal,
  },
  recentSection: {
    gap: 10,
  },
});
