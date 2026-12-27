import { useState } from "react";
import * as Linking from "expo-linking";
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

export default function SignupScreen() {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  async function handleSignup() {
    if (submitting) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    const cleanName = fullName.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (cleanName.length < 2 || cleanName.length > 120) {
      setErrorMsg("Enter your full name (2–120 characters).");
      return;
    }
    if (!isValidEmail(cleanEmail)) {
      setErrorMsg("Enter a valid email address.");
      return;
    }
    if (password.length < 8) {
      setErrorMsg("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      const supabase = getSupabaseClient();
      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          emailRedirectTo: Linking.createURL("/(auth)/login"),
          data: {
            full_name: cleanName,
          },
        },
      });

      if (error) {
        setErrorMsg(extractSafeErrorMessage(error, "Unable to create account."));
        return;
      }

      if (!data.session) {
        setSuccessMsg(
          "Account created. Please check your inbox and verify your email before signing in."
        );
      }
    } catch (err) {
      setErrorMsg(extractSafeErrorMessage(err, "Unable to create account."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <ScreenContainer keyboardAware>
      <BrandHeader
        title="Create Account"
        subtitle="Sign up with your email to join or create a FixFlow facility workspace."
      />

      {errorMsg ? <AlertBanner variant="error" message={errorMsg} /> : null}
      {successMsg ? <AlertBanner variant="success" message={successMsg} /> : null}

      <Card style={styles.formCard}>
        <FormField
          label="Full Name"
          value={fullName}
          onChangeText={setFullName}
          placeholder="Jordan Patel"
          autoComplete="name"
          editable={!submitting}
        />

        <FormField
          label="Work Email"
          value={email}
          onChangeText={setEmail}
          placeholder="jordan@organization.org"
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          editable={!submitting}
        />

        <FormField
          label="Password"
          value={password}
          onChangeText={setPassword}
          placeholder="At least 8 characters"
          secureTextEntry
          autoCapitalize="none"
          editable={!submitting}
        />

        <FormField
          label="Confirm Password"
          value={confirmPassword}
          onChangeText={setConfirmPassword}
          placeholder="Re-enter your password"
          secureTextEntry
          autoCapitalize="none"
          editable={!submitting}
        />

        <PrimaryButton
          label="Create Account"
          onPress={handleSignup}
          loading={submitting}
        />

        <View style={styles.footerRow}>
          <Text style={styles.footerMuted}>Already have an account? </Text>
          <Link href="/(auth)/login" asChild>
            <Text style={styles.linkText}>Sign in</Text>
          </Link>
        </View>
      </Card>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  formCard: {
    gap: Spacing.three,
  },
  footerRow: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 4,
  },
  footerMuted: {
    fontSize: 14,
    color: FixFlowPalette.charcoalMuted,
  },
  linkText: {
    fontSize: 14,
    fontWeight: "600",
    color: FixFlowPalette.sageDeep,
  },
});
