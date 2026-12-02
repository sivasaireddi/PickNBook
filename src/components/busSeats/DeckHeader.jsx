import React, { memo } from "react";
import { StyleSheet, Text, View } from "react-native";
import { BUS_SEAT_COLORS } from "../../theme/busSeatTheme";
import DriverIndicator from "./DriverIndicator";

const DeckHeader = ({ title, showDriver = false }) => {
  return (
    <View style={styles.container}>
      <Text numberOfLines={1} style={styles.title}>
        {title}
      </Text>
      {showDriver ? <DriverIndicator inline /> : null}
    </View>
  );
};

export default memo(DeckHeader);

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: BUS_SEAT_COLORS.deckHeaderBg,
    borderBottomWidth: 1,
    borderBottomColor: BUS_SEAT_COLORS.borderLight,
    paddingHorizontal: 10,
    paddingVertical: 7,
    minHeight: 38,
  },
  title: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.7,
    color: BUS_SEAT_COLORS.textSecondary,
    textTransform: "uppercase",
    flexShrink: 1,
  },
});
