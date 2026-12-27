import type { ReactNode } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type PressableProps,
  type TextInputProps,
  type ViewStyle,
} from "react-native";
import {
  FixFlowPalette,
  PRIORITY_COLORS,
  Radii,
  Spacing,
  STATUS_COLORS,
} from "@/constants/theme";

export function BrandHeader({
  title,
  subtitle,
  rightSlot,
}: {
  title: string;
  subtitle?: string;
  rightSlot?: ReactNode;
}) {
  return (
    <View style={styles.brandHeader}>
      <View style={styles.brandTitleGroup}>
        <Text style={styles.brandWordmark}>FIXFLOW</Text>
        <Text style={styles.pageTitle}>{title}</Text>
        {subtitle ? <Text style={styles.pageSubtitle}>{subtitle}</Text> : null}
      </View>
      {rightSlot}
    </View>
  );
}

export function Card({
  children,
  style,
  variant = "white",
}: {
  children: ReactNode;
  style?: ViewStyle;
  variant?: "white" | "cream" | "mint";
}) {
  const bg =
    variant === "cream"
      ? FixFlowPalette.cream
      : variant === "mint"
        ? FixFlowPalette.paleMint
        : FixFlowPalette.white;
  const borderColor =
    variant === "mint" ? FixFlowPalette.sage : FixFlowPalette.lightGrey;

  return (
    <View style={[styles.card, { backgroundColor: bg, borderColor }, style]}>
      {children}
    </View>
  );
}

export function AlertBanner({
  variant,
  message,
}: {
  variant: "error" | "success" | "info" | "warning";
  message: string;
}) {
  const palette =
    variant === "error"
      ? {
          bg: FixFlowPalette.dangerBg,
          border: FixFlowPalette.dangerBorder,
          text: FixFlowPalette.dangerText,
        }
      : variant === "success"
        ? {
            bg: FixFlowPalette.paleMint,
            border: FixFlowPalette.sage,
            text: FixFlowPalette.charcoal,
          }
        : variant === "warning"
          ? {
              bg: FixFlowPalette.warningBg,
              border: FixFlowPalette.warningBorder,
              text: FixFlowPalette.warningText,
            }
          : {
              bg: FixFlowPalette.cream,
              border: FixFlowPalette.borderStrong,
              text: FixFlowPalette.charcoal,
            };

  return (
    <View
      accessibilityRole="alert"
      style={[
        styles.alertBanner,
        { backgroundColor: palette.bg, borderColor: palette.border },
      ]}
    >
      <Text style={[styles.alertText, { color: palette.text }]}>{message}</Text>
    </View>
  );
}

export function PrimaryButton({
  label,
  onPress,
  loading = false,
  disabled = false,
  variant = "primary",
  style,
}: {
  label: string;
  onPress: PressableProps["onPress"];
  loading?: boolean;
  disabled?: boolean;
  variant?: "primary" | "secondary" | "danger" | "sage";
  style?: ViewStyle;
}) {
  const isDisabled = disabled || loading;
  const bg =
    variant === "secondary"
      ? FixFlowPalette.white
      : variant === "danger"
        ? FixFlowPalette.dangerBg
        : variant === "sage"
          ? FixFlowPalette.paleMint
          : FixFlowPalette.charcoal;
  const borderColor =
    variant === "secondary"
      ? FixFlowPalette.borderStrong
      : variant === "danger"
        ? FixFlowPalette.dangerBorder
        : variant === "sage"
          ? FixFlowPalette.sage
          : FixFlowPalette.charcoal;
  const textColor =
    variant === "primary"
      ? FixFlowPalette.white
      : variant === "danger"
        ? FixFlowPalette.dangerText
        : FixFlowPalette.charcoal;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: bg, borderColor },
        isDisabled && styles.buttonDisabled,
        pressed && !isDisabled && styles.buttonPressed,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={textColor} />
      ) : (
        <Text style={[styles.buttonText, { color: textColor }]}>{label}</Text>
      )}
    </Pressable>
  );
}

export function FormField({
  label,
  helper,
  error,
  multiline,
  style,
  ...inputProps
}: TextInputProps & {
  label: string;
  helper?: string;
  error?: string | null;
}) {
  return (
    <View style={styles.fieldGroup}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        placeholderTextColor={FixFlowPalette.charcoalSubtle}
        multiline={multiline}
        textAlignVertical={multiline ? "top" : "center"}
        style={[
          styles.input,
          multiline && styles.inputMultiline,
          error ? styles.inputError : null,
          style,
        ]}
        {...inputProps}
      />
      {error ? (
        <Text style={styles.fieldError}>{error}</Text>
      ) : helper ? (
        <Text style={styles.fieldHelper}>{helper}</Text>
      ) : null}
    </View>
  );
}

export function ChipOption({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[
        styles.chip,
        selected ? styles.chipSelected : styles.chipUnselected,
      ]}
    >
      <Text
        style={[
          styles.chipText,
          selected ? styles.chipTextSelected : styles.chipTextUnselected,
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const token = STATUS_COLORS[status] ?? {
    bg: FixFlowPalette.lightGrey,
    border: FixFlowPalette.borderStrong,
    text: FixFlowPalette.charcoalMuted,
    label: status.replace(/_/g, " "),
  };

  return (
    <View
      style={[
        styles.badge,
        { backgroundColor: token.bg, borderColor: token.border },
      ]}
    >
      <Text style={[styles.badgeText, { color: token.text }]}>{token.label}</Text>
    </View>
  );
}

export function PriorityBadge({ priority }: { priority: string }) {
  const token = PRIORITY_COLORS[priority] ?? {
    bg: FixFlowPalette.cream,
    border: FixFlowPalette.borderStrong,
    text: FixFlowPalette.charcoal,
    label: priority,
  };

  return (
    <View
      style={[
        styles.badge,
        { backgroundColor: token.bg, borderColor: token.border },
      ]}
    >
      <Text style={[styles.badgeText, { color: token.text }]}>{token.label}</Text>
    </View>
  );
}

export function LoadingState({ message = "Loading..." }: { message?: string }) {
  return (
    <View style={styles.centerState}>
      <ActivityIndicator size="large" color={FixFlowPalette.sageDeep} />
      <Text style={styles.centerStateText}>{message}</Text>
    </View>
  );
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <Card style={styles.emptyCard}>
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyDescription}>{description}</Text>
      {actionLabel && onAction ? (
        <PrimaryButton
          label={actionLabel}
          onPress={onAction}
          variant="sage"
          style={styles.emptyAction}
        />
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  brandHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: Spacing.two,
    marginBottom: Spacing.three,
  },
  brandTitleGroup: {
    flex: 1,
  },
  brandWordmark: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.5,
    color: FixFlowPalette.sageDeep,
    marginBottom: 4,
  },
  pageTitle: {
    fontSize: 26,
    fontWeight: "700",
    lineHeight: 32,
    color: FixFlowPalette.charcoal,
  },
  pageSubtitle: {
    marginTop: 4,
    fontSize: 14,
    lineHeight: 20,
    color: FixFlowPalette.charcoalMuted,
  },
  card: {
    borderRadius: Radii.xl,
    borderWidth: 1,
    padding: Spacing.three,
    shadowColor: FixFlowPalette.charcoal,
    shadowOpacity: 0.04,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 1,
  },
  alertBanner: {
    borderRadius: Radii.md,
    borderWidth: 1,
    paddingHorizontal: Spacing.three,
    paddingVertical: 12,
  },
  alertText: {
    fontSize: 13,
    lineHeight: 19,
    fontWeight: "500",
  },
  button: {
    minHeight: 48,
    borderRadius: Radii.pill,
    borderWidth: 1,
    paddingHorizontal: Spacing.four,
    paddingVertical: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonDisabled: {
    opacity: 0.55,
  },
  buttonPressed: {
    opacity: 0.85,
  },
  buttonText: {
    fontSize: 15,
    fontWeight: "600",
  },
  fieldGroup: {
    gap: 6,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: FixFlowPalette.charcoal,
  },
  input: {
    minHeight: 48,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: FixFlowPalette.borderStrong,
    backgroundColor: FixFlowPalette.white,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 15,
    color: FixFlowPalette.charcoal,
  },
  inputMultiline: {
    minHeight: 112,
    paddingTop: 12,
  },
  inputError: {
    borderColor: FixFlowPalette.dangerBorder,
  },
  fieldHelper: {
    fontSize: 12,
    color: FixFlowPalette.charcoalSubtle,
  },
  fieldError: {
    fontSize: 12,
    color: FixFlowPalette.dangerText,
  },
  chip: {
    minHeight: 38,
    borderRadius: Radii.pill,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 8,
    justifyContent: "center",
    alignItems: "center",
  },
  chipSelected: {
    backgroundColor: FixFlowPalette.charcoal,
    borderColor: FixFlowPalette.charcoal,
  },
  chipUnselected: {
    backgroundColor: FixFlowPalette.white,
    borderColor: FixFlowPalette.borderStrong,
  },
  chipText: {
    fontSize: 13,
    fontWeight: "600",
  },
  chipTextSelected: {
    color: FixFlowPalette.white,
  },
  chipTextUnselected: {
    color: FixFlowPalette.charcoalMuted,
  },
  badge: {
    borderRadius: Radii.pill,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
    alignSelf: "flex-start",
  },
  badgeText: {
    fontSize: 11,
    fontWeight: "700",
    textTransform: "capitalize",
  },
  centerState: {
    paddingVertical: 48,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  centerStateText: {
    fontSize: 14,
    color: FixFlowPalette.charcoalMuted,
  },
  emptyCard: {
    alignItems: "center",
    paddingVertical: 28,
    gap: 8,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: FixFlowPalette.charcoal,
    textAlign: "center",
  },
  emptyDescription: {
    fontSize: 14,
    lineHeight: 20,
    color: FixFlowPalette.charcoalMuted,
    textAlign: "center",
  },
  emptyAction: {
    marginTop: 8,
  },
});
