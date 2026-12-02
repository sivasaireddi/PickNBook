import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, FlatList, Platform, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { searchAirports } from "../services/FlightService";
import { addRecentFlightAirport, loadRecentFlightAirports, normalizeRecentAirport } from "../utils/flightRecentAirports";

const RED = "#D4202E";
const INK = "#1A1216";
const MUTED = "#6B6168";
const LINE = "#E6E0DD";

const extractPlaces = (payload) => {
  const items = Array.isArray(payload) ? payload : payload?.data || payload?.results || payload?.places || payload?.items || [];
  if (!Array.isArray(items)) return [];
  const unique = new Map();
  items.map(normalizeRecentAirport).filter((airport) => airport.airportCode).forEach((airport) => {
    if (!unique.has(airport.airportCode)) unique.set(airport.airportCode, airport);
  });
  return Array.from(unique.values());
};

export default function FlightAirportSearchScreen({ route, navigation }) {
  const params = route?.params || {};
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [recents, setRecents] = useState([]);
  const [loading, setLoading] = useState(false);
  const sequenceRef = useRef(0);
  const lastRequestedQueryRef = useRef("");

  useEffect(() => {
    let active = true;
    loadRecentFlightAirports().then((items) => active && setRecents(items));
    return () => { active = false; sequenceRef.current += 1; };
  }, []);

  useEffect(() => {
    const normalizedQuery = query.trim().toLowerCase();
    if (!normalizedQuery) {
      sequenceRef.current += 1;
      lastRequestedQueryRef.current = "";
      setResults([]);
      setLoading(false);
      return undefined;
    }
    if (normalizedQuery === lastRequestedQueryRef.current) return undefined;
    const sequence = ++sequenceRef.current;

    const timer = setTimeout(async () => {
      if (normalizedQuery === lastRequestedQueryRef.current) return;
      lastRequestedQueryRef.current = normalizedQuery;
      setLoading(true);
      try {
        const response = await searchAirports(normalizedQuery, "all", 20);
        if (sequence === sequenceRef.current) setResults(extractPlaces(response));
      } catch {
        if (sequence === sequenceRef.current) setResults([]);
      } finally {
        if (sequence === sequenceRef.current) setLoading(false);
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [query]);

  const visibleAirports = useMemo(() => query.trim() ? results : recents, [query, recents, results]);

  const selectAirport = useCallback(async (airport) => {
    const safeAirport = normalizeRecentAirport(airport);
    await addRecentFlightAirport(safeAirport, recents);
    navigation.navigate("FlightScreen", {
      restoreSearchParams: params.searchDraft,
      flightAirportSelection: safeAirport,
      flightAirportSelectionTarget: params.target,
      flightAirportSelectionSegmentIndex: params.segmentIndex ?? null,
      flightAirportSelectionRequestId: params.selectionRequestId,
    });
  }, [navigation, params, recents]);

  const renderAirport = useCallback(({ item }) => (
    <TouchableOpacity style={styles.airportRow} activeOpacity={0.75} onPress={() => selectAirport(item)}>
      <View style={styles.iconCircle}><Ionicons name="airplane-outline" size={20} color={RED} /></View>
      <View style={styles.airportCopy}>
        <Text style={styles.city} numberOfLines={1}>{item.cityName || item.airportCode}</Text>
        <Text style={styles.airportName} numberOfLines={1}>{item.airportName || "Airport"}</Text>
      </View>
      <View style={styles.codeBadge}><Text style={styles.code}>{item.airportCode}</Text></View>
    </TouchableOpacity>
  ), [selectAirport]);

  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.back} hitSlop={10}>
          <Ionicons name="arrow-back" size={24} color={INK} />
        </TouchableOpacity>
        <View style={styles.searchBox}>
          <Ionicons name="search" size={20} color={MUTED} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            style={styles.input}
            placeholder="Search city, airport or IATA code"
            placeholderTextColor="#9A9297"
            autoFocus
            autoCorrect={false}
            autoCapitalize="characters"
            returnKeyType="search"
          />
          {query.length > 0 && Platform.OS === "android" && (
            <TouchableOpacity onPress={() => setQuery("")}><Ionicons name="close-circle" size={20} color="#9A9297" /></TouchableOpacity>
          )}
        </View>
      </View>
      <Text style={styles.sectionTitle}>{query.trim() ? "AIRPORTS" : "RECENT AIRPORTS"}</Text>
      {loading && visibleAirports.length === 0 ? (
        <View style={styles.center}><ActivityIndicator color={RED} /><Text style={styles.status}>Searching airports…</Text></View>
      ) : (
        <FlatList
          data={visibleAirports}
          renderItem={renderAirport}
          keyExtractor={(item) => item.airportCode}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[styles.list, { paddingBottom: Math.max(insets.bottom, 16) + 16 }]}
          ListEmptyComponent={<View style={styles.center}><Ionicons name="search-outline" size={40} color="#C8C1C4" /><Text style={styles.status}>{query.trim() ? "No airports found" : "Your recent airports will appear here"}</Text></View>}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#F8F7F6" },
  header: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 12, backgroundColor: "#FFFFFF", borderBottomWidth: 1, borderBottomColor: LINE },
  back: { width: 42, height: 42, alignItems: "center", justifyContent: "center", borderRadius: 21, backgroundColor: "#F5F3F2" },
  searchBox: { flex: 1, height: 48, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 14, borderWidth: 1, borderColor: LINE, borderRadius: 14, backgroundColor: "#FFFFFF" },
  input: { flex: 1, height: "100%", color: INK, fontSize: 15, fontWeight: "600" },
  sectionTitle: { marginHorizontal: 20, marginTop: 20, marginBottom: 10, color: MUTED, fontSize: 11, fontWeight: "800", letterSpacing: 1.1 },
  list: { paddingHorizontal: 16 },
  airportRow: { minHeight: 72, flexDirection: "row", alignItems: "center", paddingHorizontal: 14, paddingVertical: 10, marginBottom: 8, borderRadius: 16, borderWidth: 1, borderColor: LINE, backgroundColor: "#FFFFFF" },
  iconCircle: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: "#FFF0F2", marginRight: 12 },
  airportCopy: { flex: 1, minWidth: 0 }, city: { color: INK, fontSize: 16, fontWeight: "800" }, airportName: { color: MUTED, fontSize: 12, marginTop: 3 },
  codeBadge: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10, backgroundColor: "#F5F3F2" }, code: { color: INK, fontSize: 13, fontWeight: "900" },
  center: { flex: 1, minHeight: 220, alignItems: "center", justifyContent: "center", paddingHorizontal: 24 }, status: { color: MUTED, fontSize: 14, marginTop: 10, textAlign: "center" },
});
