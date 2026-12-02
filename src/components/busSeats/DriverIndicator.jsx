import React, { memo } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { BUS_SEAT_COLORS } from "../../theme/busSeatTheme";

/**
 * Crisp SVG steering wheel badge indicating the driver side (front-right of deck).
 */
const DriverIndicator = ({ inline = false, style }) => {
  return (
    <View style={[styles.container, inline && styles.inlineContainer, style]}>
      <View style={styles.circularBadge}>
        <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
          {/* Outer rim */}
          <Circle
            cx="12"
            cy="12"
            r="9"
            stroke="#475569"
            strokeWidth="2.1"
          />
          {/* Inner horn hub */}
          <Circle cx="12" cy="12" r="2.2" fill="#475569" />
          {/* Left, right, and bottom spokes */}
          <Path
            d="M3.6 10.6C6.5 9.8 17.5 9.8 20.4 10.6"
            stroke="#475569"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <Path
            d="M12 14.2V20.5"
            stroke="#475569"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
        </Svg>
      </View>
    </View>
  );
};

export default memo(DriverIndicator);

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    right: 8,
    top: 8,
    zIndex: 10,
  },
  inlineContainer: {
    position: "relative",
    right: undefined,
    top: undefined,
  },
  circularBadge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: BUS_SEAT_COLORS.coachFloorBg,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#CBD5E1",
  },
});
