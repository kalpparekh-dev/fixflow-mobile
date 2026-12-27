import { Stack } from "expo-router";
import { LoadingState } from "@/components/ui/fixflow-ui";
import { FixFlowPalette } from "@/constants/theme";
import { useAuth } from "@/providers/auth-provider";

export default function AppLayout() {
  const { status } = useAuth();

  if (status !== "ready") {
    return <LoadingState message="Verifying workspace session..." />;
  }

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: FixFlowPalette.ivory },
        headerTintColor: FixFlowPalette.charcoal,
        headerShadowVisible: false,
        contentStyle: { backgroundColor: FixFlowPalette.ivory },
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen
        name="complaints/[id]"
        options={{ title: "Complaint Details" }}
      />
    </Stack>
  );
}
