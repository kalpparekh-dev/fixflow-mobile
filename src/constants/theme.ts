import { Platform } from "react-native";

export const FixFlowPalette = {
  ivory: "#FAF9F4",
  white: "#FFFFFF",
  sage: "#A8BFA3",
  sageDeep: "#6E8F69",
  paleMint: "#E4F0E5",
  cream: "#F3EFE3",
  lightGrey: "#EEF0ED",
  borderStrong: "#DCE1DA",
  charcoal: "#232824",
  charcoalMuted: "#525B54",
  charcoalSubtle: "#737D75",
  dangerBg: "#FBF4F4",
  dangerBorder: "#E6C5C5",
  dangerText: "#8C2D2D",
  warningBg: "#FDF6E7",
  warningBorder: "#EBD5A5",
  warningText: "#7B5614",
  infoBg: "#EEF3F7",
  infoBorder: "#C9D7E3",
  infoText: "#2F4E68",
} as const;

/**
 * Light-first theme palette (kept structurally compatible with starter ThemeColor lookups).
 */
export const Colors = {
  light: {
    text: FixFlowPalette.charcoal,
    background: FixFlowPalette.ivory,
    backgroundElement: FixFlowPalette.white,
    backgroundSelected: FixFlowPalette.paleMint,
    textSecondary: FixFlowPalette.charcoalMuted,
  },
  dark: {
    text: FixFlowPalette.charcoal,
    background: FixFlowPalette.ivory,
    backgroundElement: FixFlowPalette.white,
    backgroundSelected: FixFlowPalette.paleMint,
    textSecondary: FixFlowPalette.charcoalMuted,
  },
} as const;

export type ThemeColor = keyof typeof Colors.light;

export const Fonts = Platform.select({
  ios: {
    sans: "system-ui",
    serif: "ui-serif",
    rounded: "ui-rounded",
    mono: "ui-monospace",
  },
  default: {
    sans: "sans-serif",
    serif: "serif",
    rounded: "sans-serif",
    mono: "monospace",
  },
  web: {
    sans: "var(--font-display)",
    serif: "var(--font-serif)",
    rounded: "var(--font-rounded)",
    mono: "var(--font-mono)",
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 48,
} as const;

export const Radii = {
  sm: 10,
  md: 14,
  lg: 20,
  xl: 24,
  pill: 999,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 76 }) ?? 64;
export const MaxContentWidth = 720;

export const STATUS_COLORS: Record<
  string,
  { bg: string; border: string; text: string; label: string }
> = {
  open: {
    bg: FixFlowPalette.cream,
    border: FixFlowPalette.borderStrong,
    text: FixFlowPalette.charcoal,
    label: "Open",
  },
  assigned: {
    bg: FixFlowPalette.infoBg,
    border: FixFlowPalette.infoBorder,
    text: FixFlowPalette.infoText,
    label: "Assigned",
  },
  in_progress: {
    bg: FixFlowPalette.warningBg,
    border: FixFlowPalette.warningBorder,
    text: FixFlowPalette.warningText,
    label: "In Progress",
  },
  awaiting_confirmation: {
    bg: FixFlowPalette.paleMint,
    border: FixFlowPalette.sage,
    text: FixFlowPalette.charcoal,
    label: "Awaiting Confirmation",
  },
  resolved: {
    bg: FixFlowPalette.paleMint,
    border: FixFlowPalette.sageDeep,
    text: FixFlowPalette.charcoal,
    label: "Resolved",
  },
  closed: {
    bg: FixFlowPalette.lightGrey,
    border: FixFlowPalette.borderStrong,
    text: FixFlowPalette.charcoalMuted,
    label: "Closed",
  },
  reopened: {
    bg: FixFlowPalette.dangerBg,
    border: FixFlowPalette.dangerBorder,
    text: FixFlowPalette.dangerText,
    label: "Reopened",
  },
};

export const PRIORITY_COLORS: Record<
  string,
  { bg: string; border: string; text: string; label: string }
> = {
  low: {
    bg: FixFlowPalette.lightGrey,
    border: FixFlowPalette.borderStrong,
    text: FixFlowPalette.charcoalMuted,
    label: "Low",
  },
  medium: {
    bg: FixFlowPalette.cream,
    border: FixFlowPalette.borderStrong,
    text: FixFlowPalette.charcoal,
    label: "Medium",
  },
  high: {
    bg: FixFlowPalette.warningBg,
    border: FixFlowPalette.warningBorder,
    text: FixFlowPalette.warningText,
    label: "High",
  },
  urgent: {
    bg: FixFlowPalette.dangerBg,
    border: FixFlowPalette.dangerBorder,
    text: FixFlowPalette.dangerText,
    label: "Urgent",
  },
};
