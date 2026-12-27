import { useCallback, useEffect, useState } from "react";
import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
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
  fetchNotificationsList,
  markAllNotificationsReadAction,
  markNotificationReadAction,
  type NotificationItem,
} from "@/lib/fixflow-service";
import { extractSafeErrorMessage, formatShortDateTime } from "@/lib/validation";
import { useAuth } from "@/providers/auth-provider";

export default function NotificationsScreen() {
  const { profile, user } = useAuth();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const orgId = profile?.organizationId;
  const userId = user?.id;

  const loadNotifications = useCallback(
    async (isRefresh = false) => {
      if (!orgId || !userId) return;
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setErrorMsg(null);
      try {
        const res = await fetchNotificationsList({
          organizationId: orgId,
          userId,
        });
        setItems(res.notifications);
        setUnreadCount(res.unreadCount);
      } catch (err) {
        setErrorMsg(
          extractSafeErrorMessage(err, "Unable to load notifications.")
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [orgId, userId]
  );

  useEffect(() => {
    void Promise.resolve().then(() => loadNotifications());
  }, [loadNotifications]);

  async function handleTapNotification(item: NotificationItem) {
    if (!profile?.organizationId || !user?.id) return;
    if (!item.isRead) {
      setItems((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n))
      );
      setUnreadCount((c) => Math.max(0, c - 1));
      try {
        await markNotificationReadAction({
          notificationId: item.id,
          organizationId: profile.organizationId,
          userId: user.id,
        });
      } catch {
        // Optimistic update degrades gracefully; next refresh syncs server state
      }
    }

    if (item.complaintId) {
      router.push(`/complaints/${item.complaintId}`);
    }
  }

  async function handleMarkAllRead() {
    if (!profile?.organizationId || !user?.id || markingAll || unreadCount === 0)
      return;
    setMarkingAll(true);
    setErrorMsg(null);
    try {
      await markAllNotificationsReadAction({
        organizationId: profile.organizationId,
        userId: user.id,
      });
      setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch (err) {
      setErrorMsg(extractSafeErrorMessage(err));
    } finally {
      setMarkingAll(false);
    }
  }

  return (
    <ScreenContainer
      refreshing={refreshing}
      onRefresh={() => void loadNotifications(true)}
    >
      <BrandHeader
        title="Notifications"
        subtitle={
          unreadCount > 0
            ? `${unreadCount} unread updates`
            : "All notifications caught up"
        }
      />

      {unreadCount > 0 ? (
        <PrimaryButton
          label="Mark All as Read"
          variant="sage"
          loading={markingAll}
          onPress={() => void handleMarkAllRead()}
        />
      ) : null}

      {errorMsg ? <AlertBanner variant="error" message={errorMsg} /> : null}

      {loading ? (
        <LoadingState message="Loading notifications..." />
      ) : items.length === 0 ? (
        <EmptyState
          title="No notifications yet"
          description="Status updates, assignment alerts, and verification reminders will show here."
        />
      ) : (
        <View style={styles.stack}>
          {items.map((item) => (
            <Pressable
              key={item.id}
              onPress={() => void handleTapNotification(item)}
            >
              <Card
                variant={item.isRead ? "white" : "mint"}
                style={styles.notifCard}
              >
                <View style={styles.topRow}>
                  <Text style={styles.title}>{item.title}</Text>
                  {!item.isRead ? <View style={styles.unreadDot} /> : null}
                </View>
                <Text style={styles.body}>{item.body}</Text>
                <View style={styles.bottomRow}>
                  <Text style={styles.time}>
                    {formatShortDateTime(item.createdAt)}
                  </Text>
                  {item.complaintId ? (
                    <Text style={styles.openHint}>Open ticket →</Text>
                  ) : null}
                </View>
              </Card>
            </Pressable>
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
  notifCard: {
    gap: 6,
  },
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 10,
  },
  title: {
    flex: 1,
    fontSize: 15,
    fontWeight: "700",
    color: FixFlowPalette.charcoal,
  },
  unreadDot: {
    width: 10,
    height: 10,
    borderRadius: Radii.pill,
    backgroundColor: FixFlowPalette.sageDeep,
  },
  body: {
    fontSize: 14,
    lineHeight: 20,
    color: FixFlowPalette.charcoalMuted,
  },
  bottomRow: {
    marginTop: 4,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  time: {
    fontSize: 12,
    color: FixFlowPalette.charcoalSubtle,
  },
  openHint: {
    fontSize: 12,
    fontWeight: "600",
    color: FixFlowPalette.sageDeep,
  },
});
