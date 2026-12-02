import { scale, moderateScale } from "react-native-size-matters";

export const BUS_SEAT_COLORS = {
  // Brand & General Surfaces
  background: "#F8FAFC",
  cardSurface: "#FFFFFF",
  deckShellBg: "#FFFFFF",
  deckShellBorder: "#E2E8F0",
  deckHeaderBg: "#F8FAFC",
  coachFloorBg: "#F1F5F9",
  cabinBg: "#E2E8F0",
  divider: "#E2E8F0",
  textPrimary: "#0F172A",
  textSecondary: "#64748B",
  textMuted: "#94A3B8",
  borderLight: "#E2E8F0",

  // Available Seat (matches web SeatSelection.css)
  availableBg: "#FFFFFF",
  availableBorder: "#CBD5E1",
  availableStrip: "#F1F5F9",
  availablePillow: "#F8FAFC",
  availablePillowBorder: "#CBD5E1",
  availablePriceBg: "#FFFFFF",
  availablePriceText: "#334155",
  availableText: "#475569",

  // Female Seat (Available)
  femaleBg: "#FDF2F8",
  femaleBorder: "#EC4899",
  femaleStrip: "#EC4899",
  femalePillow: "#FCE7F3",
  femalePillowBorder: "#F472B6",
  femalePriceBg: "#FDF2F8",
  femalePriceText: "#BE185D",
  femaleText: "#BE185D",

  // Male Seat (Available)
  maleBg: "#EFF6FF",
  maleBorder: "#3B82F6",
  maleStrip: "#3B82F6",
  malePillow: "#DBEAFE",
  malePillowBorder: "#60A5FA",
  malePriceBg: "#EFF6FF",
  malePriceText: "#1D4ED8",
  maleText: "#1D4ED8",

  // Booked Seat (Neutral)
  bookedBg: "#D1D5DB",
  bookedBorder: "#9CA3AF",
  bookedStrip: "#94A3B8",
  bookedPillow: "#94A3B8",
  bookedText: "#6B7280",

  // Female Booked Seat (Grey shell + crisp pink bolster/pillow matching web)
  femaleBookedBg: "#D1D5DB",
  femaleBookedBorder: "#9CA3AF",
  femaleBookedStrip: "#EC4899",
  femaleBookedPillow: "#EC4899",
  femaleBookedText: "#EC4899",
  femaleBookedLegendBorder: "#9CA3AF",

  // Male Booked Seat (Grey shell + crisp blue bolster/pillow matching web)
  maleBookedBg: "#D1D5DB",
  maleBookedBorder: "#9CA3AF",
  maleBookedStrip: "#3B82F6",
  maleBookedPillow: "#3B82F6",
  maleBookedText: "#3B82F6",

  // Selected Seat (Emerald green matching web #10B981 / #059669)
  selectedBg: "#10B981",
  selectedBorder: "#059669",
  selectedStrip: "#047857",
  selectedPillow: "#047857",
  selectedGlow: "#10B981",
  selectedPriceBg: "#ECFDF5",
  selectedPriceText: "#059669",
  selectedText: "#FFFFFF",

  // Exit Badges (matching web Roof Exit / Emergency Exit)
  roofExitBg: "#EFF6FF",
  roofExitBorder: "#93C5FD",
  roofExitText: "#2563EB",
  emergencyExitBg: "#FFFBEB",
  emergencyExitBorder: "#FBBF24",
  emergencyExitText: "#B45309",

  // Brand Buttons & Accents
  primaryRed: "#D7192D",
  primaryRedPressed: "#B71C1C",
  primaryRedDisabled: "#EF9A9A",

  // Women Zone Badge Gradient
  womenZoneGradientStart: "#FFF1F2",
  womenZoneGradientEnd: "#FCE7F3",
  womenZoneBorder: "#FBCFE8",
  womenZoneText: "#BE185D",

  // Rating Chip
  ratingBg: "#FEF3C7",
  ratingText: "#D97706",

  // Drag Handle
  dragHandle: "#CBD5E1",
};

export const BUS_SEAT_TYPOGRAPHY = {
  travelName: {
    fontSize: moderateScale(18),
    fontWeight: "700",
    color: BUS_SEAT_COLORS.textPrimary,
  },
  sectionTitle: {
    fontSize: moderateScale(18),
    fontWeight: "700",
    color: BUS_SEAT_COLORS.textPrimary,
  },
  seatPrice: {
    fontSize: moderateScale(13),
    fontWeight: "600",
  },
  legend: {
    fontSize: moderateScale(12),
    fontWeight: "600",
    color: BUS_SEAT_COLORS.textSecondary,
  },
};

export const BUS_SEAT_SHADOWS = {
  soft: {
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  selectedGlow: {
    shadowColor: BUS_SEAT_COLORS.selectedGlow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 5,
  },
  bottomSheet: {
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: -8 },
    shadowOpacity: 0.1,
    shadowRadius: 16,
    elevation: 20,
  },
  card: {
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
};
