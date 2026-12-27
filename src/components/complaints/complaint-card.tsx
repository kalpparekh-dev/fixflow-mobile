import { Pressable, StyleSheet, Text, View } from "react-native";
import { FixFlowPalette, Radii, Spacing } from "@/constants/theme";
import { PriorityBadge, StatusBadge } from "@/components/ui/fixflow-ui";
import type { ComplaintSummary } from "@/lib/fixflow-service";
import { formatShortDate } from "@/lib/validation";

export function ComplaintCard({
  complaint,
  onPress,
}: {
  complaint: ComplaintSummary;
  onPress: () => void;
}) {
  const isOverdue = complaint.isOverdue;

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
    >
      <View style={styles.topRow}>
        <View style={styles.codeRow}>
          <Text style={styles.ticketCode}>{complaint.ticketCode}</Text>
          {isOverdue ? (
            <View style={styles.overduePill}>
              <Text style={styles.overdueText}>OVERDUE</Text>
            </View>
          ) : null}
        </View>
        <View style={styles.badgeRow}>
          <PriorityBadge priority={complaint.priority} />
          <StatusBadge status={complaint.status} />
        </View>
      </View>

      <Text style={styles.title} numberOfLines={2}>
        {complaint.title}
      </Text>

      <Text style={styles.metaText} numberOfLines={1}>
        {complaint.category.replace(/_/g, " ")}
        {complaint.departmentName ? ` · ${complaint.departmentName}` : ""}
        {complaint.locationLabel ? ` · ${complaint.locationLabel}` : ""}
      </Text>

      <View style={styles.bottomRow}>
        <Text style={styles.dateText}>
          Created {formatShortDate(complaint.createdAt)}
        </Text>
        <Text style={styles.chevron}>View details →</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: FixFlowPalette.white,
    borderRadius: Radii.xl,
    borderWidth: 1,
    borderColor: FixFlowPalette.lightGrey,
    padding: Spacing.three,
    gap: 8,
    shadowColor: FixFlowPalette.charcoal,
    shadowOpacity: 0.04,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 1,
  },
  cardPressed: {
    opacity: 0.88,
    borderColor: FixFlowPalette.sage,
  },
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
  },
  codeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  ticketCode: {
    fontSize: 12,
    fontWeight: "700",
    color: FixFlowPalette.charcoalMuted,
    fontFamily: "monospace",
  },
  overduePill: {
    backgroundColor: FixFlowPalette.dangerBg,
    borderColor: FixFlowPalette.dangerBorder,
    borderWidth: 1,
    borderRadius: Radii.pill,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  overdueText: {
    fontSize: 10,
    fontWeight: "700",
    color: FixFlowPalette.dangerText,
  },
  badgeRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  title: {
    fontSize: 16,
    fontWeight: "700",
    lineHeight: 22,
    color: FixFlowPalette.charcoal,
  },
  metaText: {
    fontSize: 13,
    color: FixFlowPalette.charcoalMuted,
    textTransform: "capitalize",
  },
  bottomRow: {
    marginTop: 4,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  dateText: {
    fontSize: 12,
    color: FixFlowPalette.charcoalSubtle,
  },
  chevron: {
    fontSize: 12,
    fontWeight: "600",
    color: FixFlowPalette.sageDeep,
  },
});
