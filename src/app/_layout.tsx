import { useEffect } from "react";
import {
  DefaultTheme,
  router,
  Stack,
  ThemeProvider,
  useSegments,
} from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { StyleSheet, Text, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AlertBanner, Card } from "@/components/ui/fixflow-ui";
import { FixFlowPalette, Spacing } from "@/constants/theme";
import { AuthProvider, useAuth } from "@/providers/auth-provider";

void SplashScreen.preventAutoHideAsync();

const FixFlowNavigationTheme = {
  ...DefaultTheme,
  dark: false,
  colors: {
    ...DefaultTheme.colors,
    primary: FixFlowPalette.charcoal,
    background: FixFlowPalette.ivory,
    card: FixFlowPalette.white,
    text: FixFlowPalette.charcoal,
    border: FixFlowPalette.lightGrey,
    notification: FixFlowPalette.sageDeep,
  },
};

function AuthNavigationGate() {
  const { status, configError } = useAuth();
  const segments = useSegments();

  useEffect(() => {
    if (status === "loading") return;
    void SplashScreen.hideAsync();
  }, [status]);

  useEffect(() => {
    if (status === "loading" || status === "config_error") return;

    const segs = segments as string[];
    const firstSegment = segs[0];
    const currentLeaf = segs[1];
    const inAuthGroup = firstSegment === "(auth)";
    const inOnboarding = firstSegment === "onboarding";
    const inAppGroup = firstSegment === "(app)";

    if (status === "unauthenticated") {
      if (!inAuthGroup) {
        router.replace("/(auth)/login");
      }
      return;
    }

    if (status === "email_unverified") {
      if (!(inAuthGroup && currentLeaf === "verify-email")) {
        router.replace("/(auth)/verify-email");
      }
      return;
    }

    if (status === "deactivated" || status === "needs_onboarding") {
      if (!inOnboarding) {
        router.replace("/onboarding");
      }
      return;
    }

    if (status === "ready") {
      const inPasswordRecovery =
        inAuthGroup && currentLeaf === "reset-password";
      if (!inAppGroup && !inPasswordRecovery) {
        router.replace("/(app)/(tabs)");
      }
    }
  }, [status, segments]);

  if (status === "config_error") {
    return (
      <View style={styles.configContainer}>
        <Card style={styles.configCard}>
          <Text style={styles.configTitle}>FixFlow Configuration Required</Text>
          <AlertBanner
            variant="error"
            message={
              configError ??
              "Missing EXPO_PUBLIC_SUPABASE_URL or EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY."
            }
          />
          <Text style={styles.configHelp}>
            Configure public Supabase environment variables in apps/mobile/.env.local before launching FixFlow. Never place secret/service-role keys in Expo client env files.
          </Text>
        </Card>
      </View>
    );
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: FixFlowPalette.ivory },
      }}
    >
      <Stack.Screen name="(auth)" />
      <Stack.Screen name="onboarding" />
      <Stack.Screen name="(app)" />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ThemeProvider value={FixFlowNavigationTheme}>
        <AuthProvider>
          <StatusBar style="dark" />
          <AuthNavigationGate />
        </AuthProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  configContainer: {
    flex: 1,
    backgroundColor: FixFlowPalette.ivory,
    justifyContent: "center",
    padding: Spacing.three,
  },
  configCard: {
    gap: Spacing.three,
  },
  configTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: FixFlowPalette.charcoal,
  },
  configHelp: {
    fontSize: 13,
    lineHeight: 20,
    color: FixFlowPalette.charcoalMuted,
  },
});
