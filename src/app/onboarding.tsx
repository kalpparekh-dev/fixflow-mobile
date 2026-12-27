import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import {
  AlertBanner,
  BrandHeader,
  Card,
  ChipOption,
  FormField,
  PrimaryButton,
} from "@/components/ui/fixflow-ui";
import { ScreenContainer } from "@/components/ui/screen-container";
import { FixFlowPalette, Spacing } from "@/constants/theme";
import {
  acceptOrganizationInvite,
  onboardOrganization,
} from "@/lib/fixflow-service";
import {
  extractSafeErrorMessage,
  FIELD_LIMITS,
  normalizeSlug,
  VALID_ORG_TYPES,
} from "@/lib/validation";
import { useAuth } from "@/providers/auth-provider";

export default function OnboardingScreen() {
  const { status, profile, refreshProfile, signOut } = useAuth();
  const [mode, setMode] = useState<"invite" | "create">("invite");
  const [inviteToken, setInviteToken] = useState("");
  const [orgName, setOrgName] = useState("");
  const [orgSlug, setOrgSlug] = useState("");
  const [orgType, setOrgType] = useState<string>("college");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (status === "deactivated") {
    return (
      <ScreenContainer>
        <BrandHeader
          title="Account Deactivated"
          subtitle="Access to your organization workspace is disabled."
        />
        <AlertBanner
          variant="error"
          message="Your FixFlow account has been deactivated by an organization administrator. Please contact your administrator to reactivate your account, or sign out to switch accounts."
        />
        <Card style={styles.card}>
          <Text style={styles.mutedText}>
            Signed in as {profile?.email ?? "active session"}
          </Text>
          <PrimaryButton
            label="Sign Out"
            variant="secondary"
            onPress={() => void signOut()}
          />
        </Card>
      </ScreenContainer>
    );
  }

  async function handleAcceptInvite() {
    if (submitting) return;
    setErrorMsg(null);

    const token = inviteToken.trim();
    if (
      token.length < FIELD_LIMITS.inviteTokenMin ||
      token.length > FIELD_LIMITS.inviteTokenMax
    ) {
      setErrorMsg("Enter a valid invitation token (at least 16 characters).");
      return;
    }

    setSubmitting(true);
    try {
      await acceptOrganizationInvite(token);
      await refreshProfile();
    } catch (err) {
      setErrorMsg(extractSafeErrorMessage(err, "Unable to accept invitation."));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCreateOrganization() {
    if (submitting) return;
    setErrorMsg(null);

    const cleanName = orgName.trim();
    const cleanSlug = normalizeSlug(orgSlug || cleanName);

    if (
      cleanName.length < FIELD_LIMITS.orgNameMin ||
      cleanName.length > FIELD_LIMITS.orgNameMax
    ) {
      setErrorMsg(
        `Organization name must be ${FIELD_LIMITS.orgNameMin}–${FIELD_LIMITS.orgNameMax} characters.`
      );
      return;
    }
    if (
      cleanSlug.length < FIELD_LIMITS.orgSlugMin ||
      cleanSlug.length > FIELD_LIMITS.orgSlugMax
    ) {
      setErrorMsg(
        `Organization slug must be ${FIELD_LIMITS.orgSlugMin}–${FIELD_LIMITS.orgSlugMax} characters.`
      );
      return;
    }

    setSubmitting(true);
    try {
      await onboardOrganization({
        name: cleanName,
        slug: cleanSlug,
        orgType,
      });
      await refreshProfile();
    } catch (err) {
      setErrorMsg(extractSafeErrorMessage(err, "Unable to create organization."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <ScreenContainer keyboardAware>
      <BrandHeader
        title="Organization Setup"
        subtitle="Join your team with an invitation token or launch a new FixFlow workspace."
      />

      <View style={styles.modeRow}>
        <ChipOption
          label="Join with Invite"
          selected={mode === "invite"}
          onPress={() => {
            setMode("invite");
            setErrorMsg(null);
          }}
        />
        <ChipOption
          label="Create Workspace"
          selected={mode === "create"}
          onPress={() => {
            setMode("create");
            setErrorMsg(null);
          }}
        />
      </View>

      {errorMsg ? <AlertBanner variant="error" message={errorMsg} /> : null}

      {mode === "invite" ? (
        <Card style={styles.card}>
          <FormField
            label="Invitation Token"
            value={inviteToken}
            onChangeText={setInviteToken}
            placeholder="Paste token from your invitation email"
            autoCapitalize="none"
            autoCorrect={false}
            editable={!submitting}
          />
          <PrimaryButton
            label="Join Organization"
            onPress={handleAcceptInvite}
            loading={submitting}
          />
        </Card>
      ) : (
        <Card style={styles.card}>
          <FormField
            label="Organization Name"
            value={orgName}
            onChangeText={(text) => {
              setOrgName(text);
              if (!orgSlug) {
                setOrgSlug(normalizeSlug(text));
              }
            }}
            placeholder="Greenfield Campus"
            editable={!submitting}
          />

          <FormField
            label="Workspace Slug"
            value={orgSlug}
            onChangeText={(text) => setOrgSlug(normalizeSlug(text))}
            placeholder="greenfield-campus"
            autoCapitalize="none"
            editable={!submitting}
            helper="Lowercase letters, numbers, and hyphens."
          />

          <View style={styles.typeGroup}>
            <Text style={styles.typeLabel}>Facility Type</Text>
            <View style={styles.chipWrap}>
              {VALID_ORG_TYPES.map((item) => (
                <ChipOption
                  key={item.value}
                  label={item.label}
                  selected={orgType === item.value}
                  onPress={() => setOrgType(item.value)}
                />
              ))}
            </View>
          </View>

          <PrimaryButton
            label="Create Organization"
            onPress={handleCreateOrganization}
            loading={submitting}
          />
        </Card>
      )}

      <PrimaryButton
        label="Sign Out"
        variant="secondary"
        onPress={() => void signOut()}
        disabled={submitting}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  modeRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  card: {
    gap: Spacing.three,
  },
  mutedText: {
    fontSize: 13,
    color: FixFlowPalette.charcoalMuted,
  },
  typeGroup: {
    gap: 8,
  },
  typeLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: FixFlowPalette.charcoal,
  },
  chipWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
});
