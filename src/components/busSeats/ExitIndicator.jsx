import React, { memo } from "react";
import { StyleSheet, Text, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { BUS_SEAT_COLORS } from "../../theme/busSeatTheme";

const ExitIndicator = ({
  type,
  width = 48,
  height = 24,
  left = 0,
  top = 0,
  isRearExit = false,
}) => {
  const isEmergencyExit = String(type).toUpperCase() === "BACK_EXIT";
  const isNarrow = width < 44;
  const pillW = isEmergencyExit ? 92 : isNarrow ? 44 : 62;
  const centeredLeft = Math.max(2, left + width / 2 - pillW / 2);

  if (isEmergencyExit) {
    return (
      <View
        pointerEvents="none"
        style={[
          styles.positioned,
          {
            left: centeredLeft,
            top: isRearExit ? top + 2 : top,
            width: pillW,
            height: Math.max(22, height),
          },
        ]}
      >
        <View style={[styles.badge, styles.emergencyBadge]}>
          <MaterialCommunityIcons
            name="exit-run"
            size={11}
            color={BUS_SEAT_COLORS.emergencyExitText}
          />
          <Text numberOfLines={1} style={styles.emergencyText}>
            Emergency Exit
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View
      pointerEvents="none"
      style={[
        styles.positioned,
        {
          left: centeredLeft,
          top,
          width: pillW,
          height: Math.max(22, height),
        },
      ]}
    >
      <View style={[styles.badge, styles.roofBadge]}>
        <MaterialCommunityIcons
          name="arrow-left-right"
          size={10}
          color={BUS_SEAT_COLORS.roofExitText}
        />
        <Text numberOfLines={1} style={styles.roofText}>
          {isNarrow ? "Roof" : "Roof Exit"}
        </Text>
      </View>
    </View>
  );
};

export default memo(ExitIndicator);

const styles = StyleSheet.create({
  positioned: {
    position: "absolute",
    justifyContent: "center",
    alignItems: "center",
    zIndex: 6,
  },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
  },
  emergencyBadge: {
    backgroundColor: BUS_SEAT_COLORS.emergencyExitBg,
    borderColor: BUS_SEAT_COLORS.emergencyExitBorder,
  },
  roofBadge: {
    backgroundColor: BUS_SEAT_COLORS.roofExitBg,
    borderColor: BUS_SEAT_COLORS.roofExitBorder,
  },
  emergencyText: {
    color: BUS_SEAT_COLORS.emergencyExitText,
    fontSize: 9,
    fontWeight: "700",
    includeFontPadding: false,
  },
  roofText: {
    color: BUS_SEAT_COLORS.roofExitText,
    fontSize: 9,
    fontWeight: "700",
    includeFontPadding: false,
  },
});
