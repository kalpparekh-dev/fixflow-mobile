import { useState } from "react";
import { StyleSheet, Text } from "react-native";
import {
  AlertBanner,
  BrandHeader,
  Card,
  PrimaryButton,
} from "@/components/ui/fixflow-ui";
import { ScreenContainer } from "@/components/ui/screen-container";
import { FixFlowPalette, Spacing } from "@/constants/theme";
import { getSupabaseClient } from "@/lib/supabase";
import { extractSafeErrorMessage } from "@/lib/validation";
import { useAuth } from "@/providers/auth-provider";

export default function VerifyEmailScreen() {
  const { user, refreshProfile, signOut } = useAuth();
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  async function handleResend() {
    if (!user?.email || busy) return;
    setBusy(true);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      const supabase = getSupabaseClient();
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: user.email,
      });
      if (error) {
        setErrorMsg(extractSafeErrorMessage(error));
        return;
      }
      setInfoMsg(`Verification email sent to ${user.email}.`);
    } catch (err) {
      setErrorMsg(extractSafeErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleRefreshStatus() {
    if (busy) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const supabase = getSupabaseClient();
      await supabase.auth.refreshSession();
      await refreshProfile();
    } catch (err) {
      setErrorMsg(extractSafeErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScreenContainer>
      <BrandHeader
        title="Verify Your Email"
        subtitle="Confirm your email address before entering your organization workspace."
      />

      {errorMsg ? <AlertBanner variant="error" message={errorMsg} /> : null}
      {infoMsg ? <AlertBanner variant="success" message={infoMsg} /> : null}

      <Card style={styles.card}>
        <Text style={styles.bodyText}>
          We sent a verification link to{" "}
          <Text style={styles.emailText}>{user?.email ?? "your email"}</Text>.
          Tap the link in your inbox, then check your verification status below.
        </Text>

        <PrimaryButton
          label="I Have Verified My Email"
          onPress={handleRefreshStatus}
          loading={busy}
        />

        <PrimaryButton
          label="Resend Verification Email"
          variant="sage"
          onPress={handleResend}
          disabled={busy}
        />

        <PrimaryButton
          label="Sign Out"
          variant="secondary"
          onPress={() => void signOut()}
          disabled={busy}
        />
      </Card>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.three,
  },
  bodyText: {
    fontSize: 14,
    lineHeight: 21,
    color: FixFlowPalette.charcoalMuted,
  },
  emailText: {
    fontWeight: "700",
    color: FixFlowPalette.charcoal,
  },
});
