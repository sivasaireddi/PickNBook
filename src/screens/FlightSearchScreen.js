import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Animated,
  Platform,
  Alert,
  ToastAndroid,
  TouchableOpacity,
  Pressable,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import DateTimePicker from "@react-native-community/datetimepicker";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useFlightSearch } from "../hooks/useFlightSearch";
import { startFlightSearchRequest } from "./dashboard/bottomTabScreens/flights/services/flightBookingService";
import { clearFlightBookingFlowState } from "./dashboard/bottomTabScreens/flights/services/flightBookingFlowStore";

import TravellerBottomSheet from "../bottomSheets/TravellerBottomSheet";
import CabinBottomSheet from "../bottomSheets/CabinBottomSheet";
import { TravelPrimaryButton, TravelSearchHero } from "../components/travelSearch/TravelSearchChrome";

import { theme } from "../theme/tokens";
import { scale } from "../utils/responsive";
import { normalizeCityName } from "../screens/dashboard/bottomTabScreens/flights/utils/flightUtils";

const getAirportCity = (airport, fallback) => {
  const code = airport?.airportCode || airport?.iataCode;
  return normalizeCityName(airport?.cityName || airport?.city || code || fallback);
};

// Reusable animated pressable - identical pattern to HotelsScreen
const AnimatedPressable = ({ children, style, onPress, disabled, activeScale = 0.95, wrapperStyle, ...pressableProps }) => {
  const scaleAnim = useRef(new Animated.Value(1)).current;
  return (
    <Pressable
      {...pressableProps}
      style={wrapperStyle}
      onPressIn={() => { if (disabled) return; Animated.spring(scaleAnim, { toValue: activeScale, useNativeDriver: true }).start(); }}
      onPressOut={() => { if (disabled) return; Animated.spring(scaleAnim, { toValue: 1, useNativeDriver: true }).start(); }}
      onPress={onPress}
      disabled={disabled}
    >
      <Animated.View style={[style, { transform: [{ scale: scaleAnim }] }]}>
        {children}
      </Animated.View>
    </Pressable>
  );
};

const TRIPS = [
  { id: "oneway", label: "One Way" },
  { id: "roundtrip", label: "Round Trip" },
  { id: "multicity", label: "Multi-city" },
];

export default function FlightSearchScreen({ navigation, route }) {
  const insets = useSafeAreaInsets();
  const {
    origin, setOrigin,
    destination, setDestination,
    departureDate, setDepartureDate,
    returnDate, setReturnDate,
    multiCitySegments, setMultiCitySegments,
    addMultiCitySegment, removeMultiCitySegment, updateMultiCitySegment,
    travellers, updateTravellers,
    cabinClass, setCabinClass,
    tripType, setTripType,
    swapAirports, validate,
  } = useFlightSearch();

  // Entrance animations — identical to HotelsScreen
  const cardTranslateY = useRef(new Animated.Value(35)).current;
  const cardOpacity   = useRef(new Animated.Value(0)).current;
  const cardScale     = useRef(new Animated.Value(0.98)).current;

  // Sheet states
  const [showTravellerSheet, setShowTravellerSheet]     = useState(false);
  const [showCabinSheet, setShowCabinSheet]             = useState(false);

  // DatePicker states
  const [showDatePicker, setShowDatePicker]     = useState(false);
  const [datePickerMode, setDatePickerMode]     = useState("departure");
  const [datePickerSegIndex, setDatePickerSegIndex] = useState(0);

  const [searching, setSearching] = useState(false);
  const restoredSearchRef = useRef(false);
  const handledAirportSelectionRef = useRef(null);
  const searchLaunchRef = useRef(false);

  useEffect(() => {
    const saved = route?.params?.restoreSearchParams;
    if (!saved || restoredSearchRef.current) return;
    restoredSearchRef.current = true;
    if (saved.origin) setOrigin(saved.origin);
    if (saved.destination) setDestination(saved.destination);
    if (saved.date || saved.departureDate) setDepartureDate(new Date(saved.date || saved.departureDate));
    if (saved.returnDate) setReturnDate(new Date(saved.returnDate));
    if (saved.tripType) setTripType(saved.tripType);
    if (saved.travelClass || saved.cabinClass) setCabinClass(saved.travelClass || saved.cabinClass);
    if (saved.travellers) updateTravellers(saved.travellers);
    else updateTravellers({ adults: saved.adults, children: saved.children, infants: saved.infants });
    if (Array.isArray(saved.multiCitySegments) && saved.multiCitySegments.length >= 2) {
      setMultiCitySegments(saved.multiCitySegments.map((segment) => ({
        ...segment,
        date: new Date(segment.date || segment.departureDate),
        departureDate: new Date(segment.date || segment.departureDate),
      })));
    }
  }, [route?.params?.restoreSearchParams, setOrigin, setDestination, setDepartureDate, setReturnDate, setTripType, setCabinClass, updateTravellers, setMultiCitySegments]);

  useEffect(() => {
    const selectedAirport = route?.params?.flightAirportSelection;
    const requestId = route?.params?.flightAirportSelectionRequestId;
    if (!selectedAirport || !requestId || handledAirportSelectionRef.current === requestId) return;
    handledAirportSelectionRef.current = requestId;
    const target = route?.params?.flightAirportSelectionTarget;
    const segmentIndex = route?.params?.flightAirportSelectionSegmentIndex;
    if (Number.isInteger(segmentIndex) && segmentIndex >= 0) {
      updateMultiCitySegment(segmentIndex, target, selectedAirport);
    } else if (target === "destination") {
      setDestination(selectedAirport);
    } else {
      setOrigin(selectedAirport);
    }
  }, [route?.params?.flightAirportSelection, route?.params?.flightAirportSelectionRequestId, route?.params?.flightAirportSelectionTarget, route?.params?.flightAirportSelectionSegmentIndex, setDestination, setOrigin, updateMultiCitySegment]);

  useEffect(() => {
    Animated.parallel([
      Animated.timing(cardOpacity,    { toValue: 1, duration: 500, useNativeDriver: true }),
      Animated.spring(cardTranslateY, { toValue: 0, friction: 7, tension: 40, useNativeDriver: true }),
      Animated.spring(cardScale,      { toValue: 1, friction: 7, tension: 40, useNativeDriver: true }),
    ]).start();
  }, []);

  useEffect(() => navigation.addListener("focus", () => {
    searchLaunchRef.current = false;
    setSearching(false);
  }), [navigation]);

  const showToast = (msg) => {
    if (Platform.OS === "android") ToastAndroid.show(msg, ToastAndroid.SHORT);
    else Alert.alert("Notice", msg, [{ text: "OK" }]);
  };

  const formatDate = (d) => {
    if (!d) return "";
    const dt = d instanceof Date ? d : new Date(d);
    return dt.toLocaleDateString("en-IN", { weekday: "short", month: "short", day: "numeric" });
  };

  const formatYear = (d) => {
    if (!d) return "";
    const dt = d instanceof Date ? d : new Date(d);
    return String(dt.getFullYear());
  };

  const serializeSearchDraft = useCallback(() => ({
    origin,
    destination,
    departureDate: departureDate instanceof Date ? departureDate.toISOString() : departureDate,
    returnDate: returnDate instanceof Date ? returnDate.toISOString() : returnDate,
    tripType,
    travellers,
    cabinClass,
    multiCitySegments: multiCitySegments.map((segment) => ({
      ...segment,
      date: segment.date instanceof Date ? segment.date.toISOString() : segment.date,
      departureDate: segment.departureDate instanceof Date ? segment.departureDate.toISOString() : segment.departureDate,
    })),
  }), [origin, destination, departureDate, returnDate, tripType, travellers, cabinClass, multiCitySegments]);

  const openAirportSearch = useCallback((target, segmentIndex = null) => {
    navigation.navigate("FlightAirportSearchScreen", {
      target,
      segmentIndex,
      selectionRequestId: `airport-${Date.now()}-${segmentIndex ?? "main"}-${target}`,
      searchDraft: serializeSearchDraft(),
    });
  }, [navigation, serializeSearchDraft]);

  const handleDateChange = (event, selectedDate) => {
    if (Platform.OS === "android") setShowDatePicker(false);
    if (selectedDate) {
      if (datePickerMode === "multicity") {
        updateMultiCitySegment(datePickerSegIndex, "date", selectedDate);
      } else if (datePickerMode === "departure") {
        setDepartureDate(selectedDate);
        if (returnDate && selectedDate > returnDate) {
          const nd = new Date(selectedDate); nd.setDate(nd.getDate() + 1); setReturnDate(nd);
        }
      } else { setReturnDate(selectedDate); }
    }
  };

  const handleOpenDepartureDate = useCallback(() => { setDatePickerMode("departure"); setShowDatePicker(true); }, []);
  const handleOpenReturnDate    = useCallback(() => {
    if (tripType === "oneway") setTripType("roundtrip");
    setDatePickerMode("return"); setShowDatePicker(true);
  }, [tripType, setTripType]);
  const handleOpenMultiCityDate = (i) => { setDatePickerMode("multicity"); setDatePickerSegIndex(i); setShowDatePicker(true); };

  const handleSearchFlights = () => {
    if (searchLaunchRef.current) return;
    const { isValid, message } = validate();
    if (!isValid) { showToast(message || "Please check your search parameters."); return; }
    searchLaunchRef.current = true;
    setSearching(true);
    try {
      const depDateString = departureDate ? (departureDate instanceof Date ? departureDate.toISOString().slice(0, 10) : String(departureDate)) : "";
      const retDateString = tripType === "roundtrip" && returnDate
        ? (returnDate instanceof Date ? returnDate.toISOString().slice(0, 10) : String(returnDate))
        : null;
      const isMultiCity   = String(tripType).toLowerCase() === "multicity";
      const formattedSegments = multiCitySegments.map((s) => ({
        origin: s.origin?.airportCode || "", destination: s.destination?.airportCode || "",
        from:   s.origin?.airportCode || "", to:          s.destination?.airportCode || "",
        date:          s.date instanceof Date ? s.date.toISOString().slice(0, 10) : String(s.date || depDateString),
        departureDate: s.date instanceof Date ? s.date.toISOString().slice(0, 10) : String(s.date || depDateString),
      }));
      const searchParams = {
        from:   isMultiCity ? formattedSegments[0].origin                                  : (origin?.airportCode      || ""),
        to:     isMultiCity ? formattedSegments[formattedSegments.length - 1].destination  : (destination?.airportCode || ""),
        origin:      isMultiCity ? multiCitySegments[0].origin                                        : origin,
        destination: isMultiCity ? multiCitySegments[multiCitySegments.length - 1].destination        : destination,
        date: depDateString, departureDate: depDateString, returnDate: retDateString, tripType,
        journeyType: isMultiCity ? 3 : (tripType === "roundtrip" ? 2 : 1),
        multiCitySegments: isMultiCity ? multiCitySegments : [],
        formattedSegments: isMultiCity ? formattedSegments : [],
        adults: travellers.adults, children: travellers.children, infants: travellers.infants,
        travellers, travelClass: cabinClass, cabinClass,
        ...(isMultiCity ? { segments: formattedSegments } : {}),
      };
      void clearFlightBookingFlowState();
      const serializableParams = {
        ...searchParams, date: depDateString, departureDate: depDateString, returnDate: retDateString,
        multiCitySegments: isMultiCity ? multiCitySegments.map((s) => ({
          ...s,
          date:          s.date instanceof Date ? s.date.toISOString().slice(0, 10) : String(s.date || depDateString),
          departureDate: s.date instanceof Date ? s.date.toISOString().slice(0, 10) : String(s.date || depDateString),
        })) : [],
      };
      const searchRequestId = startFlightSearchRequest(searchParams);
      const navPayload = { searchParams: serializableParams, searchRequestId, ...serializableParams };
      if (navigation && typeof navigation.navigate === "function") navigation.navigate("FlightListingScreen", navPayload);
    } catch (err) {
      let msg = "Failed to process search.";
      if (err?.status === 503) msg = "Flight service is temporarily unavailable. Please try again.";
      else if (err?.status === 404) msg = "Flight service backend is offline. Please try again later.";
      else if (err?.message) msg = err.message;
      if (Platform.OS === "android") ToastAndroid.show(msg, ToastAndroid.LONG);
      else Alert.alert("Search Failed", msg);
      searchLaunchRef.current = false;
      setSearching(false);
    }
  };

  const totalTravellers = travellers.adults + travellers.children + travellers.infants;

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: (Platform.OS === "ios" ? 84 : 64) + insets.bottom + 24 },
        ]}
        keyboardShouldPersistTaps="handled"
        bounces={false}
        showsVerticalScrollIndicator={false}
      >

        {/* Compact flight-search hero */}
        <TravelSearchHero
          image={require("../../assets/flightBanner.png")}
          title="Find your next flight"
          compact
          onBack={() => navigation?.canGoBack?.() ? navigation.goBack() : navigation.navigate?.("DashBoard")}
        />

        {/* Search card with a modest overlap below the hero */}
        <View style={styles.cardContainer}>
          <Animated.View style={[styles.card, { opacity: cardOpacity, transform: [{ translateY: cardTranslateY }, { scale: cardScale }] }]}>
            {/* Trip Type segmented control */}
            <View style={styles.segmentedRow}>
              {TRIPS.map((trip) => {
                const isActive = tripType === trip.id;
                return (
                  <TouchableOpacity key={trip.id} style={[styles.segTab, isActive && styles.segTabActive]} onPress={() => setTripType(trip.id)} activeOpacity={0.75} accessibilityRole="button" accessibilityState={{ selected: isActive }} accessibilityLabel={trip.label}>
                    <Text style={[styles.segLabel, isActive && styles.segLabelActive]}>{trip.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {tripType === "multicity" ? (
              <>
                {multiCitySegments.map((segment, index) => (
                  <View key={`flight-segment-${index}`} style={styles.multiSegmentCard}>
                    <View style={styles.multiHeader}>
                      <Text style={styles.multiFlightLabel}>{`FLIGHT ${index + 1}`}</Text>
                      {multiCitySegments.length > 2 ? (
                        <TouchableOpacity onPress={() => removeMultiCitySegment(index)} hitSlop={10} accessibilityLabel={`Remove flight ${index + 1}`}>
                          <Ionicons name="close-circle-outline" size={scale(18)} color={theme.colors.redDeep} />
                        </TouchableOpacity>
                      ) : null}
                    </View>
                    <View style={styles.multiRouteRow}>
                      <AnimatedPressable wrapperStyle={styles.multiAirportHalf} style={styles.multiAirport} activeScale={0.97} onPress={() => openAirportSearch("origin", index)}>
                        <Text style={styles.multiFieldLabel}>From</Text>
                        <Text style={[styles.multiCityName, !segment.origin && styles.emptyField]} numberOfLines={1}>{getAirportCity(segment.origin, "Select city")}</Text>
                        {segment.origin?.airportCode ? <Text style={styles.multiAirportCode}>{segment.origin.airportCode}</Text> : null}
                      </AnimatedPressable>
                      <Ionicons name="arrow-forward" size={scale(18)} color="#6B6670" />
                      <AnimatedPressable wrapperStyle={styles.multiAirportHalf} style={[styles.multiAirport, styles.multiAirportRight]} activeScale={0.97} onPress={() => openAirportSearch("destination", index)}>
                        <Text style={[styles.multiFieldLabel, styles.alignRight]}>To</Text>
                        <Text style={[styles.multiCityName, styles.alignRight, !segment.destination && styles.emptyField]} numberOfLines={1}>{getAirportCity(segment.destination, "Select city")}</Text>
                        {segment.destination?.airportCode ? <Text style={[styles.multiAirportCode, styles.alignRight]}>{segment.destination.airportCode}</Text> : null}
                      </AnimatedPressable>
                    </View>
                    <AnimatedPressable style={styles.multiDateRow} activeScale={0.98} onPress={() => handleOpenMultiCityDate(index)}>
                      <Ionicons name="calendar-outline" size={scale(18)} color="#6B6670" />
                      <View style={styles.multiDateText}><Text style={styles.fieldLabel}>DEPARTURE</Text><Text style={styles.dateValue}>{formatDate(segment.date)}</Text></View>
                      <Text style={styles.inlineYear}>{formatYear(segment.date)}</Text>
                      <Ionicons name="chevron-forward" size={scale(18)} color="#6B6670" />
                    </AnimatedPressable>
                  </View>
                ))}
                {multiCitySegments.length < 6 ? (
                  <TouchableOpacity style={styles.addFlightButton} onPress={addMultiCitySegment} activeOpacity={0.75}>
                    <Ionicons name="add" size={scale(18)} color={theme.colors.redDeep} /><Text style={styles.addFlightText}>Add another flight</Text>
                  </TouchableOpacity>
                ) : null}
                <View style={styles.optionsRow}>
                  <AnimatedPressable wrapperStyle={styles.optionHalf} style={styles.compactOption} activeScale={0.97} onPress={() => setShowTravellerSheet(true)}>
                    <Ionicons name="person-outline" size={scale(20)} color="#6B6670" /><View style={styles.optionTextContainer}><Text style={styles.fieldLabel}>TRAVELLERS</Text><Text style={styles.optionValue}>{`${totalTravellers} ${totalTravellers > 1 ? "Travellers" : "Adult"}`}</Text></View><Ionicons name="chevron-down" size={scale(16)} color="#6B6670" />
                  </AnimatedPressable>
                  <AnimatedPressable wrapperStyle={styles.optionHalf} style={styles.compactOption} activeScale={0.97} onPress={() => setShowCabinSheet(true)}>
                    <Ionicons name="business-outline" size={scale(20)} color="#6B6670" /><View style={styles.optionTextContainer}><Text style={styles.fieldLabel}>CLASS</Text><Text style={styles.optionValue}>{cabinClass}</Text></View><Ionicons name="chevron-down" size={scale(16)} color="#6B6670" />
                  </AnimatedPressable>
                </View>
                <TravelPrimaryButton label="Search flights" onPress={handleSearchFlights} loading={searching} disabled={searching} />
              </>
            ) : (
              <>
                {/* FROM / TO */}
                <View style={styles.routeCard}>
                  <AnimatedPressable accessibilityRole="button" accessibilityLabel={`Select departure airport${origin?.airportCode ? `, ${getAirportCity(origin, "")} ${origin.airportCode}` : ""}`} style={styles.stackedAirportBlock} activeScale={0.97} onPress={() => openAirportSearch("origin")}>
                    <Text style={styles.fieldLabel}>FROM</Text>
                    <View style={styles.airportValueRow}><Text style={[styles.cityName, !origin && styles.emptyField]} numberOfLines={1}>{getAirportCity(origin, "Select city")}</Text>{origin?.airportCode ? <Text style={styles.codePill}>{origin.airportCode}</Text> : null}</View>
                  </AnimatedPressable>
                  <View style={styles.routeDivider} />
                  <AnimatedPressable accessibilityRole="button" accessibilityLabel={`Select arrival airport${destination?.airportCode ? `, ${getAirportCity(destination, "")} ${destination.airportCode}` : ""}`} style={styles.stackedAirportBlock} activeScale={0.97} onPress={() => openAirportSearch("destination")}>
                    <Text style={styles.fieldLabel}>TO</Text>
                    <View style={styles.airportValueRow}><Text style={[styles.cityName, !destination && styles.emptyField]} numberOfLines={1}>{getAirportCity(destination, "Select city")}</Text>{destination?.airportCode ? <Text style={styles.codePill}>{destination.airportCode}</Text> : null}</View>
                  </AnimatedPressable>
                  <AnimatedPressable accessibilityRole="button" accessibilityLabel="Swap departure and arrival airports" style={styles.swapButton} activeScale={0.88} onPress={swapAirports}><Ionicons name="swap-vertical" size={scale(19)} color={theme.colors.redDeep} /></AnimatedPressable>
                </View>

                {/* Boarding-pass perforation divider */}
                {/* DEPARTURE / RETURN */}
                <View style={styles.dateRow}>
                  <AnimatedPressable wrapperStyle={styles.optionHalf} accessibilityRole="button" accessibilityLabel={`Departure date, ${departureDate ? formatDate(departureDate) : "not selected"}`} style={styles.dateBlock} activeScale={0.96} onPress={handleOpenDepartureDate}>
                    <Text style={styles.fieldLabel}>DEPARTURE</Text>
                    <Text style={[styles.dateValue, !departureDate && styles.datePlaceholder]}>{departureDate ? formatDate(departureDate) : "Select date"}</Text>
                    <Text style={styles.dateYear}>{formatYear(departureDate)}</Text>
                  </AnimatedPressable>
                  <AnimatedPressable wrapperStyle={styles.optionHalf} accessibilityRole="button" accessibilityLabel={tripType === "roundtrip" && returnDate ? `Return date, ${formatDate(returnDate)}` : "Add return date"} style={[styles.dateBlock, tripType === "oneway" && styles.returnDateEmpty]} activeScale={0.96} onPress={handleOpenReturnDate}>
                    <Text style={styles.fieldLabel}>RETURN</Text>
                    {tripType === "roundtrip" && returnDate
                      ? <><Text style={styles.dateValue}>{formatDate(returnDate)}</Text><Text style={styles.dateYear}>{formatYear(returnDate)}</Text></>
                      : <Text style={styles.addReturnText}>+ Add return</Text>}
                  </AnimatedPressable>
                </View>

                {/* TRAVELLERS */}
                <View style={styles.optionsRow}>
                  <AnimatedPressable wrapperStyle={styles.optionHalf} accessibilityRole="button" accessibilityLabel={`${totalTravellers} ${totalTravellers > 1 ? "travellers" : "adult"}`} style={styles.compactOption} activeScale={0.97} onPress={() => setShowTravellerSheet(true)}><Ionicons name="person-outline" size={scale(20)} color="#6B6670" /><View style={styles.optionTextContainer}><Text style={styles.fieldLabel}>TRAVELLERS</Text><Text style={styles.optionValue}>{`${totalTravellers} ${totalTravellers > 1 ? "Travellers" : "Adult"}`}</Text></View><Ionicons name="chevron-down" size={scale(16)} color="#6B6670" /></AnimatedPressable>
                  <AnimatedPressable wrapperStyle={styles.optionHalf} accessibilityRole="button" accessibilityLabel={`Cabin class, ${cabinClass}`} style={styles.compactOption} activeScale={0.97} onPress={() => setShowCabinSheet(true)}><Ionicons name="business-outline" size={scale(20)} color="#6B6670" /><View style={styles.optionTextContainer}><Text style={styles.fieldLabel}>CLASS</Text><Text style={styles.optionValue}>{cabinClass}</Text></View><Ionicons name="chevron-down" size={scale(16)} color="#6B6670" /></AnimatedPressable>
                </View>

                {/* Search Flights button — same gradient / height / radius / shadow as HotelsScreen */}
                <TravelPrimaryButton label="Search flights" onPress={handleSearchFlights} loading={searching} disabled={searching} />
              </>
            )}
          </Animated.View>

        </View>
      </ScrollView>

      {/* DatePicker — logic fully preserved */}
      {showDatePicker && (
        <DateTimePicker
          value={datePickerMode === "multicity" ? multiCitySegments[datePickerSegIndex]?.date || new Date() : datePickerMode === "departure" ? departureDate || new Date() : returnDate || new Date()}
          mode="date"
          display={Platform.OS === "ios" ? "spinner" : "default"}
          minimumDate={datePickerMode === "multicity" && datePickerSegIndex > 0 ? multiCitySegments[datePickerSegIndex - 1]?.date || new Date() : datePickerMode === "departure" ? new Date() : departureDate || new Date()}
          onChange={handleDateChange}
          accentColor={theme.colors.redDeep}
        />
      )}

      {/* Bottom Sheets — fully preserved */}
      <TravellerBottomSheet visible={showTravellerSheet} travellers={travellers} onClose={() => setShowTravellerSheet(false)} onApply={(u) => updateTravellers(u)} />
      <CabinBottomSheet visible={showCabinSheet} selectedCabin={cabinClass} onClose={() => setShowCabinSheet(false)} onSelectCabin={(s) => setCabinClass(s)} />
    </View>
  );
}

const styles = StyleSheet.create({
  // Outer container
  container:     { flex: 1, backgroundColor: theme.colors.cloud },
  scrollContent: { paddingBottom: scale(32) },

  // Banner — mirrors HotelsScreen exactly
  headerBannerContainer: { overflow: "hidden", borderBottomLeftRadius: scale(20), borderBottomRightRadius: scale(20) },
  headerBackground:      { width: "100%" },
  headerBackgroundImage: { resizeMode: "cover" },
  headerGradient:        { flex: 1, paddingBottom: scale(24) },
  headerRow:             { flexDirection: "row", alignItems: "center", paddingHorizontal: scale(16) },

  // Back button — identical to HotelsScreen
  backButton: { width: 40, height: 40, borderRadius: 20, backgroundColor: "#FFFFFF", alignItems: "center", justifyContent: "center", shadowColor: "#0F172A", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.05, shadowRadius: 8, elevation: 3 },

  // Compact white surface with a modest overlap below the hero.
  cardContainer: { marginHorizontal: theme.spacing.md, marginTop: -theme.spacing.xl },
  card: { backgroundColor: theme.colors.card, borderRadius: scale(20), padding: theme.spacing.md, shadowColor: theme.colors.ink, shadowOffset: { width: 0, height: scale(5) }, shadowOpacity: 0.07, shadowRadius: scale(12), elevation: 3 },

  // Segmented trip-type control
  segmentedRow:  { flexDirection: "row", backgroundColor: theme.colors.cloud, borderRadius: scale(12), padding: scale(3), marginBottom: theme.spacing.sm, borderWidth: 1, borderColor: theme.colors.line },
  segTab:        { flex: 1, paddingHorizontal: 2, alignItems: "center", justifyContent: "center", borderRadius: scale(9), minHeight: 44 },
  segTabActive:  { backgroundColor: theme.colors.card, borderWidth: 1, borderColor: "#F1D5DA", shadowColor: theme.colors.ink, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 5, elevation: 2 },
  segLabel:      { fontSize: scale(12), fontWeight: "500", color: "#8992A9" },
  segLabelActive:{ fontWeight: "700", color: theme.colors.redDeep },

  routeCard:        { position: "relative", borderRadius: scale(16), backgroundColor: "#FAF8F8", borderWidth: 1, borderColor: "#E8E1E1", marginBottom: theme.spacing.sm },
  stackedAirportBlock: { minHeight: scale(68), justifyContent: "center", paddingHorizontal: scale(16), paddingRight: scale(70) },
  routeDivider: { height: 1, backgroundColor: "#E8E1E1" },
  airportValueRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", minWidth: 0 },
  fieldLabel:       { fontSize: scale(9), fontWeight: "800", color: "#94A3B8", letterSpacing: 0.7, textTransform: "uppercase", marginBottom: scale(2) },
  cityName:         { flexShrink: 1, fontSize: scale(17), fontWeight: "800", color: theme.colors.ink, marginBottom: scale(1) },
  emptyField:       { color: "#9CA3AF", fontWeight: "500" },
  codePill: { marginLeft: scale(10), paddingHorizontal: scale(11), paddingVertical: scale(6), borderRadius: scale(9), backgroundColor: "#F0EDED", color: "#302C31", fontSize: scale(12), fontWeight: "800" },

  swapButton: { position: "absolute", right: scale(60), top: scale(51), width: scale(40), height: scale(40), borderRadius: scale(20), backgroundColor: theme.colors.card, borderWidth: 1, borderColor: "#E8E1E1", justifyContent: "center", alignItems: "center", shadowColor: theme.colors.ink, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 5, elevation: 3, zIndex: 2 },

  // Boarding-pass perforation divider
  perforationDivider:  { flexDirection: "row", alignItems: "center", height: scale(16), position: "relative", overflow: "hidden", marginBottom: scale(2) },
  perforationHoleLeft: { width: scale(16), height: scale(16), borderRadius: scale(8), backgroundColor: "#F4F3F1", position: "absolute", left: -scale(8), zIndex: 2 },
  perforationHoleRight:{ width: scale(16), height: scale(16), borderRadius: scale(8), backgroundColor: "#F4F3F1", position: "absolute", right: -scale(8), zIndex: 2 },
  dashedLine:          { flex: 1, height: 1, borderStyle: "dashed", borderWidth: 1, borderColor: "#E7E9F2", marginHorizontal: scale(12) },

  // Date row
  dateRow:      { flexDirection: "row", gap: scale(10), marginBottom: theme.spacing.sm },
  dateBlock:    { minHeight: scale(76), justifyContent: "center", paddingHorizontal: scale(14), borderRadius: scale(15), backgroundColor: "#FAF8F8", borderWidth: 1, borderColor: "#E8E1E1" },
  returnDateEmpty: { borderStyle: "dashed", borderColor: "#D9BFC2" },
  dateValue:    { fontSize: scale(15), fontWeight: "800", color: "#17141A" },
  dateYear: { marginTop: scale(1), fontSize: scale(11), color: "#777079" },
  datePlaceholder:{ color: "#9CA3AF", fontWeight: "500" },
  addReturnText:  { fontSize: scale(13), fontWeight: "700", color: "#B4182A" },

  optionsRow: { flexDirection: "row", gap: scale(10), marginBottom: scale(10) },
  optionHalf: { flex: 1 },
  compactOption: { flexDirection: "row", alignItems: "center", minHeight: scale(62), backgroundColor: "#FAF8F8", borderWidth: 1, borderColor: "#E8E1E1", borderRadius: scale(15), paddingHorizontal: scale(12), gap: scale(8) },
  optionTextContainer:{ flex: 1 },
  optionValue:        { fontSize: scale(13), fontWeight: "600", color: "#1F2937" },

  multiSegmentCard: { borderRadius: scale(15), borderWidth: 1, borderColor: "#E8E1E1", backgroundColor: "#FAF8F8", overflow: "hidden", marginBottom: scale(10) },
  multiHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: scale(14), paddingTop: scale(11) },
  multiFlightLabel: { fontSize: scale(9), fontWeight: "800", letterSpacing: 1.1, color: "#777079" },
  multiRouteRow: { flexDirection: "row", alignItems: "center", paddingHorizontal: scale(14), paddingBottom: scale(11) },
  multiAirportHalf: { flex: 1, minWidth: 0 },
  multiAirport: { minHeight: scale(48), justifyContent: "center" },
  multiAirportRight: { alignItems: "flex-end" },
  multiFieldLabel: { fontSize: scale(9), fontWeight: "700", color: "#777079", marginBottom: scale(3) },
  multiCityName: { fontSize: scale(15), fontWeight: "800", color: "#17141A" },
  multiAirportCode: { marginTop: scale(2), fontSize: scale(10), fontWeight: "700", color: "#777079" },
  alignRight: { textAlign: "right" },
  multiDateRow: { minHeight: scale(55), borderTopWidth: 1, borderTopColor: "#E8E1E1", backgroundColor: "#FFFFFF", flexDirection: "row", alignItems: "center", paddingHorizontal: scale(14), gap: scale(10) },
  multiDateText: { flex: 1 },
  inlineYear: { fontSize: scale(11), color: "#777079" },
  addFlightButton: { minHeight: scale(50), borderWidth: 1, borderStyle: "dashed", borderColor: "#D9BFC2", borderRadius: scale(14), flexDirection: "row", alignItems: "center", justifyContent: "center", gap: scale(7), marginBottom: scale(10) },
  addFlightText: { color: theme.colors.redDeep, fontSize: scale(13), fontWeight: "700" },

  // Search button — identical gradient / height / radius / shadow to HotelsScreen
  searchButtonWrapper: { marginTop: scale(1), shadowColor: "rgba(192,39,45,0.25)", shadowOffset: { width: 0, height: scale(4) }, shadowOpacity: 1, shadowRadius: scale(9), elevation: 3 },
  searchButtonGradient:{ borderRadius: scale(19), height: scale(38), justifyContent: "center", alignItems: "center" },
  searchButtonContent: { flexDirection: "row", justifyContent: "center", alignItems: "center", gap: scale(5) },
  searchButtonText:    { color: "#FFFFFF", fontSize: scale(13), fontWeight: "700" },

});
