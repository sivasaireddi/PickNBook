import React, { memo } from "react";
import Svg, { Circle, Path, Rect } from "react-native-svg";

/**
 * Crisp SVG Seater chair icon (portrait orientation: facing front/top of coach).
 */
export const SeaterVector = memo(({
  width = 36,
  height = 34,
  bodyFill = "#FFFFFF",
  strokeColor = "#CBD5E1",
  pillowFill = "#F1F5F9",
  pillowStroke = "#CBD5E1",
}) => (
  <Svg width={width} height={height} viewBox="0 0 40 36" fill="none">
    {/* Side armrests */}
    <Rect
      x="1.5"
      y="12"
      width="4.5"
      height="16"
      rx="2.2"
      fill={bodyFill}
      stroke={strokeColor}
      strokeWidth="1.4"
    />
    <Rect
      x="34"
      y="12"
      width="4.5"
      height="16"
      rx="2.2"
      fill={bodyFill}
      stroke={strokeColor}
      strokeWidth="1.4"
    />
    {/* Seat cushion base */}
    <Rect
      x="4.5"
      y="2"
      width="31"
      height="28.5"
      rx="6"
      fill={bodyFill}
      stroke={strokeColor}
      strokeWidth="1.6"
    />
    {/* Backrest bolster */}
    <Rect
      x="7.5"
      y="23"
      width="25"
      height="6"
      rx="3"
      fill={pillowFill}
      stroke={pillowStroke}
      strokeWidth="1"
    />
  </Svg>
));

/**
 * Crisp SVG Sleeper berth icon (portrait orientation: long along coach length).
 */
export const SleeperVector = memo(({
  width = 38,
  height = 72,
  bodyFill = "#FFFFFF",
  strokeColor = "#CBD5E1",
  pillowFill = "#F1F5F9",
  pillowStroke = "#CBD5E1",
}) => (
  <Svg width={width} height={height} viewBox="0 0 40 76" fill="none">
    <Rect
      x="2"
      y="2"
      width="36"
      height="72"
      rx="6"
      fill={bodyFill}
      stroke={strokeColor}
      strokeWidth="1.6"
    />
    {/* Head pillow */}
    <Rect
      x="8"
      y="6.5"
      width="24"
      height="8.5"
      rx="3.5"
      fill={pillowFill}
      stroke={pillowStroke}
      strokeWidth="1.1"
    />
  </Svg>
));

/**
 * Crisp SVG Vertical Sleeper berth icon (cross-wise across coach width).
 */
export const VerticalSleeperVector = memo(({
  width = 74,
  height = 36,
  bodyFill = "#FFFFFF",
  strokeColor = "#CBD5E1",
  pillowFill = "#F1F5F9",
  pillowStroke = "#CBD5E1",
}) => (
  <Svg width={width} height={height} viewBox="0 0 76 38" fill="none">
    <Rect
      x="2"
      y="2"
      width="72"
      height="34"
      rx="6"
      fill={bodyFill}
      stroke={strokeColor}
      strokeWidth="1.6"
    />
    {/* Side pillow */}
    <Rect
      x="6.5"
      y="7.5"
      width="8.5"
      height="23"
      rx="3.5"
      fill={pillowFill}
      stroke={pillowStroke}
      strokeWidth="1.1"
    />
  </Svg>
));

/**
 * Clean minimal gender bust icon used on legend and subtle seat badges.
 */
export const GenderVector = memo(({ gender = "female", size = 12, color = "#EC4899" }) => {
  if (gender === "male") {
    return (
      <Svg width={size} height={size} viewBox="0 0 16 16" fill="none">
        <Circle cx="8" cy="4.8" r="2.6" stroke={color} strokeWidth="1.5" />
        <Path
          d="M3.2 14C3.5 11.2 5.4 9.5 8 9.5C10.6 9.5 12.5 11.2 12.8 14"
          stroke={color}
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </Svg>
    );
  }

  return (
    <Svg width={size} height={size} viewBox="0 0 16 16" fill="none">
      <Circle cx="8" cy="4.6" r="2.5" stroke={color} strokeWidth="1.5" />
      <Path
        d="M4.2 14L6 9.3H10L11.8 14"
        stroke={color}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
});
