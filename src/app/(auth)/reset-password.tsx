import { useState } from "react";
import { router } from "expo-router";
import { StyleSheet } from "react-native";
import {
  AlertBanner,
  BrandHeader,
  Card,
  FormField,
  PrimaryButton,
} from "@/components/ui/fixflow-ui";
import { ScreenContainer } from "@/components/ui/screen-container";
import { Spacing } from "@/constants/theme";
import { getSupabaseClient } from "@/lib/supabase";
import { extractSafeErrorMessage } from "@/lib/validation";
import { useAuth } from "@/providers/auth-provider";

export default function ResetPasswordScreen() {
  const { refreshProfile, session } = useAuth();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  async function handleResetPassword() {
    if (submitting) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!session) {
      setErrorMsg(
        "Open the password reset link from your email first to authorize this recovery session."
      );
      return;
    }
    if (password.length < 8) {
      setErrorMsg("New password must be at least 8 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      const supabase = getSupabaseClient();
      const { error } = await supabase.auth.updateUser({ password });
      if (error) {
        setErrorMsg(extractSafeErrorMessage(error, "Unable to update password."));
        return;
      }
      setSuccessMsg("Password updated. Redirecting...");
      await refreshProfile();
      router.replace("/");
    } catch (err) {
      setErrorMsg(extractSafeErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <ScreenContainer keyboardAware>
      <BrandHeader
        title="Reset Password"
        subtitle="Set a new password for your FixFlow account."
      />

      {!session ? (
        <AlertBanner
          variant="info"
          message="Open the recovery link sent to your email on this device so FixFlow can verify your session before changing your password."
        />
      ) : null}
      {errorMsg ? <AlertBanner variant="error" message={errorMsg} /> : null}
      {successMsg ? <AlertBanner variant="success" message={successMsg} /> : null}

      <Card style={styles.card}>
        <FormField
          label="New Password"
          value={password}
          onChangeText={setPassword}
          placeholder="At least 8 characters"
          secureTextEntry
          autoCapitalize="none"
          editable={!submitting}
        />

        <FormField
          label="Confirm New Password"
          value={confirmPassword}
          onChangeText={setConfirmPassword}
          placeholder="Re-enter new password"
          secureTextEntry
          autoCapitalize="none"
          editable={!submitting}
        />

        <PrimaryButton
          label="Update Password"
          onPress={handleResetPassword}
          loading={submitting}
        />
      </Card>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.three,
  },
});
