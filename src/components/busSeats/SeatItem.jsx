import React, { memo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { BUS_SEAT_COLORS } from "../../theme/busSeatTheme";

export const SEAT_PRICE_BAND_HEIGHT = 11;

const formatPrice = (val = 0) => {
  const num = Number(val);
  if (!Number.isFinite(num) || num <= 0) return "";
  return `\u20B9${Math.round(num)}`;
};

const getSeatVisualTheme = ({ isSelected, isBooked, gender }) => {
  if (isSelected) {
    return {
      bodyFill: BUS_SEAT_COLORS.selectedBg,
      strokeColor: BUS_SEAT_COLORS.selectedBorder,
      pillowFill: BUS_SEAT_COLORS.selectedPillow,
      labelColor: BUS_SEAT_COLORS.selectedText,
      priceColor: BUS_SEAT_COLORS.selectedPriceText,
    };
  }

  if (isBooked) {
    if (gender === "female") {
      return {
        bodyFill: BUS_SEAT_COLORS.femaleBookedBg,
        strokeColor: BUS_SEAT_COLORS.femaleBookedBorder,
        pillowFill: BUS_SEAT_COLORS.femaleBookedPillow,
        labelColor: BUS_SEAT_COLORS.bookedText,
        priceColor: BUS_SEAT_COLORS.bookedText,
      };
    }
    if (gender === "male") {
      return {
        bodyFill: BUS_SEAT_COLORS.maleBookedBg,
        strokeColor: BUS_SEAT_COLORS.maleBookedBorder,
        pillowFill: BUS_SEAT_COLORS.maleBookedPillow,
        labelColor: BUS_SEAT_COLORS.bookedText,
        priceColor: BUS_SEAT_COLORS.bookedText,
      };
    }
    return {
      bodyFill: BUS_SEAT_COLORS.bookedBg,
      strokeColor: BUS_SEAT_COLORS.bookedBorder,
      pillowFill: BUS_SEAT_COLORS.bookedPillow,
      labelColor: BUS_SEAT_COLORS.bookedText,
      priceColor: BUS_SEAT_COLORS.bookedText,
    };
  }

  if (gender === "female") {
    return {
      bodyFill: BUS_SEAT_COLORS.femaleBg,
      strokeColor: BUS_SEAT_COLORS.femaleBorder,
      pillowFill: BUS_SEAT_COLORS.femalePillow,
      labelColor: BUS_SEAT_COLORS.femaleText,
      priceColor: BUS_SEAT_COLORS.femalePriceText,
    };
  }

  if (gender === "male") {
    return {
      bodyFill: BUS_SEAT_COLORS.maleBg,
      strokeColor: BUS_SEAT_COLORS.maleBorder,
      pillowFill: BUS_SEAT_COLORS.malePillow,
      labelColor: BUS_SEAT_COLORS.maleText,
      priceColor: BUS_SEAT_COLORS.malePriceText,
    };
  }

  return {
    bodyFill: BUS_SEAT_COLORS.availableBg,
    strokeColor: BUS_SEAT_COLORS.availableBorder,
    pillowFill: BUS_SEAT_COLORS.availablePillow,
    labelColor: BUS_SEAT_COLORS.availableText,
    priceColor: BUS_SEAT_COLORS.availablePriceText,
  };
};

const SeatItem = ({
  seat,
  isSelected,
  isFilteredOut,
  onPressSeat,
  layoutPrice,
  width,
  height,
  left,
  top,
  isSleeper,
  isVerticalSleeper = false,
}) => {
  const isBooked = Boolean(seat?.isBooked);
  const gender = String(
    seat?.gender ?? seat?.seatGender ?? seat?.type ?? "",
  ).toLowerCase();

  const seatCode = String(seat?.seatCode ?? seat?.seatName ?? "").trim();

  const priceVal =
    seat?.priceInr ??
    seat?.price ??
    seat?.Price?.B2CDisplayFare ??
    seat?.Price?.BaseFare ??
    seat?.Price?.baseFare ??
    seat?.baseFare ??
    seat?.Price?.Fare ??
    seat?.Price?.fare ??
    layoutPrice ??
    0;
  const formattedPrice = formatPrice(priceVal);

  const theme = getSeatVisualTheme({ isSelected, isBooked, gender });

  const slotWidth = Math.max(24, Number(width) || 34);
  const slotHeight = Math.max(32, Number(height) || 40);
  const iconWidth = Math.max(24, slotWidth - 2);
  const iconHeight = Math.max(22, slotHeight - SEAT_PRICE_BAND_HEIGHT);

  const codeFontSize = isSleeper
    ? Math.max(8, Math.min(10, iconWidth * 0.27))
    : Math.max(7.5, Math.min(9.5, iconWidth * 0.27));

  const renderLabel = () => {
    if (isBooked || !seatCode) return null;
    return (
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.65}
        style={[
          styles.seatCodeText,
          { color: theme.labelColor, fontSize: codeFontSize },
        ]}
      >
        {seatCode}
      </Text>
    );
  };

  return (
    <View style={[styles.absoluteContainer, { left, top, width: slotWidth, height: slotHeight }]}>
      <Pressable
        disabled={isBooked}
        onPress={() => onPressSeat?.(seat?.seatCode)}
        style={({ pressed }) => [
          styles.pressableSlot,
          isFilteredOut && styles.filteredOut,
          pressed && !isBooked && styles.pressedSeat,
        ]}
      >
        {isVerticalSleeper ? (
          <View
            style={[
              styles.sleeperShell,
              {
                width: iconWidth,
                height: iconHeight,
                backgroundColor: theme.bodyFill,
                borderColor: theme.strokeColor,
                flexDirection: "row",
                justifyContent: "flex-start",
                alignItems: "center",
                paddingLeft: 5,
              },
            ]}
          >
            <View
              style={[
                styles.verticalSleeperPillow,
                { backgroundColor: theme.pillowFill },
              ]}
            />
            <View style={styles.verticalSleeperLabel}>{renderLabel()}</View>
          </View>
        ) : isSleeper ? (
          <View
            style={[
              styles.sleeperShell,
              {
                width: iconWidth,
                height: iconHeight,
                backgroundColor: theme.bodyFill,
                borderColor: theme.strokeColor,
              },
            ]}
          >
            <View
              style={[
                styles.sleeperPillow,
                { backgroundColor: theme.pillowFill },
              ]}
            />
            <View style={styles.sleeperLabelCenter}>{renderLabel()}</View>
          </View>
        ) : (
          <View style={[styles.seaterShellRow, { width: iconWidth, height: iconHeight }]}>
            <View
              style={[
                styles.seaterArmrest,
                styles.armrestLeft,
                { backgroundColor: theme.bodyFill, borderColor: theme.strokeColor },
              ]}
            />
            <View
              style={[
                styles.seaterArmrest,
                styles.armrestRight,
                { backgroundColor: theme.bodyFill, borderColor: theme.strokeColor },
              ]}
            />
            <View
              style={[
                styles.seaterCushion,
                {
                  width: Math.max(20, iconWidth - 5),
                  height: iconHeight,
                  backgroundColor: theme.bodyFill,
                  borderColor: theme.strokeColor,
                },
              ]}
            >
              <View style={styles.seaterLabelArea}>{renderLabel()}</View>
              <View
                style={[
                  styles.seaterBolster,
                  { backgroundColor: theme.pillowFill },
                ]}
              />
            </View>
          </View>
        )}

        <View style={styles.priceBand}>
          {!isBooked && Boolean(formattedPrice) ? (
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.72}
              style={[
                styles.priceText,
                { color: theme.priceColor },
                isSelected && styles.priceTextSelected,
              ]}
            >
              {formattedPrice}
            </Text>
          ) : null}
        </View>
      </Pressable>
    </View>
  );
};

export default memo(SeatItem);

const styles = StyleSheet.create({
  absoluteContainer: {
    position: "absolute",
    zIndex: 4,
  },
  pressableSlot: {
    width: "100%",
    height: "100%",
    alignItems: "center",
    justifyContent: "flex-start",
  },
  pressedSeat: {
    transform: [{ scale: 0.94 }],
  },
  filteredOut: {
    opacity: 0.22,
  },
  seaterShellRow: {
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  seaterArmrest: {
    position: "absolute",
    bottom: 2,
    width: 4,
    height: "52%",
    borderRadius: 2,
    borderWidth: 1.2,
    zIndex: 2,
  },
  armrestLeft: {
    left: 0,
  },
  armrestRight: {
    right: 0,
  },
  seaterCushion: {
    borderRadius: 6,
    borderWidth: 1.4,
    justifyContent: "space-between",
    alignItems: "center",
    paddingTop: 2,
    paddingBottom: 3,
    paddingHorizontal: 3,
    overflow: "hidden",
  },
  seaterLabelArea: {
    flex: 1,
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  seaterBolster: {
    width: "76%",
    height: 4,
    borderRadius: 2,
  },
  sleeperShell: {
    borderRadius: 6,
    borderWidth: 1.4,
    paddingTop: 4,
    paddingBottom: 4,
    paddingHorizontal: 4,
    alignItems: "center",
    justifyContent: "space-between",
    overflow: "hidden",
  },
  sleeperPillow: {
    width: "66%",
    height: 5.5,
    borderRadius: 3,
  },
  sleeperLabelCenter: {
    flex: 1,
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
    paddingBottom: 4,
  },
  verticalSleeperPillow: {
    width: 6,
    height: "66%",
    borderRadius: 3,
  },
  verticalSleeperLabel: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  seatCodeText: {
    fontWeight: "600",
    textAlign: "center",
    includeFontPadding: false,
  },
  priceBand: {
    height: SEAT_PRICE_BAND_HEIGHT,
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  priceText: {
    fontSize: 8.5,
    fontWeight: "600",
    lineHeight: 10,
    textAlign: "center",
    includeFontPadding: false,
  },
  priceTextSelected: {
    fontWeight: "700",
  },
});
