import React, { memo } from "react";
import { StyleSheet, Text, View } from "react-native";
import { BUS_SEAT_COLORS } from "../../theme/busSeatTheme";
import { GenderVector } from "./BusSeatVectors";

const LEGEND_ITEMS = [
  {
    key: "available",
    label: "Available",
    bg: BUS_SEAT_COLORS.availableBg,
    border: BUS_SEAT_COLORS.availableBorder,
    gender: null,
  },
  {
    key: "selected",
    label: "Selected",
    bg: BUS_SEAT_COLORS.selectedBg,
    border: BUS_SEAT_COLORS.selectedBorder,
    gender: null,
  },
  {
    key: "booked",
    label: "Booked",
    bg: BUS_SEAT_COLORS.bookedBg,
    border: BUS_SEAT_COLORS.bookedBorder,
    gender: null,
  },
  {
    key: "female",
    label: "Female",
    bg: BUS_SEAT_COLORS.femaleBg,
    border: BUS_SEAT_COLORS.femaleBorder,
    gender: "female",
  },
  {
    key: "male",
    label: "Male",
    bg: BUS_SEAT_COLORS.maleBg,
    border: BUS_SEAT_COLORS.maleBorder,
    gender: "male",
  },
];

const LegendChip = memo(({ item }) => (
  <View style={styles.legendItem}>
    <View
      style={[
        styles.swatch,
        {
          backgroundColor: item.bg,
          borderColor: item.border,
        },
      ]}
    >
      {item.gender ? (
        <GenderVector gender={item.gender} size={11} color={item.border} />
      ) : null}
    </View>
    <Text numberOfLines={1} style={styles.legendText}>
      {item.label}
    </Text>
  </View>
));

const SeatLegend = () => {
  return (
    <View style={styles.container}>
      <View style={styles.legendRow}>
        {LEGEND_ITEMS.map((item) => (
          <LegendChip key={item.key} item={item} />
        ))}
      </View>
    </View>
  );
};

export default memo(SeatLegend);

const styles = StyleSheet.create({
  container: {
    backgroundColor: BUS_SEAT_COLORS.cardSurface,
    borderBottomWidth: 1,
    borderBottomColor: BUS_SEAT_COLORS.borderLight,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  legendRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-evenly",
    gap: 4,
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    flexShrink: 1,
  },
  swatch: {
    width: 15,
    height: 15,
    borderRadius: 4,
    borderWidth: 1.4,
    alignItems: "center",
    justifyContent: "center",
  },
  legendText: {
    fontSize: 10.5,
    fontWeight: "600",
    color: BUS_SEAT_COLORS.textSecondary,
    includeFontPadding: false,
  },
});
