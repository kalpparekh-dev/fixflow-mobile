import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import {
  BrandHeader,
  Card,
  PrimaryButton,
} from "@/components/ui/fixflow-ui";
import { ScreenContainer } from "@/components/ui/screen-container";
import { FixFlowPalette, Spacing } from "@/constants/theme";
import { API_BASE_URL, API_CONFIG_ERROR } from "@/lib/api-client";
import { useAuth } from "@/providers/auth-provider";

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

export default function ProfileScreen() {
  const { profile, organization, signOut } = useAuth();
  const [signingOut, setSigningOut] = useState(false);

  async function handleLogout() {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await signOut();
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <ScreenContainer>
      <BrandHeader
        title="Account & Workspace"
        subtitle="Signed-in identity and active organization membership"
      />

      <Card style={styles.card}>
        <Text style={styles.sectionTitle}>User Profile</Text>
        <InfoRow label="Name" value={profile?.fullName || "—"} />
        <InfoRow label="Email" value={profile?.email || "—"} />
        <InfoRow
          label="Role"
          value={profile?.role ? profile.role.toUpperCase() : "—"}
        />
        <InfoRow
          label="Status"
          value={profile?.isActive ? "Active" : "Inactive"}
        />
      </Card>

      <Card variant="cream" style={styles.card}>
        <Text style={styles.sectionTitle}>Organization</Text>
        <InfoRow label="Workspace" value={organization?.name || "—"} />
        <InfoRow label="Slug" value={organization?.slug || "—"} />
        <InfoRow
          label="Type"
          value={organization?.orgType?.replace(/_/g, " ") || "—"}
        />
      </Card>

      <Card style={styles.card}>
        <Text style={styles.sectionTitle}>Backend Connection</Text>
        <InfoRow label="Supabase Auth & RLS" value="Connected" />
        <InfoRow
          label="API Bridge Mode"
          value={
            API_CONFIG_ERROR
              ? "Invalid API URL Config"
              : API_BASE_URL
                ? "Web API (Bearer Token)"
                : "Standalone Direct-Supabase"
          }
        />
      </Card>

      <PrimaryButton
        label="Sign Out"
        variant="danger"
        loading={signingOut}
        onPress={() => void handleLogout()}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.two,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: FixFlowPalette.charcoal,
    marginBottom: 4,
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 6,
    borderTopWidth: 1,
    borderTopColor: FixFlowPalette.lightGrey,
    gap: 12,
  },
  rowLabel: {
    fontSize: 13,
    color: FixFlowPalette.charcoalMuted,
  },
  rowValue: {
    flexShrink: 1,
    textAlign: "right",
    fontSize: 14,
    fontWeight: "600",
    color: FixFlowPalette.charcoal,
  },
});
