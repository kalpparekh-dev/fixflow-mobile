import { Stack } from "expo-router";
import { FixFlowPalette } from "@/constants/theme";

export default function AuthLayout() {
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: FixFlowPalette.ivory },
        headerTintColor: FixFlowPalette.charcoal,
        headerShadowVisible: false,
        contentStyle: { backgroundColor: FixFlowPalette.ivory },
      }}
    >
      <Stack.Screen name="login" options={{ headerShown: false }} />
      <Stack.Screen name="signup" options={{ title: "Create Account" }} />
      <Stack.Screen
        name="forgot-password"
        options={{ title: "Forgot Password" }}
      />
      <Stack.Screen
        name="reset-password"
        options={{ title: "Reset Password" }}
      />
      <Stack.Screen
        name="verify-email"
        options={{ title: "Verify Email", headerBackVisible: false }}
      />
    </Stack>
  );
}
