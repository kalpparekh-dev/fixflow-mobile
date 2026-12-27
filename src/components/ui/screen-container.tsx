import type { ReactNode } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
  type ScrollViewProps,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  FixFlowPalette,
  MaxContentWidth,
  Spacing,
} from "@/constants/theme";

interface ScreenContainerProps {
  children: ReactNode;
  scrollable?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
  keyboardAware?: boolean;
  bottomPadding?: number;
  scrollProps?: Omit<ScrollViewProps, "refreshControl">;
}

export function ScreenContainer({
  children,
  scrollable = true,
  refreshing = false,
  onRefresh,
  keyboardAware = false,
  bottomPadding = Spacing.four,
  scrollProps,
}: ScreenContainerProps) {
  const inner = scrollable ? (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      refreshControl={
        onRefresh ? (
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={FixFlowPalette.sageDeep}
            colors={[FixFlowPalette.sageDeep]}
          />
        ) : undefined
      }
      contentContainerStyle={[
        styles.scrollContent,
        { paddingBottom: bottomPadding },
      ]}
      {...scrollProps}
    >
      <View style={styles.maxWidthInner}>{children}</View>
    </ScrollView>
  ) : (
    <View style={[styles.nonScrollInner, { paddingBottom: bottomPadding }]}>
      <View style={styles.maxWidthInner}>{children}</View>
    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
      {keyboardAware ? (
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          keyboardVerticalOffset={Platform.OS === "ios" ? 12 : 20}
        >
          {inner}
        </KeyboardAvoidingView>
      ) : (
        inner
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: FixFlowPalette.ivory,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.three,
    alignItems: "center",
  },
  nonScrollInner: {
    flex: 1,
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.three,
    alignItems: "center",
  },
  maxWidthInner: {
    width: "100%",
    maxWidth: MaxContentWidth,
    gap: Spacing.three,
  },
});
