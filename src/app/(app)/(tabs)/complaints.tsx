import { useCallback, useEffect, useState } from "react";
import { router } from "expo-router";
import { StyleSheet, Text, TextInput, View } from "react-native";
import { ComplaintCard } from "@/components/complaints/complaint-card";
import {
  AlertBanner,
  BrandHeader,
  ChipOption,
  EmptyState,
  LoadingState,
  PrimaryButton,
} from "@/components/ui/fixflow-ui";
import { ScreenContainer } from "@/components/ui/screen-container";
import { FixFlowPalette, Radii, Spacing } from "@/constants/theme";
import {
  fetchComplaintsPage,
  type ComplaintSummary,
} from "@/lib/fixflow-service";
import { extractSafeErrorMessage, VALID_PRIORITIES } from "@/lib/validation";
import { useAuth } from "@/providers/auth-provider";

const STATUS_FILTERS = [
  { value: "", label: "All" },
  { value: "open", label: "Open" },
  { value: "assigned", label: "Assigned" },
  { value: "in_progress", label: "In Progress" },
  { value: "awaiting_confirmation", label: "Verify" },
  { value: "resolved", label: "Resolved" },
  { value: "closed", label: "Closed" },
  { value: "reopened", label: "Reopened" },
] as const;

const PAGE_SIZE = 15;

export default function ComplaintsListScreen() {
  const { profile, user } = useAuth();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [items, setItems] = useState<ComplaintSummary[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const orgId = profile?.organizationId;
  const role = profile?.role;
  const userId = user?.id;

  const loadComplaints = useCallback(
    async (opts: { offset?: number; append?: boolean; refresh?: boolean } = {}) => {
      if (!orgId || !role || !userId) return;
      const offset = opts.offset ?? 0;

      if (opts.refresh) setRefreshing(true);
      else if (opts.append) setLoadingMore(true);
      else setLoading(true);

      setErrorMsg(null);
      try {
        const res = await fetchComplaintsPage({
          organizationId: orgId,
          role,
          userId,
          search,
          status: statusFilter || undefined,
          priority: priorityFilter || undefined,
          offset,
          limit: PAGE_SIZE,
        });
        setItems((prev) =>
          opts.append ? [...prev, ...res.complaints] : res.complaints
        );
        setTotal(res.total);
      } catch (err) {
        setErrorMsg(
          extractSafeErrorMessage(err, "Unable to fetch complaints.")
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
        setLoadingMore(false);
      }
    },
    [orgId, role, userId, search, statusFilter, priorityFilter]
  );

  useEffect(() => {
    void Promise.resolve().then(() => loadComplaints());
  }, [loadComplaints]);

  if (profile?.role === "technician") {
    return (
      <ScreenContainer>
        <BrandHeader
          title="Technician Workspace"
          subtitle="Use Assigned Tasks to view and progress your maintenance assignments."
        />
        <EmptyState
          title="Go to Tasks"
          description="Technicians view and update assigned complaints on the Tasks tab."
          actionLabel="Open Tasks"
          onAction={() => router.replace("/(app)/(tabs)/tasks")}
        />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer
      refreshing={refreshing}
      onRefresh={() => void loadComplaints({ refresh: true })}
    >
      <BrandHeader
        title={profile?.role === "admin" ? "All Complaints" : "My Complaints"}
        subtitle={`${total} ${total === 1 ? "ticket" : "tickets"} matching current filters`}
      />

      <TextInput
        value={search}
        onChangeText={setSearch}
        placeholder="Search by ticket code (FF-0001) or title..."
        placeholderTextColor={FixFlowPalette.charcoalSubtle}
        style={styles.searchInput}
        returnKeyType="search"
      />

      <View style={styles.filterGroup}>
        <Text style={styles.filterLabel}>Status</Text>
        <View style={styles.chipWrap}>
          {STATUS_FILTERS.map((s) => (
            <ChipOption
              key={s.value || "all"}
              label={s.label}
              selected={statusFilter === s.value}
              onPress={() => setStatusFilter(s.value)}
            />
          ))}
        </View>
      </View>

      <View style={styles.filterGroup}>
        <Text style={styles.filterLabel}>Priority</Text>
        <View style={styles.chipWrap}>
          <ChipOption
            label="All"
            selected={priorityFilter === ""}
            onPress={() => setPriorityFilter("")}
          />
          {VALID_PRIORITIES.map((p) => (
            <ChipOption
              key={p.value}
              label={p.label}
              selected={priorityFilter === p.value}
              onPress={() => setPriorityFilter(p.value)}
            />
          ))}
        </View>
      </View>

      {errorMsg ? <AlertBanner variant="error" message={errorMsg} /> : null}

      {loading ? (
        <LoadingState message="Loading complaints..." />
      ) : items.length === 0 ? (
        <EmptyState
          title="No matching complaints"
          description="Try clearing filters or report a new issue."
          actionLabel={profile?.role === "reporter" ? "Report Issue" : undefined}
          onAction={
            profile?.role === "reporter"
              ? () => router.push("/(app)/(tabs)/report")
              : undefined
          }
        />
      ) : (
        <View style={styles.listStack}>
          {items.map((c) => (
            <ComplaintCard
              key={c.id}
              complaint={c}
              onPress={() => router.push(`/complaints/${c.id}`)}
            />
          ))}

          {items.length < total ? (
            <PrimaryButton
              label={`Load More (${items.length}/${total})`}
              variant="secondary"
              loading={loadingMore}
              onPress={() =>
                void loadComplaints({ offset: items.length, append: true })
              }
            />
          ) : null}
        </View>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  searchInput: {
    minHeight: 48,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: FixFlowPalette.borderStrong,
    backgroundColor: FixFlowPalette.white,
    paddingHorizontal: 14,
    fontSize: 15,
    color: FixFlowPalette.charcoal,
  },
  filterGroup: {
    gap: 6,
  },
  filterLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: FixFlowPalette.charcoalMuted,
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
  chipWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  listStack: {
    gap: Spacing.two + 4,
  },
});
