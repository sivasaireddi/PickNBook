# Bus Seat Layout Web Parity Redesign Report

- **Date:** 2026-12-02
- **Scope:** Redesigned the mobile Bus seat selection screen (`SeaterSleeper2Plus1Standard`), SRDV layout normalization (`busService.js` + new `busSeatGrid.js`), seat vector icons (`BusSeatVectors.jsx`, `SeatItem.jsx`), deck chrome (`DeckHeader.jsx`, `DriverIndicator.jsx`, `ExitIndicator.jsx`), legend (`SeatLegend.jsx`), fare filters (`SeatPriceFilters.jsx`), and bus seat theme tokens (`busSeatTheme.js`) for visual and structural parity with web (`C:\Users\ADMIN\Music\PicknBook\frontend\src\components\forms\SeatSelection.js`, `SeatSelection.css`, and `BusSeatSelectionPage.js`).
- **Untouched:** `web` repository, MySQL database (`picknbook_db` strictly untouched), downstream `BordingNDroppingPoints`, `PostBusBookingScreen.jsx`, `CheckoutScreen.js`, `busSeatHold` recovery contracts, and unused legacy files (`Seater.jsx`, `Sleeper.jsx`, `SeaterSleeper2Plus1Hybrid.jsx`).

---

## Root Causes Fixed

1. **SRDV Matrix Mapping Collisions (`busService.js`):**
   - Previous `is2Plus2` mapping used hardcoded reverse rules (`rawRow === 1` and `rawRow === 2` both mapped to `normalizedCol = 2`), colliding lanes on 2+2 Seater buses with a 5-seat rear bench.
   - `SeatType === "3"` (`Semi-Sleeper`) matched `.includes("SLEEPER")`, inflating semi-seater spans to 2-row sleeper height.
   - Exits such as `ROOF_EXIT` were dropped in `SeaterSleeper2Plus1Standard` (which filtered `.filter(e => e.exitType === "BACK_EXIT").slice(0, 1)`), and 2+1 dual decks forced `sizingCols = Math.max(totalCols, 4)`, squeezing 3-lane decks to 25% per column.

2. **Web Visual & Information Parity Gaps (`SeatItem.jsx`, `SeatLegend.jsx`, `SeatPriceFilters.jsx`, `busSeatTheme.js`):**
   - Seat codes and individual `₹` fares below available/selected seats were omitted, while heavy `#1F2937` borders and raster PNGs (`man.png` / `woman.png`) cluttered seats.
   - Legend lacked the emerald green `Selected` swatch shown on web (`#10B981`).
   - Fare filter chips wrapped onto multiple vertical rows instead of staying compact.

---

## Files Changed & Summary

- **[`src/utils/busSeatGrid.js`](file:///C:/Users/ADMIN/Documents/PickNBook/src/utils/busSeatGrid.js)** *(Created)*
  - Added `classifySeatGeometry(seat)` (handles `Seater` `"1"`, `Horizontal Sleeper` `"2"`, `Semi-Sleeper` `"3"` as `1x1`, explicit `Vertical Sleeper` cross-wise `laneSpan=2, trackSpan=1`, and `ROOF_EXIT`/`BACK_EXIT` markers matching web `SeatSelection.js`).
  - Added `normalizeDeckSeats(deckSeats, deckName)` translating SRDV `RowNo`/`ColumnNo` dynamically into portrait `laneIndex` (mirrored descending `RowNo` so driver side stays top-right and door side left, automatic aisle gap detection via `prevRow - currRow > 1`, plus center aisle preservation for 5-seat rear benches) and collision-free `trackIndex` across mixed Seater+Sleeper, pure Seater, and compact (`0,1,2...`) or sparse (`0,2,4...` / `0,3,6...`) Sleeper decks while retaining legacy aliases (`gridRow`, `gridCol`, `normalizedRow`, `normalizedColumn`, `aisleAfterGridRow`).

- **[`src/services/busService.js`](file:///C:/Users/ADMIN/Documents/PickNBook/src/services/busService.js)**
  - Replaced the manual per-deck row/column branch with `classifySeatGeometry` and `normalizeDeckSeats`, and exposed `finalLayout.deckMeta = { lower, upper }` for accurate deck sizing in UI.

- **[`src/theme/busSeatTheme.js`](file:///C:/Users/ADMIN/Documents/PickNBook/src/theme/busSeatTheme.js)**
  - Updated palette tokens to match web: soft `#CBD5E1` available border, `#10B981` / `#059669` selected emerald fill/border, `#D1D5DB` / `#9CA3AF` booked grey shell with `#EC4899` female and `#3B82F6` male bolsters, `#EFF6FF`/`#93C5FD` Roof Exit and `#FFFBEB`/`#FBBF24` Emergency Exit colors, and `#D7192D` brand accent.

- **[`src/components/busSeats/BusSeatVectors.jsx`](file:///C:/Users/ADMIN/Documents/PickNBook/src/components/busSeats/BusSeatVectors.jsx)** *(Created)*
  - Crisp `react-native-svg` vector components: `SeaterVector` (cushioned seat + armrests + backrest bolster), `SleeperVector` (rounded vertical berth + inner pillow), `VerticalSleeperVector` (cross-coach berth), and clean minimal `GenderVector`.

- **[`App.js`](file:///C:/Users/ADMIN/Documents/PickNBook/App.js)**
  - Wrapped the root navigation tree in `<SafeAreaProvider initialMetrics={initialWindowMetrics}>` so safe-area insets are synchronously resolved on initial transition frame across screens (preventing header overlap behind the Android status bar while loading/transitioning).

- **[`src/components/busSeats/SeatItem.jsx`](file:///C:/Users/ADMIN/Documents/PickNBook/src/components/busSeats/SeatItem.jsx)**
  - Replaced heavy bordered rectangle + PNG headshots and per-seat Reanimated/SVG trees with fast native `View` seat/sleeper cushion primitives (`Seater` armrests + cushion + bolster, vertical/crosswise `Sleeper` berth + pillow) for immediate frame-0 mounting.
  - Kept clean pink (`#EC4899`) and blue (`#3B82F6`) bolsters on grey booked seats without noisy interior stick-figures, centered seat codes (`SLU2`, `19`, `S1`, `43`, etc.) inside available/selected seats, and rendered individual `₹<fare>` labels in an `11dp` `SEAT_PRICE_BAND_HEIGHT` strip beneath available/selected seats.

- **[`src/components/busSeats/SeatLegend.jsx`](file:///C:/Users/ADMIN/Documents/PickNBook/src/components/busSeats/SeatLegend.jsx)**
  - Aligned to Web's 5 states (`Available`, `Selected`, `Booked`, `Female`, `Male`) on a clean compact single row with `space-evenly` spacing so all items fit cleanly without edge clipping.

- **[`src/components/busSeats/SeatPriceFilters.jsx`](file:///C:/Users/ADMIN/Documents/PickNBook/src/components/busSeats/SeatPriceFilters.jsx)**
  - Replaced multi-row wrapping layout with a green `<N> empty seats` / `1 empty seat` availability badge + single-row horizontal scrollable fare chips (`All` highlighted in `#D7192D`).

- **[`src/components/busSeats/DeckHeader.jsx`](file:///C:/Users/ADMIN/Documents/PickNBook/src/components/busSeats/DeckHeader.jsx)**, **[`src/components/busSeats/DriverIndicator.jsx`](file:///C:/Users/ADMIN/Documents/PickNBook/src/components/busSeats/DriverIndicator.jsx)**, **[`src/components/busSeats/ExitIndicator.jsx`](file:///C:/Users/ADMIN/Documents/PickNBook/src/components/busSeats/ExitIndicator.jsx)**
  - Updated deck header bar styling (`UPPER DECK`, `LOWER DECK` / `BUS LAYOUT`), replaced the dot-like steering font glyph with a crisp 3-spoke `react-native-svg` steering wheel in `DriverIndicator.jsx`, and styled `Roof Exit` / `Emergency Exit` pills.

- **[`src/practice/SeaterSleeper2Plus1Standard.jsx`](file:///C:/Users/ADMIN/Documents/PickNBook/src/practice/SeaterSleeper2Plus1Standard.jsx)**
  - Updated `DeckCardContainer` to use `deck.meta` + `busSeatGrid.js` lane/track coordinates, compact slot caps (`maxSlotW = 39` single / `36` dual), and snug `resolvedCardWidth` inside a `#E8EDF5` coach bay with a `1.5px` `#CBD5E1` chassis border and top windshield accent bar so `Both Decks`, `Lower`, `Upper`, and `2+2` coaches remain centered and proportionate rather than zoomed or stretched edge-to-edge.
  - Added synchronous Android status-bar/safe-area padding (`useSafeAreaInsets` + `StatusBar.currentHeight`), rendered `<SeatLayoutHeader>` during loading/error states, and removed delayed fade/height-gate mounts so seat layouts render immediately.
  - Added a `Both Decks` / `Lower` / `Upper` switcher when two decks exist and passed `availableCount` into `SeatPriceFilters`.

---

## Verification

- **Babel Parse & Transform (`node verify-bus-layouts.js`):** Passed (`BABEL_OK (12 files transformed)` with `babel-preset-expo` after final edit).
- **Synthetic SRDV Layout Unit Checks (`node verify-bus-layouts.js`):** Passed (`GRID_TESTS_OK (Fixtures A, B, C, D, E all passed with zero overlaps)`):
  - Fixture A: 2+2 Seater + 5-seat rear bench (`41..45`) + `ROOF_EXIT` (`totalLanes = 5`, `centerAisleLane = 2`, seat `43` at `laneIndex = 2`, zero overlap).
  - Fixture B: Mixed Hybrid 2+1 (`KKaveri` Lower topology: `totalLanes = 3`, `totalTracks = 10`, `BACK_EXIT` centered in `inAisleAfterLane = 0`, zero overlap).
  - Fixture C: Mixed Hybrid 2+1 (`IntrCity` staggered sleeper + double seater lanes, zero overlap).
  - Fixture D: Pure 2+1 Sleeper with compressed consecutive `ColumnNo = 0..4` (`totalTracks = 10`, zero overlap).
  - Fixture E: Semi-Sleeper (`SeatType="3"`) verified `isSleeper === false`, `trackSpan === 1`; explicit `Vertical Sleeper` verified `laneSpan === 2`, `trackSpan === 1`.
- **Metro Android Bundle Export:** Passed (`npx.cmd expo export --platform android --output-dir ... --no-bytecode` exited with code `0`, bundled `3715` modules into `_expo/static/js/android/index-957f2832533f80f87d5e8d1b9059a54d.js`, `6.24 MB`).
- **Not Verified (Manual Follow-Up):** Visual rendering on a physical Android/iOS device or emulator against live SRDV operator responses (full seater, full sleeper, and mixed coaches).
