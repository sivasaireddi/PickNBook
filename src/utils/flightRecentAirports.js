import * as SecureStore from "expo-secure-store";

const STORAGE_KEY = "picknbook.flight.recentAirports";
const MAX_RECENTS = 4;

export const normalizeRecentAirport = (airport) => ({
  airportCode: String(airport?.airportCode || airport?.iataCode || airport?.AirportCode || airport?.IataCode || "").trim().toUpperCase(),
  cityName: String(airport?.cityName || airport?.city || airport?.CityName || airport?.City || "").trim(),
  airportName: String(airport?.airportName || airport?.name || airport?.AirportName || airport?.Name || "").trim(),
  airportId: String(airport?.airportId || airport?.id || airport?.AirportId || "").trim(),
  country: String(airport?.country || airport?.countryName || airport?.Country || airport?.CountryName || "").trim(),
});

const airportIdentity = (airport) => normalizeRecentAirport(airport).airportCode;

export async function loadRecentFlightAirports() {
  try {
    const raw = await SecureStore.getItemAsync(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.map(normalizeRecentAirport).filter((airport) => airport.airportCode).slice(0, MAX_RECENTS);
  } catch {
    return [];
  }
}

export async function addRecentFlightAirport(airport, current = []) {
  const normalized = normalizeRecentAirport(airport);
  if (!normalized.airportCode) return current;
  const identity = airportIdentity(normalized);
  const next = [normalized, ...current.filter((item) => airportIdentity(item) !== identity)].slice(0, MAX_RECENTS);
  try {
    await SecureStore.setItemAsync(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Recents are an optional convenience and must never block selection.
  }
  return next;
}
