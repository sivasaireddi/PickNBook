import React, {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  View,
  ScrollView,
  Dimensions,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

import {
  fetchSeatLayout,
  normalizeSeatLayoutPayload,
} from "../utils/seatLayout";

import { BUS_SEAT_COLORS, BUS_SEAT_SHADOWS } from "../theme/busSeatTheme";
import SeatLegend from "../components/busSeats/SeatLegend";
import SeatItem, { SEAT_PRICE_BAND_HEIGHT } from "../components/busSeats/SeatItem";
import ExitIndicator from "../components/busSeats/ExitIndicator";
import DeckHeader from "../components/busSeats/DeckHeader";
import SeatBottomSheet from "../components/busSeats/SeatBottomSheet";
import SeatLayoutHeader from "../components/busSeats/SeatLayoutHeader";
import SeatPriceFilters from "../components/busSeats/SeatPriceFilters";
import { normalizeDeckSeats } from "../utils/busSeatGrid";
import {
  BUS_SEAT_SET_CHANGE,
  classifyBusSeatSetChange,
  findAuthoritativeBusMatch,
  isBusSeatHoldValid,
} from "../utils/busSeatHold";
import { searchBuses } from "../services/busService";

const DEFAULT_BUS_ID = 658;
const CELL_GAP = 4;
const ROW_GAP = 6;
const AISLE_W = 18;
const CARD_PADDING = 8;

/* ── Vertical Coach Helpers ── */
const normalizeAmount = (value) => {
  const amount = Number(value);
  return Number.isFinite(amount) ? amount : 0;
};

const formatPrice = (value = 0) =>
  `\u20B9${Math.round(normalizeAmount(value))}`;

const parseDateValue = (value) => {
  if (!value) return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const formatTripDate = (value) => {
  const parsed = parseDateValue(value);
  if (parsed) {
    return parsed.toLocaleDateString("en-IN", {
      weekday: "short",
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  }
  if (typeof value === "string" && value.trim()) return value.trim();
  return "Thu 11 Jun 2026";
};

const formatTripTime = (value) => {
  if (typeof value === "string" && value.trim()) return value.trim();
  const parsed = parseDateValue(value);
  if (parsed) {
    return parsed.toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
    });
  }
  return "21:40";
};

const getSeatDeckKey = (definition = {}) => {
  const explicitDeck = String(definition?.deck ?? "").toLowerCase();
  if (explicitDeck.includes("upper") || definition?.isUpper) return "UPPER";
  return "LOWER";
};

const isHorizontalSleeper = (definition = {}) => {
  const seatType = String(definition?.seatType ?? definition?.SeatType ?? "").toUpperCase();
  if (seatType.includes("VERTICAL")) return false;
  if (definition?.isSleeper || seatType.includes("HORIZONTAL") || (seatType.includes("SLEEPER") && !seatType.includes("SEATER"))) {
    return true;
  }
  return false;
};

const getSeatPrice = (seat, layoutPrice) =>
  normalizeAmount(seat?.priceInr ?? seat?.price ?? layoutPrice);

/* ── Build Deck Data ── */
const buildDeckData = (layout) => {
  const seatDefinitions = Array.isArray(layout?.seatDefinitions) &&
    layout.seatDefinitions.length > 0
    ? layout.seatDefinitions
    : Array.isArray(layout?.seats)
      ? layout.seats
      : [];

  const grouped = seatDefinitions.reduce((acc, def) => {
    const deckKey = getSeatDeckKey(def);
    if (!acc[deckKey]) acc[deckKey] = [];
    acc[deckKey].push(def);
    return acc;
  }, {});

  const entries = Object.entries(grouped);
  const isDualDeck = entries.length > 1;

  return entries
    .map(([deckKey, definitions], index) => {
      const explicitMeta =
        deckKey === "UPPER" ? layout?.deckMeta?.upper : layout?.deckMeta?.lower;
      const needsNormalization =
        !explicitMeta ||
        definitions.some(
          (item) =>
            item.laneIndex === undefined || item.trackIndex === undefined,
        );
      const normalizedDeck = needsNormalization
        ? normalizeDeckSeats(definitions, deckKey)
        : null;

      const resolvedDefs = normalizedDeck
        ? normalizedDeck.allItems
        : definitions;
      const resolvedMeta = normalizedDeck ? normalizedDeck.meta : explicitMeta;

      return {
        key: `${deckKey.toLowerCase()}-${index}`,
        title: isDualDeck
          ? deckKey === "UPPER"
            ? "UPPER DECK"
            : "LOWER DECK"
          : "BUS LAYOUT",
        isLower: deckKey !== "UPPER",
        definitions: resolvedDefs,
        meta: resolvedMeta,
        aisleAfterGridRow:
          resolvedMeta?.aisleAfterGridRow ??
          resolvedDefs[0]?.aisleAfterGridRow ??
          layout?.aisleAfterGridRow ??
          -1,
      };
    })
    .sort((a, b) => (a.isLower === b.isLower ? 0 : a.isLower ? -1 : 1));
};

const buildTitleFromRoute = (route) => {
  const from = route?.params?.from || route?.params?.sourceCity || "Hyderabad";
  const to = route?.params?.to || route?.params?.destinationCity || "Kadapa";
  return `${from} \u2192 ${to}`;
};

const buildSubtitleFromRoute = (route) => {
  const dateValue =
    route?.params?.dateValue || route?.params?.date ||
    route?.params?.travelDate || route?.params?.journeyDate ||
    route?.params?.departureDate;
  const timeValue =
    route?.params?.time || route?.params?.departureTime ||
    route?.params?.departureTimeUtc || route?.params?.departureHour;
  const operator =
    route?.params?.operatorName || route?.params?.bus?.operatorName || "CMR Express";
  return `${formatTripDate(dateValue)} \u2022 ${formatTripTime(timeValue)}\n${operator}`;
};



/* ── Dynamic Symmetrical Deck Container Card ── */
const DeckCardContainer = memo(
  ({
    deck,
    onPressSeat,
    selectedSeatSet,
    selectedPrice,
    layoutPrice,
    availableCanvasWidth,
    isSingleDeckView = false,
  }) => {
    const seats = deck.definitions || [];
    const meta = deck.meta || {};
    const passengerSeats = useMemo(
      () => seats.filter((s) => !s.isSpecial && !s.isExit),
      [seats],
    );
    const exits = useMemo(
      () => seats.filter((s) => Boolean(s.isExit)),
      [seats],
    );

    const totalCols = Math.max(1, Number(meta.totalLanes) || 3);
    const totalTracks = Math.max(1, Number(meta.totalTracks) || 1);
    const aisleAfterLanes = Array.isArray(meta.aisleAfterLanes)
      ? meta.aisleAfterLanes
      : [];
    const aisleSet = useMemo(() => new Set(aisleAfterLanes), [aisleAfterLanes]);
    const aisleCount = aisleAfterLanes.length;

    const CARD_INNER_PAD = isSingleDeckView ? 12 : 10;
    const COL_GAP = isSingleDeckView ? 5 : 4;
    const TRACK_GAP = 4;
    const AISLE_GAP = isSingleDeckView ? 14 : 10;
    const CANVAS_TOP_PAD = 10;

    const usableWidth = Math.max(
      100,
      availableCanvasWidth - CARD_INNER_PAD * 2,
    );
    const rawSlotW =
      (usableWidth -
        AISLE_GAP * aisleCount -
        COL_GAP * Math.max(0, totalCols - 1)) /
      totalCols;
    // Keep seat proportions sleek and consistent across Both, Lower, Upper, and 2+2 views
    const maxSlotW = isSingleDeckView ? 39 : 36;
    const slotW = Math.max(28, Math.min(maxSlotW, rawSlotW));

    const gridTotalW =
      slotW * totalCols +
      COL_GAP * Math.max(0, totalCols - 1) +
      AISLE_GAP * aisleCount;
    const resolvedCardWidth = Math.min(
      availableCanvasWidth,
      Math.max(isSingleDeckView ? 168 : 136, gridTotalW + CARD_INNER_PAD * 2),
    );
    const offsetX = Math.max(
      CARD_INNER_PAD,
      (resolvedCardWidth - gridTotalW) / 2,
    );

    const baseSeaterIconH = isSingleDeckView ? 30 : 28;
    const unitSlotH = baseSeaterIconH + SEAT_PRICE_BAND_HEIGHT;
    const trackStepH = unitSlotH + TRACK_GAP;

    const getLaneLeft = useCallback(
      (laneIdx) => {
        const clampedLane = Math.max(0, Math.min(totalCols - 1, laneIdx));
        let aislesBefore = 0;
        aisleSet.forEach((afterLane) => {
          if (clampedLane > afterLane) aislesBefore += 1;
        });
        return (
          offsetX +
          clampedLane * (slotW + COL_GAP) +
          aislesBefore * AISLE_GAP
        );
      },
      [AISLE_GAP, COL_GAP, aisleSet, offsetX, slotW, totalCols],
    );

    const getSpanWidth = useCallback(
      (spanCols = 1) => {
        if (spanCols <= 1) return slotW;
        return slotW * spanCols + COL_GAP * (spanCols - 1);
      },
      [COL_GAP, slotW],
    );

    const hasRearExit = exits.some((e) => e.isRearExit);
    const canvasBottomPad = hasRearExit ? 30 : 12;
    const actualCanvasHeight =
      totalTracks * trackStepH - TRACK_GAP + CANVAS_TOP_PAD + canvasBottomPad;

    return (
      <View
        style={[
          styles.deckCard,
          { width: resolvedCardWidth },
          BUS_SEAT_SHADOWS.card,
        ]}
      >
        <View style={styles.windshieldBar} />
        <DeckHeader title={deck.title} showDriver={deck.isLower} />

        <View style={[styles.deckCanvasWrapper, { height: actualCanvasHeight }]}>
          {passengerSeats.map((seat) => {
            const isSelected = selectedSeatSet.has(seat.seatCode);
            const seatPrice = getSeatPrice(seat, layoutPrice);
            const isFilteredOut =
              selectedPrice !== null &&
              selectedPrice !== seatPrice &&
              !seat.isBooked &&
              !isSelected;

            const laneIndex = seat.laneIndex ?? seat.gridRow ?? 0;
            const trackIndex = seat.trackIndex ?? seat.gridCol ?? 0;
            const laneSpan = Math.max(1, Number(seat.laneSpan) || 1);
            const trackSpan = Math.max(
              1,
              Number(seat.trackSpan) || (isHorizontalSleeper(seat) ? 2 : 1),
            );
            const isSleeper = Boolean(
              seat.isSleeper || isHorizontalSleeper(seat),
            );
            const isVerticalSleeper = Boolean(seat.isVerticalSleeper);

            const seatW = getSpanWidth(laneSpan);
            const seatH = trackSpan * trackStepH - TRACK_GAP;
            const left = getLaneLeft(laneIndex);
            const top = CANVAS_TOP_PAD + trackIndex * trackStepH;

            return (
              <SeatItem
                key={seat.seatCode}
                seat={seat}
                isSelected={isSelected}
                isFilteredOut={isFilteredOut}
                onPressSeat={onPressSeat}
                layoutPrice={layoutPrice}
                width={seatW}
                height={seatH}
                left={left}
                top={top}
                isSleeper={isSleeper}
                isVerticalSleeper={isVerticalSleeper}
                staggerIndex={trackIndex}
              />
            );
          })}

          {exits.map((exit) => {
            const laneIdx = exit.laneIndex ?? exit.gridRow ?? 0;
            const trackIdx = exit.trackIndex ?? exit.gridCol ?? 0;
            const markerTop = exit.isRearExit
              ? actualCanvasHeight - 26
              : CANVAS_TOP_PAD + trackIdx * trackStepH + 6;

            let markerLeft = getLaneLeft(laneIdx);
            if (
              exit.inAisleAfterLane !== null &&
              exit.inAisleAfterLane !== undefined
            ) {
              const beforeRight = getLaneLeft(exit.inAisleAfterLane) + slotW;
              const afterLeft = getLaneLeft(exit.inAisleAfterLane + 1);
              markerLeft = (beforeRight + afterLeft) / 2 - slotW / 2;
            }

            return (
              <ExitIndicator
                key={`exit-${exit.seatCode}-${laneIdx}-${trackIdx}`}
                type={exit.exitType}
                seatName={exit.seatName}
                width={slotW}
                height={24}
                left={markerLeft}
                top={markerTop}
                isRearExit={Boolean(exit.isRearExit)}
              />
            );
          })}
        </View>
      </View>
    );
  },
);

/* ══════════════════════════════════════════════════════════════
   ── Main Screen Component ──
   ══════════════════════════════════════════════════════════════ */
const SeaterSleeper2Plus1Standard = ({ navigation, route }) => {
  const { width: screenWidth } = Dimensions.get("window");
  const busId = route?.params?.busId ?? DEFAULT_BUS_ID;
  const seededLayout = useMemo(
    () => normalizeSeatLayoutPayload(route?.params?.seatLayout ?? null),
    [route?.params?.seatLayout],
  );
  const insets = useSafeAreaInsets();
  const bookingAttempt = route?.params?.bookingAttempt || null;
  const [holdClock, setHoldClock] = useState(Date.now());
  const [refreshingSeatAttempt, setRefreshingSeatAttempt] = useState(false);
  const [overlapDialogVisible, setOverlapDialogVisible] = useState(false);
  const [choosingReplacementSeats, setChoosingReplacementSeats] = useState(false);
  const activeOwnHold = isBusSeatHoldValid(bookingAttempt?.seatHold, holdClock);
  const ownHeldSeats = useMemo(
    () => activeOwnHold ? bookingAttempt?.heldSeatNames || [] : [],
    [activeOwnHold, bookingAttempt?.heldSeatNames],
  );

  const [layout, setLayout] = useState(seededLayout);
  const [loading, setLoading] = useState(!seededLayout);
  const [error, setError] = useState("");
  const [selectedSeats, setSelectedSeats] = useState([]);
  const [selectedPrice, setSelectedPrice] = useState(null);
  const [deckViewMode, setDeckViewMode] = useState("both");
  const layoutRef = useRef(layout);

  const [seatAreaSize, setSeatAreaSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    layoutRef.current = layout;
  }, [layout]);

  const handleSeatAreaLayout = (event) => {
    const { width, height } = event.nativeEvent.layout;
    if (Math.abs(width - seatAreaSize.width) > 5 || Math.abs(height - seatAreaSize.height) > 5) {
      setSeatAreaSize({ width, height });
    }
  };

  const fetchSeats = useCallback(
    async (showLoader = true) => {
      try {
        if (showLoader) setLoading(true);
        setError("");
        const data = await fetchSeatLayout(busId);
        setLayout(data);
      } catch (fetchError) {
        console.log(
          "Failed to load standard seat layout:",
          fetchError?.message || fetchError,
        );
        if (!layoutRef.current) {
          setLayout(null);
          setError("Unable to load seat layout.");
        }
      } finally {
        if (showLoader) setLoading(false);
      }
    },
    [busId],
  );

  useEffect(() => {
    if (!bookingAttempt?.seatHold?.expiresAt) return undefined;
    const timer = setInterval(() => setHoldClock(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [bookingAttempt?.seatHold?.expiresAt]);

  useEffect(() => {
    setSelectedSeats(activeOwnHold ? [...ownHeldSeats] : []);
    if (seededLayout) {
      setLayout(seededLayout);
      setLoading(false);
      return;
    }
    fetchSeats(true);
  }, [activeOwnHold, busId, fetchSeats, seededLayout]);

  const effectiveLayout = useMemo(() => {
    if (!layout || !activeOwnHold) return layout;
    const ownSeatSet = new Set(ownHeldSeats.map(String));
    return {
      ...layout,
      seats: (layout.seats || []).map((seat) =>
        ownSeatSet.has(String(seat?.seatCode))
          ? choosingReplacementSeats
            ? { ...seat, isBooked: true, isAvailable: false }
            : { ...seat, isBooked: false, isAvailable: true }
          : seat
      ),
    };
  }, [activeOwnHold, choosingReplacementSeats, layout, ownHeldSeats]);

  const seatMap = useMemo(
    () => new Map((effectiveLayout?.seats ?? []).map((seat) => [seat?.seatCode, seat])),
    [effectiveLayout],
  );

  const deckCards = useMemo(() => buildDeckData(effectiveLayout), [effectiveLayout]);
  const selectedSeatSet = useMemo(() => new Set(selectedSeats), [selectedSeats]);

  const lowerDeckData = useMemo(() => deckCards.find(d => d.isLower), [deckCards]);
  const upperDeckData = useMemo(() => deckCards.find(d => !d.isLower), [deckCards]);

  const priceFilters = useMemo(() => {
    const seatPrices = Array.from(
      new Set(
        (layout?.seats ?? [])
          .filter((seat) => !seat?.isSpecial)
          .map((seat) => getSeatPrice(seat, layout?.priceInr))
          .filter((price) => price > 0),
      ),
    );
    return seatPrices.sort((a, b) => a - b);
  }, [layout]);

  useEffect(() => {
    if (selectedPrice !== null && !priceFilters.includes(selectedPrice)) {
      setSelectedPrice(null);
    }
  }, [priceFilters, selectedPrice]);

  const totalPrice = useMemo(
    () =>
      selectedSeats.reduce((total, seatCode) => {
        const seat = seatMap.get(seatCode);
        return total + getSeatPrice(seat, layout?.priceInr);
      }, 0),
    [layout?.priceInr, seatMap, selectedSeats],
  );

  const title = useMemo(() => buildTitleFromRoute(route), [route]);
  const subtitle = useMemo(() => buildSubtitleFromRoute(route), [route]);
  const operatorName = useMemo(
    () => route?.params?.operatorName || route?.params?.bus?.operatorName || "CMR Express",
    [route],
  );
  const busRating = useMemo(
    () =>
      route?.params?.bus?.rating ??
      route?.params?.bus?.Rating ??
      route?.params?.bus?.starRating ??
      route?.params?.bus?.StarRating ??
      route?.params?.rating ??
      null,
    [route],
  );

  const handlePressSeat = useCallback((seatCode) => {
    if (!seatCode) return;
    setSelectedSeats((current) => {
      const seat = seatMap.get(seatCode);
      if (!seat || Boolean(seat?.isBooked)) return current;
      if (current.includes(seatCode)) {
        return current.filter((c) => c !== seatCode);
      }
      return [...current, seatCode];
    });
  }, [seatMap]);

  const handleNext = useCallback(async (seatOverride) => {
    const seatsToContinue = Array.isArray(seatOverride) ? seatOverride : selectedSeats;
    if (seatsToContinue.length === 0 || !navigation?.navigate || refreshingSeatAttempt) return;

    const seatSetChange = classifyBusSeatSetChange(
      bookingAttempt?.heldSeatNames || [],
      seatsToContinue,
    );
    const sameActiveSeatSet = activeOwnHold && seatSetChange === BUS_SEAT_SET_CHANGE.SAME_SET;
    if (activeOwnHold && seatSetChange === BUS_SEAT_SET_CHANGE.OVERLAPPING_CHANGED_SET) {
      setOverlapDialogVisible(true);
      return;
    }

    const isFullReplacement = Boolean(bookingAttempt && !sameActiveSeatSet);
    let nextBus = route?.params?.bus || {};
    let nextBusId = busId;
    let nextLayout = layout;
    let nextSeatMap = seatMap;

    if (isFullReplacement) {
      try {
        setRefreshingSeatAttempt(true);
        const searchRequest = bookingAttempt?.searchRequest ||
          route?.params?.searchRequest ||
          route?.params?.bus?.searchRequest;
        if (!searchRequest?.fromCityCode || !searchRequest?.toCityCode || !searchRequest?.departDate) {
          throw new Error("The original search session is unavailable. Please search for this trip again.");
        }
        const freshBuses = await searchBuses(searchRequest);
        const freshBus = findAuthoritativeBusMatch(freshBuses, route?.params?.bus || {});
        if (!freshBus) {
          throw new Error("This bus is no longer available in the latest search. Please choose another bus.");
        }

        const freshLayout = await fetchSeatLayout(freshBus);
        const freshSeatMap = new Map(
          (freshLayout?.seats || []).map((seat) => [String(seat?.seatCode), seat]),
        );
        const unavailableSeats = seatsToContinue.filter((seatCode) => {
          const seat = freshSeatMap.get(String(seatCode));
          return !seat || Boolean(seat?.isBooked) || seat?.isAvailable === false;
        });
        if (unavailableSeats.length > 0) {
          setLayout(freshLayout);
          setSelectedSeats((current) => current.filter((seatCode) => !unavailableSeats.includes(seatCode)));
          throw new Error(`Seat${unavailableSeats.length > 1 ? "s" : ""} ${unavailableSeats.join(", ")} became unavailable. Please choose another available seat.`);
        }

        nextBus = freshBus;
        nextBusId = freshBus?.busId ?? freshBus?.id ?? busId;
        nextLayout = freshLayout;
        nextSeatMap = freshSeatMap;
        console.log("[BusSeatChange] Fresh booking attempt prepared", {
          previousTraceId: bookingAttempt?.traceId,
          traceId: freshBus?.traceId,
          resultIndex: freshBus?.resultIndex,
          seats: seatsToContinue,
        });
      } catch (seatChangeError) {
        Alert.alert("Refresh seats", seatChangeError?.message || "Unable to refresh this bus for a new seat selection.");
        return;
      } finally {
        setRefreshingSeatAttempt(false);
      }
    }

    navigation.navigate("BordingNDroppingPoints", {
      ...route?.params,
      busId: nextBusId,
      bus: nextBus,
      traceId: nextBus?.traceId,
      resultIndex: nextBus?.resultIndex,
      srdvIndex: nextBus?.srdvIndex,
      seatLayout: nextLayout,
      selectedSeats: seatsToContinue,
      bookingAttempt: sameActiveSeatSet ? bookingAttempt : null,
      searchRequest: nextBus?.searchRequest || bookingAttempt?.searchRequest || route?.params?.searchRequest,
      replacementContact: isFullReplacement ? bookingAttempt?.contact || null : null,
      replacementPassengers: isFullReplacement ? bookingAttempt?.passengers || [] : [],
      rematchBoardingPoints: isFullReplacement,
      seatSelectionRouteName: "SeaterSleeper2Plus1Standard",
      selectedSeatDetails: seatsToContinue.map((seatCode) => {
        const seat = nextSeatMap.get(seatCode) || {};
        const rawPrice = getSeatPrice(seat, nextLayout?.priceInr);
        const rawBase = seat.Price?.BaseFare ?? seat.Price?.baseFare ?? seat.BaseFare ?? seat.baseFare ?? seat.SeatFare ?? rawPrice ?? 0;
        const rawGst = seat.Price?.GSTAmount ?? seat.Price?.gstAmount ?? seat.GSTAmount ?? seat.gstAmount ?? 0;
        return {
          seatCode,
          priceInr: rawPrice,
          baseFare: Number(rawBase),
          seatType: seat.SeatType ?? seat.seatType ?? "Seater",
          externalGst: Number(rawGst),
        };
      }),
      seatNumber: seatsToContinue.join(", "),
      boardingPoints:
        isFullReplacement ? [] : nextLayout?.boardingPoints ?? nextBus?.boardingPoints ?? [],
      droppingPoints:
        isFullReplacement ? [] : nextLayout?.droppingPoints ?? nextBus?.droppingPoints ?? [],
    });
  }, [activeOwnHold, bookingAttempt, busId, layout, navigation, ownHeldSeats, refreshingSeatAttempt, route?.params, seatMap, selectedSeats]);

  const numDecks = (lowerDeckData ? 1 : 0) + (upperDeckData ? 1 : 0);
  const availableCount = useMemo(
    () =>
      (effectiveLayout?.seats ?? []).filter(
        (seat) => !seat?.isSpecial && !seat?.isExit && !seat?.isBooked,
      ).length,
    [effectiveLayout],
  );

  // When a dual-deck bus has 4+ lanes (e.g., 2+2 Lower + Upper sleepers), default to single-deck tab on narrow viewports
  const hasWideDeck = useMemo(
    () =>
      (lowerDeckData?.meta?.totalLanes || 0) >= 4 ||
      (upperDeckData?.meta?.totalLanes || 0) >= 4,
    [lowerDeckData, upperDeckData],
  );

  useEffect(() => {
    if (numDecks === 2 && hasWideDeck && seatAreaSize.width > 0 && seatAreaSize.width < 390) {
      setDeckViewMode("lower");
    } else if (numDecks < 2) {
      setDeckViewMode("both");
    }
  }, [numDecks, hasWideDeck, seatAreaSize.width]);

  const effectiveViewMode = numDecks < 2 ? "both" : deckViewMode;
  const isSideBySide = numDecks === 2 && effectiveViewMode === "both";
  const measuredViewportW = seatAreaSize.width > 0 ? seatAreaSize.width : screenWidth;
  const deckGap = 12;
  const deckOuterPadding = 32;
  const availableDeckWidth = isSideBySide
    ? Math.max(136, Math.min(182, (measuredViewportW - deckOuterPadding - deckGap) / 2))
    : Math.min(300, Math.max(200, measuredViewportW - 44));

  const visibleLowerDeck =
    lowerDeckData && (effectiveViewMode === "both" || effectiveViewMode === "lower")
      ? lowerDeckData
      : null;
  const visibleUpperDeck =
    upperDeckData && (effectiveViewMode === "both" || effectiveViewMode === "upper")
      ? upperDeckData
      : null;

  const topSafeInset = Math.max(
    insets?.top || 0,
    Platform.OS === "android" ? StatusBar.currentHeight || 0 : 0,
  );
  const bottomSafeInset = insets?.bottom || 0;

  /* ── Render States ── */
  if (loading && !layout) {
    return (
      <View style={[styles.safeArea, { paddingTop: topSafeInset, paddingBottom: bottomSafeInset }]}>
        <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
        <SeatLayoutHeader
          title={title}
          subtitle={subtitle}
          onBackPress={() => navigation?.goBack?.()}
        />
        <View style={styles.centerContent}>
          <ActivityIndicator size="large" color={BUS_SEAT_COLORS.primaryRed} />
          <Text style={styles.statusText}>Loading seat layout...</Text>
        </View>
      </View>
    );
  }

  if (!layout) {
    return (
      <View style={[styles.safeArea, { paddingTop: topSafeInset, paddingBottom: bottomSafeInset }]}>
        <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
        <SeatLayoutHeader
          title={title}
          subtitle={subtitle}
          onBackPress={() => navigation?.goBack?.()}
        />
        <View style={styles.centerContent}>
          <Text style={styles.statusText}>{error || "Unable to load seat layout."}</Text>
          <Pressable onPress={() => fetchSeats(true)} style={styles.retryButton}>
            <Text style={styles.retryButtonText}>Retry</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.safeArea, { paddingTop: topSafeInset }]}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
      <View style={styles.screen}>
        {/* Fixed Top Content (Header, Legend, Filters) */}
        <View style={styles.fixedTopContent}>
          <SeatLayoutHeader
            title={title}
            subtitle={subtitle}
            onBackPress={() => navigation?.goBack?.()}
          />

          <SeatLegend />

          <SeatPriceFilters
            priceFilters={priceFilters}
            selectedPrice={selectedPrice}
            onSelectPrice={setSelectedPrice}
            availableCount={availableCount}
          />
        </View>

        {/* Flexible Seat Content Area */}
        <View style={styles.seatContent} onLayout={handleSeatAreaLayout}>
          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={styles.scrollContentContainer}
            showsVerticalScrollIndicator={false}
          >
            {numDecks === 2 ? (
              <View style={styles.deckTabsBar}>
                {[
                  { key: "both", label: "Both Decks" },
                  { key: "lower", label: "Lower" },
                  { key: "upper", label: "Upper" },
                ].map((tab) => {
                  const active = effectiveViewMode === tab.key;
                  return (
                    <Pressable
                      key={tab.key}
                      onPress={() => setDeckViewMode(tab.key)}
                      style={[
                        styles.deckTabPill,
                        active && styles.deckTabPillActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.deckTabText,
                          active && styles.deckTabTextActive,
                        ]}
                      >
                        {tab.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}

            <View
              style={[
                styles.decksRowContainer,
                !isSideBySide && styles.decksCenteredContainer,
              ]}
            >
              {visibleLowerDeck && (
                <DeckCardContainer
                  deck={visibleLowerDeck}
                  onPressSeat={handlePressSeat}
                  selectedSeatSet={selectedSeatSet}
                  selectedPrice={selectedPrice}
                  layoutPrice={layout?.priceInr}
                  availableCanvasWidth={availableDeckWidth}
                  isSingleDeckView={!isSideBySide}
                />
              )}

              {visibleUpperDeck && (
                <DeckCardContainer
                  deck={visibleUpperDeck}
                  onPressSeat={handlePressSeat}
                  selectedSeatSet={selectedSeatSet}
                  selectedPrice={selectedPrice}
                  layoutPrice={layout?.priceInr}
                  availableCanvasWidth={availableDeckWidth}
                  isSingleDeckView={!isSideBySide}
                />
              )}
            </View>
          </ScrollView>
        </View>

        {/* Flex Booking Footer */}
        <View>
          <SeatBottomSheet
            selectedSeats={selectedSeats}
            totalPrice={totalPrice}
            onNext={handleNext}
            disabled={selectedSeats.length === 0 || refreshingSeatAttempt}
            insets={insets}
            operatorName={operatorName}
            rating={busRating}
          />
        </View>

        <Modal
          visible={overlapDialogVisible}
          transparent
          animationType="fade"
          onRequestClose={() => setOverlapDialogVisible(false)}
        >
          <View style={styles.modalBackdrop}>
            <View style={styles.overlapDialog}>
              <View style={styles.overlapDialogIcon}>
                <Ionicons name="layers-outline" size={25} color={BUS_SEAT_COLORS.primaryRed} />
              </View>
              <Text style={styles.overlapDialogTitle}>Seat selection can't be combined</Text>
              <Text style={styles.overlapDialogText}>
                Your current seats are already reserved. Continue with them, choose a completely different seat set, or wait for the hold to expire.
              </Text>
              <Pressable
                style={styles.overlapPrimary}
                onPress={() => {
                  setChoosingReplacementSeats(false);
                  setSelectedSeats([...ownHeldSeats]);
                  setOverlapDialogVisible(false);
                  handleNext([...ownHeldSeats]);
                }}
              >
                <Text style={styles.overlapPrimaryText}>Continue with current seats</Text>
              </Pressable>
              <Pressable
                style={styles.overlapSecondary}
                onPress={() => {
                  setChoosingReplacementSeats(true);
                  setSelectedSeats([]);
                  setOverlapDialogVisible(false);
                }}
              >
                <Text style={styles.overlapSecondaryText}>Choose different seats</Text>
              </Pressable>
            </View>
          </View>
        </Modal>
      </View>
    </View>
  );
};

export default SeaterSleeper2Plus1Standard;

/* ══════════════════════════════════════════════════════════════
   ── Styles ──
   ══════════════════════════════════════════════════════════════ */
const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: BUS_SEAT_COLORS.cardSurface,
  },
  screen: {
    flex: 1,
    backgroundColor: "#E8EDF5",
  },
  fixedTopContent: {
    flexShrink: 0,
    backgroundColor: BUS_SEAT_COLORS.cardSurface,
  },
  seatContent: {
    flex: 1,
    minHeight: 0,
    overflow: "hidden",
    backgroundColor: "#E8EDF5",
  },
  scrollContentContainer: {
    paddingTop: 12,
    paddingBottom: 22,
    alignItems: "center",
  },
  centerContent: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
    backgroundColor: "#E8EDF5",
  },
  statusText: {
    marginTop: 12,
    color: BUS_SEAT_COLORS.textSecondary,
    fontSize: 15,
    textAlign: "center",
  },
  retryButton: {
    marginTop: 16,
    minWidth: 120,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 16,
    backgroundColor: BUS_SEAT_COLORS.primaryRed,
  },
  retryButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },
  deckTabsBar: {
    flexDirection: "row",
    alignSelf: "center",
    backgroundColor: BUS_SEAT_COLORS.cardSurface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#CBD5E1",
    padding: 3,
    marginBottom: 12,
    gap: 4,
  },
  deckTabPill: {
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: 16,
  },
  deckTabPillActive: {
    backgroundColor: BUS_SEAT_COLORS.primaryRed,
  },
  deckTabText: {
    fontSize: 11.5,
    fontWeight: "600",
    color: BUS_SEAT_COLORS.textSecondary,
  },
  deckTabTextActive: {
    color: "#FFFFFF",
    fontWeight: "700",
  },

  /* ── Responsive Decks Row Container ── */
  decksRowContainer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "flex-start",
    gap: 12,
    paddingHorizontal: 16,
    paddingBottom: 8,
    width: "100%",
  },
  decksCenteredContainer: {
    justifyContent: "center",
  },

  /* ── Deck Card Base Style (Bus Coach Silhouette) ── */
  deckCard: {
    backgroundColor: BUS_SEAT_COLORS.deckShellBg,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: "#CBD5E1",
    overflow: "hidden",
  },
  windshieldBar: {
    height: 4,
    width: "42%",
    alignSelf: "center",
    marginTop: 6,
    marginBottom: 2,
    borderRadius: 2,
    backgroundColor: "#E2E8F0",
  },
  deckCanvasWrapper: {
    position: "relative",
    width: "100%",
  },
  modalBackdrop: { flex: 1, justifyContent: "center", padding: 24, backgroundColor: "rgba(15,23,42,0.48)" },
  overlapDialog: { borderRadius: 24, padding: 22, backgroundColor: "#FFFFFF" },
  overlapDialogIcon: { width: 52, height: 52, borderRadius: 17, alignItems: "center", justifyContent: "center", backgroundColor: "#FFF1F2" },
  overlapDialogTitle: { marginTop: 16, color: "#0F172A", fontSize: 21, lineHeight: 27, fontWeight: "900" },
  overlapDialogText: { marginTop: 9, marginBottom: 20, color: "#64748B", fontSize: 14, lineHeight: 21 },
  overlapPrimary: { minHeight: 52, borderRadius: 16, alignItems: "center", justifyContent: "center", paddingHorizontal: 12, backgroundColor: BUS_SEAT_COLORS.primaryRed },
  overlapPrimaryText: { color: "#FFFFFF", fontSize: 15, fontWeight: "800" },
  overlapSecondary: { minHeight: 50, alignItems: "center", justifyContent: "center", marginTop: 6 },
  overlapSecondaryText: { color: BUS_SEAT_COLORS.primaryRed, fontSize: 14, fontWeight: "800" },
});
