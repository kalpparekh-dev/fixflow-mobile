import { useState } from "react";
import { Link } from "expo-router";
import { StyleSheet, Text, View } from "react-native";
import {
  AlertBanner,
  BrandHeader,
  Card,
  FormField,
  PrimaryButton,
} from "@/components/ui/fixflow-ui";
import { ScreenContainer } from "@/components/ui/screen-container";
import { FixFlowPalette, Spacing } from "@/constants/theme";
import { getSupabaseClient } from "@/lib/supabase";
import { extractSafeErrorMessage, isValidEmail } from "@/lib/validation";
import { useAuth } from "@/providers/auth-provider";

export default function LoginScreen() {
  const { authError } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [needsVerificationEmail, setNeedsVerificationEmail] = useState(false);

  async function handleLogin() {
    if (submitting) return;
    setErrorMsg(null);
    setInfoMsg(null);
    setNeedsVerificationEmail(false);

    const trimmedEmail = email.trim().toLowerCase();
    if (!isValidEmail(trimmedEmail)) {
      setErrorMsg("Enter a valid email address.");
      return;
    }
    if (password.length < 6) {
      setErrorMsg("Password must be at least 6 characters.");
      return;
    }

    setSubmitting(true);
    try {
      const supabase = getSupabaseClient();
      const { error } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password,
      });

      if (error) {
        if (/email not confirmed/i.test(error.message)) {
          setNeedsVerificationEmail(true);
          setErrorMsg(
            "Please verify your email address before signing in."
          );
          return;
        }
        setErrorMsg(extractSafeErrorMessage(error, "Unable to sign in."));
      }
    } catch (err) {
      setErrorMsg(extractSafeErrorMessage(err, "Unable to sign in."));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResendConfirmation() {
    const trimmedEmail = email.trim().toLowerCase();
    if (!isValidEmail(trimmedEmail)) {
      setErrorMsg("Enter your email address first.");
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const supabase = getSupabaseClient();
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: trimmedEmail,
      });
      if (error) {
        setErrorMsg(extractSafeErrorMessage(error));
        return;
      }
      setInfoMsg("Verification email resent. Check your inbox.");
    } catch (err) {
      setErrorMsg(extractSafeErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <ScreenContainer keyboardAware>
      <View style={styles.topSpacer} />
      <BrandHeader
        title="Sign in to FixFlow"
        subtitle="Report it. Track it. Fix it."
      />

      {authError ? <AlertBanner variant="warning" message={authError} /> : null}
      {errorMsg ? <AlertBanner variant="error" message={errorMsg} /> : null}
      {infoMsg ? <AlertBanner variant="success" message={infoMsg} /> : null}

      <Card style={styles.formCard}>
        <FormField
          label="Work Email"
          value={email}
          onChangeText={setEmail}
          placeholder="you@organization.org"
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          editable={!submitting}
        />

        <FormField
          label="Password"
          value={password}
          onChangeText={setPassword}
          placeholder="Enter your password"
          secureTextEntry
          autoCapitalize="none"
          autoComplete="password"
          editable={!submitting}
        />

        <PrimaryButton
          label="Sign In"
          onPress={handleLogin}
          loading={submitting}
        />

        {needsVerificationEmail ? (
          <PrimaryButton
            label="Resend Verification Email"
            variant="sage"
            onPress={handleResendConfirmation}
            disabled={submitting}
          />
        ) : null}

        <View style={styles.linksRow}>
          <Link href="/(auth)/forgot-password" asChild>
            <Text style={styles.linkText}>Forgot password?</Text>
          </Link>
          <Link href="/(auth)/signup" asChild>
            <Text style={styles.linkText}>Create account</Text>
          </Link>
        </View>
      </Card>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  topSpacer: {
    height: Spacing.three,
  },
  formCard: {
    gap: Spacing.three,
  },
  linksRow: {
    marginTop: Spacing.one,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  linkText: {
    fontSize: 14,
    fontWeight: "600",
    color: FixFlowPalette.sageDeep,
    paddingVertical: 6,
  },
});
