import { useCallback, useEffect, useState } from "react";
import { router } from "expo-router";
import { StyleSheet, Text, View } from "react-native";
import { ComplaintCard } from "@/components/complaints/complaint-card";
import {
  AlertBanner,
  BrandHeader,
  Card,
  ChipOption,
  EmptyState,
  LoadingState,
  PrimaryButton,
  StatusBadge,
} from "@/components/ui/fixflow-ui";
import { ScreenContainer } from "@/components/ui/screen-container";
import { FixFlowPalette, Spacing } from "@/constants/theme";
import {
  fetchTechnicianAssignments,
  respondToAssignmentAction,
  type TechnicianAssignmentSummary,
} from "@/lib/fixflow-service";
import { extractSafeErrorMessage, formatShortDateTime } from "@/lib/validation";
import { useAuth } from "@/providers/auth-provider";

export default function TechnicianTasksScreen() {
  const { profile, user } = useAuth();
  const [filter, setFilter] = useState<"all" | "pending" | "accepted">("all");
  const [tasks, setTasks] = useState<TechnicianAssignmentSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const orgId = profile?.organizationId;
  const userId = user?.id;

  const loadTasks = useCallback(
    async (isRefresh = false) => {
      if (!orgId || !userId) return;
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setErrorMsg(null);
      try {
        const rows = await fetchTechnicianAssignments({
          organizationId: orgId,
          technicianId: userId,
        });
        setTasks(rows);
      } catch (err) {
        setErrorMsg(extractSafeErrorMessage(err, "Unable to load assignments."));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [orgId, userId]
  );

  useEffect(() => {
    void Promise.resolve().then(() => loadTasks());
  }, [loadTasks]);

  if (profile?.role !== "technician") {
    return (
      <ScreenContainer>
        <BrandHeader
          title="Technician Tasks"
          subtitle="This screen is restricted to organization technicians."
        />
        <EmptyState
          title="Role Restricted"
          description="Only assigned technicians manage task offers and repair updates here."
          actionLabel="Return Home"
          onAction={() => router.replace("/(app)/(tabs)")}
        />
      </ScreenContainer>
    );
  }

  async function handleRespond(
    assignmentId: string,
    decision: "accept" | "decline"
  ) {
    if (busyId) return;
    setBusyId(assignmentId);
    setErrorMsg(null);
    try {
      await respondToAssignmentAction({ assignmentId, decision });
      await loadTasks(true);
    } catch (err) {
      setErrorMsg(
        extractSafeErrorMessage(err, "Unable to respond to assignment.")
      );
    } finally {
      setBusyId(null);
    }
  }

  const isAcceptedOrInProgress = (status: string) =>
    status === "accepted" || status === "in_progress";

  const visibleTasks = tasks.filter((t) =>
    filter === "all"
      ? true
      : filter === "accepted"
        ? isAcceptedOrInProgress(t.status)
        : t.status === filter
  );

  return (
    <ScreenContainer
      refreshing={refreshing}
      onRefresh={() => void loadTasks(true)}
    >
      <BrandHeader
        title="Assigned Tasks"
        subtitle="Accept new assignments and track active maintenance work."
      />

      <View style={styles.filterRow}>
        <ChipOption
          label={`All (${tasks.length})`}
          selected={filter === "all"}
          onPress={() => setFilter("all")}
        />
        <ChipOption
          label={`Pending (${tasks.filter((t) => t.status === "pending").length})`}
          selected={filter === "pending"}
          onPress={() => setFilter("pending")}
        />
        <ChipOption
          label={`Accepted (${tasks.filter((t) => isAcceptedOrInProgress(t.status)).length})`}
          selected={filter === "accepted"}
          onPress={() => setFilter("accepted")}
        />
      </View>

      {errorMsg ? <AlertBanner variant="error" message={errorMsg} /> : null}

      {loading ? (
        <LoadingState message="Loading assigned tasks..." />
      ) : visibleTasks.length === 0 ? (
        <EmptyState
          title="No tasks in this queue"
          description="New maintenance assignments from your administrator will appear here."
        />
      ) : (
        <View style={styles.stack}>
          {visibleTasks.map((task) => (
            <Card key={task.id} style={styles.taskWrapper}>
              <View style={styles.taskHeader}>
                <StatusBadge status={task.status} />
                <Text style={styles.timeText}>
                  Assigned {formatShortDateTime(task.createdAt)}
                </Text>
              </View>

              {task.notes ? (
                <Text style={styles.notesText}>Note: {task.notes}</Text>
              ) : null}

              {task.complaint ? (
                <ComplaintCard
                  complaint={task.complaint}
                  onPress={() => router.push(`/complaints/${task.complaintId}`)}
                />
              ) : null}

              {task.status === "pending" ? (
                <View style={styles.actionRow}>
                  <PrimaryButton
                    label="Accept Task"
                    loading={busyId === task.id}
                    disabled={Boolean(busyId)}
                    onPress={() => void handleRespond(task.id, "accept")}
                    style={styles.flexBtn}
                  />
                  <PrimaryButton
                    label="Decline"
                    variant="danger"
                    disabled={Boolean(busyId)}
                    onPress={() => void handleRespond(task.id, "decline")}
                    style={styles.flexBtn}
                  />
                </View>
              ) : (
                <PrimaryButton
                  label="Update Progress & Upload Evidence"
                  variant="sage"
                  onPress={() => router.push(`/complaints/${task.complaintId}`)}
                />
              )}
            </Card>
          ))}
        </View>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  filterRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  stack: {
    gap: Spacing.three,
  },
  taskWrapper: {
    gap: 10,
  },
  taskHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
  },
  timeText: {
    fontSize: 12,
    color: FixFlowPalette.charcoalSubtle,
  },
  notesText: {
    fontSize: 13,
    color: FixFlowPalette.charcoalMuted,
  },
  actionRow: {
    flexDirection: "row",
    gap: 10,
  },
  flexBtn: {
    flex: 1,
  },
});
