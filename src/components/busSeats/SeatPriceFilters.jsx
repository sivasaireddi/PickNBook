import React, { memo } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { BUS_SEAT_COLORS } from "../../theme/busSeatTheme";

const formatPrice = (value = 0) => `\u20B9${Math.round(value)}`;

const PriceChip = memo(({ label, active, onPress }) => (
  <Pressable
    onPress={onPress}
    style={({ pressed }) => [
      styles.priceChip,
      active ? styles.priceChipActive : styles.priceChipInactive,
      pressed && styles.priceChipPressed,
    ]}
  >
    <Text
      numberOfLines={1}
      style={[styles.priceChipText, active && styles.priceChipTextActive]}
    >
      {label}
    </Text>
  </Pressable>
));

const SeatPriceFilters = ({
  priceFilters = [],
  selectedPrice,
  onSelectPrice,
  availableCount,
}) => {
  const showAvailabilityBadge =
    typeof availableCount === "number" && Number.isFinite(availableCount);
  const emptySeatLabel = `${availableCount} ${availableCount === 1 ? "empty seat" : "empty seats"}`;

  return (
    <View style={styles.wrapper}>
      {showAvailabilityBadge ? (
        <View style={styles.availabilityPill}>
          <View style={styles.availabilityDot} />
          <Text numberOfLines={1} style={styles.availabilityText}>
            {emptySeatLabel}
          </Text>
        </View>
      ) : null}

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <PriceChip
          label="All"
          active={selectedPrice === null}
          onPress={() => onSelectPrice(null)}
        />
        {priceFilters.map((price) => (
          <PriceChip
            key={price}
            label={formatPrice(price)}
            active={selectedPrice === price}
            onPress={() => onSelectPrice(selectedPrice === price ? null : price)}
          />
        ))}
      </ScrollView>
    </View>
  );
};

export default memo(SeatPriceFilters);

const styles = StyleSheet.create({
  wrapper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: BUS_SEAT_COLORS.background,
    borderBottomWidth: 1,
    borderBottomColor: BUS_SEAT_COLORS.borderLight,
    paddingLeft: 12,
    paddingVertical: 7,
    gap: 8,
  },
  availabilityPill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#ECFDF5",
    borderColor: "#A7F3D0",
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 8,
    paddingVertical: 4,
    gap: 5,
    flexShrink: 0,
  },
  availabilityDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: BUS_SEAT_COLORS.selectedBg,
  },
  availabilityText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#047857",
    includeFontPadding: false,
  },
  scrollContent: {
    alignItems: "center",
    paddingRight: 14,
    gap: 7,
  },
  priceChip: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  priceChipInactive: {
    borderColor: BUS_SEAT_COLORS.borderLight,
    backgroundColor: BUS_SEAT_COLORS.cardSurface,
  },
  priceChipActive: {
    borderColor: BUS_SEAT_COLORS.primaryRed,
    backgroundColor: BUS_SEAT_COLORS.primaryRed,
  },
  priceChipPressed: {
    opacity: 0.85,
  },
  priceChipText: {
    color: "#334155",
    fontSize: 11.5,
    fontWeight: "600",
    includeFontPadding: false,
  },
  priceChipTextActive: {
    color: "#FFFFFF",
    fontWeight: "700",
  },
});
