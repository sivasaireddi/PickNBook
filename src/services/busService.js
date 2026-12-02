import axios from "axios";
import Constants from "expo-constants";
import { getStoredAuthToken } from "../utils/authSession";
import { API_BASE_URL } from "../constants/config";
import { getExitType, isSpecialSeatItem } from "../utils/seatExit";
import { classifySeatGeometry, normalizeDeckSeats } from "../utils/busSeatGrid";

const runtimeEnv = Constants?.expoConfig?.extra || Constants?.manifest?.extra || {};
let BASE_URL = API_BASE_URL;


const client = axios.create({
  baseURL: BASE_URL,
  timeout: 120000, // 2 minutes timeout to prevent ECONNABORTED for slow responses
  headers: {
    Accept: "application/json",
    // Some edge/WAF configurations reject requests without a User-Agent.
    "User-Agent": "PickNBook/1.0 (React Native)",
  },
});

const formatApiTime = (dateTime) => {
  if (!dateTime) return "";
  if (dateTime.includes("T")) {
    return dateTime.split("T")[1].substring(0, 5);
  }
  return dateTime.substring(0, 5);
};

const formatDuration = (minutes) => {
  if (!minutes && minutes !== 0) return "";
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return `${hours}h ${mins}m`;
};

// Add interceptor to include auth token in all requests to support lookup by busId
let lastSearchResults = {
  traceId: "",
  buses: [],
};

const redactBusLog = (value) => {
  if (Array.isArray(value)) return value.map(redactBusLog);
  if (!value || typeof value !== "object") return value;
  const hiddenKeys = ["authorization", "token", "password", "phone", "email", "idnumber", "address"];
  return Object.fromEntries(Object.entries(value).map(([key, child]) => {
    const normalizedKey = key.toLowerCase();
    if (normalizedKey.includes("blockkey")) {
      const blockKey = String(child || "");
      return [key, blockKey ? `[PRESENT:...${blockKey.slice(-3)}]` : "[MISSING]"];
    }
    return [
      key,
      hiddenKeys.some((hidden) => normalizedKey.includes(hidden))
        ? "[REDACTED]"
        : redactBusLog(child),
    ];
  }));
};

const busFlowLog = (stage, data) => {
  if (data === undefined) console.log(`[BusFlow] ${stage}`);
  else {
    const safeData = redactBusLog(data);
    try {
      // Metro collapses nested objects to [Object]. Serialize the payload so
      // the complete supplier response is visible in the console.
      console.log(`[BusFlow] ${stage}:`, JSON.stringify(safeData, null, 2));
    } catch {
      console.log(`[BusFlow] ${stage}:`, safeData);
    }
  }
};

const busFlowError = (stage, error) => busFlowLog(`${stage} ERROR`, {
  message: error?.message,
  status: error?.response?.status,
  response: error?.response?.data,
});

/**
 * Search cities for autocomplete via GET /api/Places?query={cityName}&tripType=bus
 */
export async function searchCities(query = "", options = {}) {
  busFlowLog("CITY SEARCH START", { query });
  const trimmed = String(query || "").trim();
  if (!trimmed) return [];

  try {
    const response = await client.get("/api/Places", {
      params: { query: trimmed, tripType: "bus" },
    });

    const payload = response.data;
    busFlowLog("CITY SEARCH RESPONSE", payload);
    // The Places endpoint has returned both a raw array and wrapped payloads
    // across environments. Keep the screen contract stable: always return an
    // array of places.
    if (Array.isArray(payload)) return payload;
    const wrappedLists = [
      payload?.data,
      payload?.results,
      payload?.places,
      payload?.items,
      payload?.cities,
    ];
    return wrappedLists.find(Array.isArray) || [];
  } catch (error) {
    busFlowError("CITY SEARCH", error);
    const requestUrl = `${BASE_URL.replace(/\/+$/, "")}/api/Places?query=${encodeURIComponent(trimmed)}&tripType=bus`;
    const details = {
      code: error?.code,
      url: requestUrl,
      status: error?.response?.status,
      response: error?.response?.data,
    };
    console.error("[BusService] searchCities error:", error?.message, details);
    if (options.throwOnError) throw error;
    return [];
  }
}

const getSuggestionCityName = (item) => {
  const direct = item?.city || item?.cityName || "";
  if (direct) return String(direct).split(",")[0].trim();

  const description = item?.description || item?.label || item?.name || "";
  const parts = String(description).split(",").map((part) => part.trim()).filter(Boolean);
  return parts.length >= 2 ? parts[1] : (parts[0] || "");
};

export async function resolveBusCity(cityName) {
  const requestedName = String(cityName || "").trim();
  if (!requestedName) return null;

  const suggestions = await searchCities(requestedName);
  const exactMatch = suggestions.find((item) =>
    getSuggestionCityName(item).toLowerCase() === requestedName.toLowerCase()
  );
  const match = exactMatch || suggestions[0];
  if (!match) return null;

  const resolvedName = getSuggestionCityName(match) || requestedName;
  const cityId = String(
    match?.cityCode || match?.cityId || match?.code || match?.place_id || match?.id || ""
  ).trim();

  if (!cityId) return null;

  return {
    cityId,
    cityName: resolvedName,
    label: resolvedName,
    stateName: String(match?.stateName || match?.state || "").trim(),
  };
}

/**
 * Resolves a city object or name/code string to a numeric city code.
 * If it's a name, it queries the search-cities API to find the corresponding code.
 */
async function resolveCityCode(city) {
  if (!city) return "";

  if (typeof city === "object") {
    return String(city.cityId || city.code || city.cityCode || city.id || "").trim();
  }

  const trimmed = String(city).trim();
  // If it's already a numeric code, return it directly
  if (/^\d+$/.test(trimmed)) {
    return trimmed;
  }

  // Otherwise, it's a city name. Query the search-cities API to get its code
  try {
    const cities = await searchCities(trimmed);

    const match = cities.find(
      (c) => String(c.cityName || c.name || "").toLowerCase().trim() === trimmed.toLowerCase()
    ) || cities[0];

    if (match) {
      const code = String(match.cityId || match.code || match.cityCode || match.id || "").trim();
      return code;
    }
  } catch (error) {
    console.warn(`[BusService] Failed to resolve city code for "${trimmed}":`, error.message);
  }

  return "";
}

/**
 * Search buses via POST /api/BusBookings/search
 */
export async function searchBuses(params = {}, options = {}) {
  busFlowLog("BUS SEARCH START", params);
  try {
    const fromCity = params.fromCityCode ?? params.fromCity ?? params.from;
    const toCity = params.toCityCode ?? params.toCity ?? params.to;
    const departDate = params.departDate;

    // Resolve codes asynchronously
    const fromCode = await resolveCityCode(fromCity);
    const toCode = await resolveCityCode(toCity);

    // Normalize date format from DD-MM-YYYY (or other formats) to YYYY-MM-DD
    let normalizedDate = "";
    if (departDate) {
      const trimmedDate = String(departDate).trim();
      if (/^\d{4}-\d{2}-\d{2}$/.test(trimmedDate)) {
        normalizedDate = trimmedDate;
      } else {
        const dmyMatch = trimmedDate.match(/^(\d{2})[-/](\d{2})[-/](\d{4})$/);
        if (dmyMatch) {
          const [_, day, month, year] = dmyMatch;
          normalizedDate = `${year}-${month}-${day}`;
        } else {
          const d = new Date(trimmedDate);
          if (!Number.isNaN(d.getTime())) {
            const year = d.getFullYear();
            const month = String(d.getMonth() + 1).padStart(2, "0");
            const day = String(d.getDate()).padStart(2, "0");
            normalizedDate = `${year}-${month}-${day}`;
          } else {
            normalizedDate = trimmedDate;
          }
        }
      }
    }

    const payload = {
      fromCityCode: fromCode,
      toCityCode: toCode,
      departDate: normalizedDate,
    };

    busFlowLog("BUS SEARCH REQUEST", payload);

    const response = await client.post("/api/BusBookings/search", payload, options);

    const responseData = response.data || {};
    busFlowLog("BUS SEARCH RESPONSE", responseData);

    // Extract traceId and buses list
    const rawTraceId = responseData.traceId ?? responseData.TraceId ?? "";
    let traceId = rawTraceId !== "" ? String(rawTraceId).trim() : "";
    let rawBuses =
      responseData.Result ||
      responseData.result ||
      responseData.buses ||
      responseData.results ||
      responseData.busResults ||
      responseData.data ||
      [];

    if (Array.isArray(responseData)) {
      rawBuses = responseData;
    }

    if (!traceId && Array.isArray(rawBuses) && rawBuses.length > 0) {
      traceId = String(rawBuses[0].traceId || rawBuses[0].TraceId || "").trim();
    }

    // Map raw buses to the fields expected by the UI search card
    const mappedBuses = (Array.isArray(rawBuses) ? rawBuses : []).map((bus, idx) => {
      // Ensure ResultIndex is preserved as a long numeric string
      const resultIndex =
        bus.resultIndex !== undefined && bus.resultIndex !== null
          ? String(bus.resultIndex).trim()
          : (bus.ResultIndex !== undefined && bus.ResultIndex !== null
            ? String(bus.ResultIndex).trim()
            : "");

      const boardingPoints = (bus.BoardingPoints ?? bus.boardingPoints ?? []).map(point => ({
        ...point,
        time: formatApiTime(point.Time ?? point.time)
      }));
      const droppingPoints = (bus.DroppingPoints ?? bus.droppingPoints ?? []).map(point => ({
        ...point,
        time: formatApiTime(point.Time ?? point.time)
      }));
      const firstBoarding = boardingPoints[0]?.Name ?? boardingPoints[0]?.name ?? "";
      const firstDropping = droppingPoints[0]?.Name ?? droppingPoints[0]?.name ?? "";

      const rawPrice = bus.B2CDisplayFare ?? bus.b2cDisplayFare ?? bus.DisplayFare ?? bus.priceInr ?? bus.price ?? bus.fare ?? (Array.isArray(bus.Price) && bus.Price[0]?.PublishedFare) ?? 0;
      const priceInr = Number(rawPrice);

      const busIdVal = bus.Id ?? bus.id ?? bus.busId ?? bus.busID ?? idx + 1;

      return {
        ...bus,
        // Preserve the exact normalized request that produced this trace.
        // Seat replacement must never reconstruct it from display labels.
        searchRequest: { ...payload },
        // Storing bus Id for URLs
        busId: busIdVal,
        id: busIdVal,
        Id: busIdVal,
        b2cDisplayFare: priceInr,
        // UI expect fields mappings
        operatorName:
          bus.TravelsName ??
          bus.travelsName ??
          bus.operatorName ??
          bus.operator ??
          bus.travelName ??
          "Operator",
        busType: bus.BusType ?? bus.busType ?? bus.type ?? "Bus",
        departureTime: formatApiTime(bus.DepartureTime ?? bus.departureTimeUtc ?? bus.departureTime ?? bus.depTime),
        arrivalTime: formatApiTime(bus.ArrivalTime ?? bus.arrivalTimeUtc ?? bus.arrivalTime ?? bus.arrTime),
        departureDateTime: bus.DepartureTime ?? bus.departureTimeUtc ?? bus.departureTime ?? bus.depTime ?? "",
        arrivalDateTime: bus.ArrivalTime ?? bus.arrivalTimeUtc ?? bus.arrivalTime ?? bus.arrTime ?? "",
        duration: formatDuration(bus.Duration ?? bus.duration),
        availableSeats: bus.AvailableSeats !== undefined ? Number(bus.AvailableSeats) : (bus.availableSeats ?? bus.seatsAvailable ?? 0),
        totalSeats: bus.TotalSeats !== undefined ? Number(bus.TotalSeats) : (bus.totalSeats ?? bus.totalSeat ?? 0),
        priceInr: Number.isNaN(priceInr) ? 0 : priceInr,
        boardingPoint: firstBoarding,
        droppingPoint: firstDropping,
        boardingPoints: boardingPoints,
        droppingPoints: droppingPoints,
        // Save parameters required for Block/Book
        traceId: bus.traceId ?? bus.TraceId ?? traceId,
        resultIndex: resultIndex,
        srdvIndex: bus.srdvIndex ?? bus.SrdvIndex ?? idx,
      };
    });

    // Save in-memory cache
    lastSearchResults = {
      traceId: traceId,
      buses: mappedBuses,
    };

    busFlowLog("BUS SEARCH NORMALIZED", { traceId, busCount: mappedBuses.length });

    return mappedBuses;
  } catch (error) {
    busFlowError("BUS SEARCH", error);
    console.error("[BusService] searchBuses error:", error?.message, error?.response?.data);
    throw error;
  }
}

/**
 * Get seat layout via POST /api/BusBookings/seat-layout
 */
/**
 * Helper to recursively flatten layout response structures and extract valid seat objects,
 * while discarding nested layout metadata properties like row/column dimensions.
 */
function flattenSeats(data) {
  const result = [];

  function recurse(item) {
    if (!item) return;

    if (Array.isArray(item)) {
      item.forEach(recurse);
    } else if (typeof item === "object") {
      // Check if this is a seat object itself
      const seatCode =
        item.seatCode ??
        item.SeatCode ??
        item.SeatName ??
        item.seatName ??
        item.seatNo ??
        item.SeatNo ??
        item.code ??
        item.seatNumber;

      const keys = Object.keys(item);

      if (seatCode) {
        result.push(item);
      } else {
        // Recurse into nested container objects
        keys.forEach((key) => {
          if (typeof item[key] === "object" && item[key] !== null) {
            recurse(item[key]);
          }
        });
      }
    }
  }

  recurse(data);
  return result;
}

/**
 * Get seat layout via POST /api/BusBookings/seat-layout
 */
export async function getSeatLayout({ traceId, resultIndex, srdvIndex }) {
  const cleanTraceId = String(traceId || "").trim();
  const cleanResultIndex = resultIndex !== undefined && resultIndex !== null ? String(resultIndex).trim() : "";
  const cleanSrdvIndex = String(srdvIndex !== undefined && srdvIndex !== null ? srdvIndex : "").trim();

  const innerPayload = {
    traceId: cleanTraceId,
    resultIndex: cleanResultIndex,
    srdvIndex: cleanSrdvIndex,
    TraceId: cleanTraceId,
    ResultIndex: cleanResultIndex,
    SrdvIndex: cleanSrdvIndex,
  };

  const payload = {
    ...innerPayload,
    request: innerPayload,
  };

  busFlowLog("SEAT LAYOUT REQUEST", payload);

  try {
    const response = await client.post("/api/BusBookings/seat-layout", payload);

    const layoutData = response.data || {};
    const normalizedData = layoutData.data || layoutData.result || layoutData.response || layoutData;

    // Resolve raw Result (Lower Deck) and ResultUpperSeat (Upper Deck)
    const rawLower = layoutData.Result ?? layoutData.result ?? normalizedData.Result ?? normalizedData.result ?? (Array.isArray(normalizedData) ? normalizedData : []);
    const rawUpper = layoutData.ResultUpperSeat ?? layoutData.resultUpperSeat ?? normalizedData.ResultUpperSeat ?? normalizedData.resultUpperSeat ?? null;

    const lowerSeats = flattenSeats(rawLower);
    const upperSeats = rawUpper ? flattenSeats(rawUpper).map((s) => ({ ...s, IsUpper: true, isUpper: true, deck: "UPPER" })) : [];
    const rawSeats = [...lowerSeats, ...upperSeats];

    // Map each raw seat object to standard layout props while preserving coordinate topology
    const mappedSeats = rawSeats.map((seat, index) => {
      const seatCode = String(
        seat.SeatName ??
        seat.seatName ??
        seat.seatCode ??
        seat.seatNumber ??
        seat.code ??
        `S${index + 1}`
      ).trim();

      const seatName = String(seat.SeatName ?? seat.seatName ?? seatCode).trim();

      const exitType = getExitType(seatName);
      const isExit = Boolean(exitType);
      const isSpecial = isSpecialSeatItem(seatName);

      // Check for string boolean values: "true" means available, "false" means booked.
      const isBooked =
        isSpecial ||
        seat.SeatStatus === "false" ||
        seat.seatStatus === "false" ||
        seat.isBooked === true ||
        seat.booked === true ||
        String(seat.status).toLowerCase() === "booked" ||
        String(seat.status).toLowerCase() === "blocked";

      const priceObj = seat.Price || seat.price || {};
      const baseFare = Number(priceObj.BaseFare ?? priceObj.baseFare ?? seat.BaseFare ?? seat.baseFare ?? seat.SeatFare ?? seat.Fare ?? seat.fare ?? 0);
      const externalGst = Number(priceObj.GSTAmount ?? priceObj.gstAmount ?? priceObj.Tax ?? priceObj.tax ?? seat.GSTAmount ?? seat.Tax ?? seat.gstAmount ?? seat.tax ?? 0);
      const displayFare = Number(priceObj.B2CDisplayFare ?? priceObj.b2cDisplayFare ?? seat.B2CDisplayFare ?? seat.b2cDisplayFare ?? (baseFare + externalGst));
      const priceInr = displayFare || (baseFare + externalGst) || 0;

      // Extract coordinates directly (RowNo -> row, ColumnNo -> column)
      const rawRow = Number(seat.RowNo ?? seat.rowNo ?? seat.Row ?? seat.row ?? 0);
      const rawCol = Number(seat.ColumnNo ?? seat.columnNo ?? seat.Column ?? seat.column ?? 0);

      const isUpper = Boolean(
        seat.IsUpper === true ||
        seat.isUpper === true ||
        String(seat.IsUpper).toLowerCase() === "true" ||
        String(seat.isUpper).toLowerCase() === "true" ||
        String(seat.Deck ?? "").toLowerCase().includes("upper") ||
        (seatCode.toUpperCase().startsWith("U") && !seatCode.toUpperCase().startsWith("UN"))
      );

      let gender = "available";
      if (
        seat.IsLadiesSeat === true ||
        seat.isLadiesSeat === true ||
        String(seat.IsLadiesSeat).toLowerCase() === "true" ||
        String(seat.isLadiesSeat).toLowerCase() === "true" ||
        String(seat.gender).toLowerCase() === "female" ||
        String(seat.gender).toLowerCase() === "f"
      ) {
        gender = "female";
      } else if (
        seat.IsMalesSeat === true ||
        seat.isMalesSeat === true ||
        String(seat.IsMalesSeat).toLowerCase() === "true" ||
        String(seat.isMalesSeat).toLowerCase() === "true" ||
        String(seat.gender).toLowerCase() === "male" ||
        String(seat.gender).toLowerCase() === "m"
      ) {
        gender = "male";
      }

      const geom = classifySeatGeometry({
        ...seat,
        seatCode,
        isExit,
        exitType,
      });

      return {
        ...seat,
        seatCode,
        seatName,
        seatType: geom.seatType,
        seatKind: geom.seatKind,
        baseFare,
        externalGst,
        displayFare,
        priceInr,
        isBooked,
        isExit,
        exitType: geom.exitType,
        exitLabel: geom.exitLabel,
        isSpecial,
        row: rawRow,
        column: rawCol,
        gender,
        isUpper,
        isSleeper: geom.isSleeper,
        isVerticalSleeper: geom.isVerticalSleeper,
        trackSpan: geom.trackSpan,
        laneSpan: geom.laneSpan,
        width: Number(seat.Width ?? seat.width ?? 1),
        height: Number(seat.Height ?? seat.height ?? 1),
      };
    });

    // Ã¢â€â‚¬Ã¢â€â‚¬ Independent Per-Deck Coordinate & Layout Mapping Ã¢â€â‚¬Ã¢â€â‚¬
    if (typeof __DEV__ !== "undefined" && __DEV__) {
      const specialRecords = mappedSeats.filter((seat) => seat.isSpecial);
      console.log("[BusFlow] SEAT LAYOUT RECORD COUNTS:", {
        rawRecordCount: mappedSeats.length,
        passengerSeatCount: mappedSeats.length - specialRecords.length,
        specialRecordCount: specialRecords.length,
        exitRecordCount: specialRecords.filter((seat) => seat.isExit).length,
      });
      specialRecords.forEach((seat) => console.log("[BusFlow] SPECIAL SEAT RECORD:", {
        seatName: seat.seatName,
        row: seat.row,
        column: seat.column,
        width: seat.width,
        height: seat.height,
        deck: seat.isUpper ? "upper" : "lower",
        isSpecial: seat.isSpecial,
        isExit: seat.isExit,
        exitType: seat.exitType,
      }));
    }

    const lowerRawSeats = mappedSeats.filter((s) => !s.isUpper);
    const upperRawSeats = mappedSeats.filter((s) => s.isUpper);

    const lowerNormalized = normalizeDeckSeats(lowerRawSeats, "LOWER");
    const upperNormalized = normalizeDeckSeats(upperRawSeats, "UPPER");

    const normalizedAllSeats = [
      ...lowerNormalized.allItems,
      ...upperNormalized.allItems,
    ];

    const maxOverallRows = Math.max(
      lowerNormalized.meta.totalLanes || 0,
      upperNormalized.meta.totalLanes || 0,
    );
    const maxOverallCols = Math.max(
      lowerNormalized.meta.totalTracks || 0,
      upperNormalized.meta.totalTracks || 0,
    );

    const globalAisleAfterGridRow =
      lowerNormalized.meta.aisleAfterGridRow !== undefined &&
      lowerNormalized.meta.aisleAfterGridRow !== -1
        ? lowerNormalized.meta.aisleAfterGridRow
        : (upperNormalized.meta.aisleAfterGridRow ?? -1);

    const is2Plus2Detected =
      lowerNormalized.meta.totalLanes >= 4 || upperNormalized.meta.totalLanes >= 4;

    const activePassengerSeats = normalizedAllSeats.filter((s) => !s.isSpecial);
    const layoutTypeStr = is2Plus2Detected
      ? "2+2 seater coach geometry"
      : "2+1 vertical coach geometry";

    const finalLayout = {
      ...normalizedData,
      seats: normalizedAllSeats,
      seatCount: activePassengerSeats.length,
      layoutType: layoutTypeStr,
      variant: is2Plus2Detected ? "2plus2" : "2plus1",
      totalGridRows: maxOverallRows,
      totalGridCols: maxOverallCols,
      aisleAfterGridRow: globalAisleAfterGridRow,
      deckMeta: {
        lower: lowerNormalized.meta,
        upper: upperNormalized.meta,
      },
    };

    busFlowLog("SEAT LAYOUT NORMALIZED", {
      traceId: cleanTraceId,
      resultIndex: cleanResultIndex,
      seatCount: activePassengerSeats.length,
      layoutType: layoutTypeStr,
    });

    return finalLayout;
  } catch (error) {
    busFlowError("SEAT LAYOUT", error);
    console.error("[BusService] getSeatLayout error:", error?.message, error?.response?.data);
    throw error;
  }
}

/**
 * Helper to get seat layout by busId using cached search results
 */
export async function fetchSeatLayoutByBusId(busId) {
  const cachedBus = lastSearchResults.buses.find(
    (b) => String(b.busId) === String(busId)
  );

  if (cachedBus) {
    return getSeatLayout({
      traceId: cachedBus.traceId,
      resultIndex: cachedBus.resultIndex,
      srdvIndex: cachedBus.srdvIndex,
    });
  }

  throw new Error("Search session not found. Please try searching again.");
}

/**
 * Retrieve Boarding & Dropping points via POST /api/BusBookings/boarding-points (no auth header)
 */
export async function getBoardingPoints(payload) {
  busFlowLog("BOARDING/DROPPING REQUEST", payload);
  try {
    const response = await client.post("/api/BusBookings/boarding-points", payload);

    const data = response?.data;
    busFlowLog("BOARDING/DROPPING RESPONSE", data);
    const inner = data?.Result ?? data?.result ?? data?.data ?? data ?? {};
    const bp = inner.BoardingPoints ?? inner.BoardingPointsDetails ?? inner.boardingPoints ?? data?.BoardingPoints ?? [];
    const dp = inner.DroppingPoints ?? inner.DroppingPointsDetails ?? inner.droppingPoints ?? data?.DroppingPoints ?? [];
    return response.data;
  } catch (error) {
    busFlowError("BOARDING/DROPPING", error);
    console.error("[BusService] getBoardingPoints error:", error?.message, error?.response?.data);
    throw error;
  }
}

/**
 * Block seats via POST /api/BusBookings/block (no auth header)
 */
export async function blockSeats(payload) {
  busFlowLog("SEAT BLOCK REQUEST", payload);
  try {
    // Make request without Authorization header
    const response = await client.post("/api/BusBookings/block", payload);
    busFlowLog("SEAT BLOCK RESPONSE", response.data);
    return response.data;
  } catch (error) {
    busFlowError("SEAT BLOCK", error);
    console.error("[BusService] blockSeats error:", error?.message, error?.response?.data);
    throw error;
  }
}



/**
 * Option B: Book seats via POST /api/BusBookings/book (with auth header)
 */
export async function bookSeats(arg1, arg2, arg3) {
  try {
    let payload = arg1;
    let authToken = arg2;
    if (typeof arg1 === "number" || typeof arg1 === "string") {
      payload = arg2;
      authToken = arg3;
    }

    // Strip out markupAmount from seats if present
    if (payload && Array.isArray(payload.seats)) {
      payload.seats = payload.seats.map((s) => {
        if (typeof s === "object" && s !== null) {
          const { markupAmount, MarkupAmount, ...rest } = s;
          return rest;
        }
        return s;
      });
    }

    const token = authToken || (await getStoredAuthToken());
    const headers = token ? { Authorization: `Bearer ${token}` } : {};

    busFlowLog("BUS BOOK REQUEST", payload);

    const response = await client.post("/api/BusBookings/book", payload, {
      headers,
    });
    busFlowLog("BUS BOOK RESPONSE", response.data);
    return response.data;
  } catch (error) {
    busFlowError("BUS BOOK", error);
    console.error("[BusService] bookSeats error:", error?.message, error?.response?.data);
    throw error;
  }
}

/**
 * Fetch all bus bookings for the logged-in user via GET /api/BusBookings/bookings
 */
export async function getMyBusBookings(authToken) {
  busFlowLog("MY BUS BOOKINGS START");
  try {
    const token = authToken || (await getStoredAuthToken());
    if (!token) {
      throw new Error("No authentication token found. Please log in.");
    }


    const response = await client.get("/api/BusBookings/bookings", {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    busFlowLog("MY BUS BOOKINGS RESPONSE", response.data);

    return response.data || [];
  } catch (error) {
    busFlowError("MY BUS BOOKINGS", error);
    console.error("[BusService] getMyBusBookings error:", error?.message, error?.response?.data);
    throw error;
  }
}

/**
 * Fetch the authoritative, non-destructive cancellation quote.
 * GET /api/BusBookings/bookings/{bookingId}/cancellation-quote?passengerIds=1,2
 */
export async function getBusCancellationQuote(bookingId, passengerIds = [], authToken) {
  const token = authToken || (await getStoredAuthToken());
  if (!token) throw new Error("Please sign in to review cancellation details.");

  const cleanId = Number(bookingId);
  if (!Number.isInteger(cleanId) || cleanId <= 0) throw new Error("A valid booking is required.");

  const ids = (Array.isArray(passengerIds) ? passengerIds : [passengerIds])
    .map(Number)
    .filter((id) => Number.isInteger(id) && id > 0);
  const query = ids.length > 0 ? `?passengerIds=${encodeURIComponent(ids.join(","))}` : "";
  const response = await client.get(`/api/BusBookings/bookings/${cleanId}/cancellation-quote${query}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return response.data;
}

/**
 * Cancel an entire bus booking via POST /api/BusBookings/bookings/{bookingId}/cancel.
 */
export async function cancelBusBooking(
  bookingId,
  reason = "User requested cancellation",
  authToken,
  refundPreference = "ORIGINAL_PAYMENT_METHOD"
) {
  busFlowLog("BUS CANCELLATION REQUEST", { bookingId });
  try {
    const legacyTokenArgument = !authToken && typeof reason === "string" && reason.split(".").length === 3;
    const token = authToken || (legacyTokenArgument ? reason : null) || (await getStoredAuthToken());
    if (!token) {
      throw new Error("No authentication token found. Please log in.");
    }

    const cleanId = String(bookingId || "").trim();
    const cleanReason = legacyTokenArgument ? "User requested cancellation" : String(reason || "").trim();
    const webRefundPreference = refundPreference === "WALLET" ? "Wallet" : "Original";
    const url = `/api/BusBookings/bookings/${encodeURIComponent(cleanId)}/cancel?reason=${encodeURIComponent(cleanReason)}&refundPreference=${encodeURIComponent(webRefundPreference)}`;


    const response = await client.post(
      url,
      null,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );
    return response.data;
  } catch (error) {
    console.warn("[BusService] cancelBusBooking error:", error?.message);
    throw error;
  }
}

/**
 * Cancel specific passengers on a bus booking via POST /api/BusBookings/bookings/{bookingId}/cancel-passengers
 */
export async function cancelBusPassengers(bookingId, passengerIds = [], authToken, reason = "") {
  busFlowLog("PASSENGER CANCELLATION REQUEST", { bookingId, passengerCount: passengerIds?.length || 0 });
  try {
    const token = authToken || (await getStoredAuthToken());
    if (!token) {
      throw new Error("No authentication token found. Please log in.");
    }

    const cleanId = String(bookingId || "").trim();
    const url = `/api/BusBookings/bookings/${encodeURIComponent(cleanId)}/cancel-passengers`;
    const payload = {
      PassengerIds: (Array.isArray(passengerIds) ? passengerIds : [passengerIds]).map((id) => Number(id)),
      Reason: String(reason || "").trim(),
    };


    const response = await client.post(
      url,
      payload,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );
    return response.data;
  } catch (error) {
    console.warn("[BusService] cancelBusPassengers warning/error:", error?.message);
    throw error;
  }
}

/**
 * Construct and submit the same production cancellation contract used by web.
 * Callers must obtain explicit user confirmation before invoking this function.
 */
export async function submitBusCancellation(
  { bookingId, passengerIds = [], activePassengerIds = [], reason, refundPreference },
  authToken
) {
  const selected = (Array.isArray(passengerIds) ? passengerIds : [])
    .map(Number)
    .filter((id) => Number.isInteger(id) && id > 0);
  const active = (Array.isArray(activePassengerIds) ? activePassengerIds : [])
    .map(Number)
    .filter((id) => Number.isInteger(id) && id > 0);
  const cleanReason = String(reason || "").trim();

  if (!cleanReason) throw new Error("Enter a reason for cancellation.");
  if (selected.length === 0) throw new Error("Select at least one passenger to cancel.");

  const isFullCancellation = active.length > 0 && active.every((id) => selected.includes(id));
  if (isFullCancellation) {
    return cancelBusBooking(bookingId, cleanReason, authToken, refundPreference);
  }
  return cancelBusPassengers(bookingId, selected, authToken, cleanReason);
}

/**
 * Option B: Pricing Preview via POST /api/BusBookings/pricing-preview
 */
export async function getPricingPreview(arg1, arg2) {
  try {
    const payload = typeof arg1 === "object" && arg1 !== null ? arg1 : arg2;
    busFlowLog("PRICING PREVIEW REQUEST", payload);

    // Strip out markupAmount from seats array
    if (payload && Array.isArray(payload.seats)) {
      payload.seats = payload.seats.map((s) => ({
        seatCode: String(s.seatCode || ""),
        seatType: String(s.seatType || "Seater"),
        baseFare: Number(s.baseFare || 0),
        externalGst: Number(s.externalGst || 0),
      }));
    }


    const response = await client.post("/api/BusBookings/pricing-preview", payload);
    busFlowLog("PRICING PREVIEW RESPONSE", response.data);
    return response.data;
  } catch (error) {
    busFlowError("PRICING PREVIEW", error);
    console.warn("[BusService] getPricingPreview error:", error?.message, error?.response?.data);
    throw error;
  }
}

/**
 * Fetch available bus coupons for the user
 * GET /api/BusBookings/user/available
 */
export async function getBusCoupons(token) {
  busFlowLog("BUS COUPONS START");
  try {
    const config = token ? { headers: { Authorization: `Bearer ${token}` } } : {};
    const response = await client.get("/api/BusBookings/user/available", config);
    busFlowLog("BUS COUPONS RESPONSE", response.data);
    return response.data;
  } catch (error) {
    busFlowError("BUS COUPONS", error);
    console.warn("[BusService] getBusCoupons error:", error?.message);
    throw error;
  }
}

/**
 * Fetch featured offers
 * GET /api/FeaturedOffers
 */
export async function getFeaturedOffers() {
  try {
    const response = await client.get("/api/FeaturedOffers");
    return response.data;
  } catch (error) {
    console.warn("[BusService] getFeaturedOffers error:", error?.message);
    throw error;
  }
}

export default {
  searchCities,
  searchBuses,
  getSeatLayout,
  fetchSeatLayoutByBusId,
  getBoardingPoints,
  getPricingPreview,
  blockSeats,
  bookSeats,
  getMyBusBookings,
  getBusCancellationQuote,
  cancelBusBooking,
  cancelBusPassengers,
  submitBusCancellation,
  getBusCoupons,
  getFeaturedOffers,
};
