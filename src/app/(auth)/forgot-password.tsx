import { useState } from "react";
import * as Linking from "expo-linking";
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
import { extractSafeErrorMessage, isValidEmail } from "@/lib/validation";

export default function ForgotPasswordScreen() {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  async function handleSendReset() {
    if (submitting) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    const cleanEmail = email.trim().toLowerCase();
    if (!isValidEmail(cleanEmail)) {
      setErrorMsg("Enter a valid email address.");
      return;
    }

    setSubmitting(true);
    try {
      const supabase = getSupabaseClient();
      const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
        redirectTo: Linking.createURL("/(auth)/reset-password"),
      });
      if (error) {
        setErrorMsg(extractSafeErrorMessage(error, "Unable to send reset email."));
        return;
      }
      setSuccessMsg(
        "If an account exists for that email, a password recovery link has been sent."
      );
    } catch (err) {
      setErrorMsg(extractSafeErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <ScreenContainer keyboardAware>
      <BrandHeader
        title="Forgot Password"
        subtitle="Request a secure password reset link via Supabase Auth."
      />

      {errorMsg ? <AlertBanner variant="error" message={errorMsg} /> : null}
      {successMsg ? <AlertBanner variant="success" message={successMsg} /> : null}

      <Card style={styles.card}>
        <FormField
          label="Email Address"
          value={email}
          onChangeText={setEmail}
          placeholder="you@organization.org"
          keyboardType="email-address"
          autoCapitalize="none"
          editable={!submitting}
        />

        <PrimaryButton
          label="Send Reset Link"
          onPress={handleSendReset}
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
