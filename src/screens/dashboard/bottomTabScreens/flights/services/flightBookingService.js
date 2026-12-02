import { 
  searchFlights as baseSearchFlights, 
  getPlaces as baseGetPlaces,
  getHotRoutes as baseGetHotRoutes,
  getFeaturedOffers as baseGetFeaturedOffers,
  getFlightSeatMap as baseGetFlightSeatMap,
  getFlightFareRule as baseGetFlightFareRule,
  getFareRule as baseGetFareRule,
  getFlightFareQuote as baseGetFlightFareQuote,
  getFareQuote as baseGetFareQuote,
  getFlightSSR as baseGetFlightSSR,
  ticketLCC as baseTicketLCC,
  holdGDS as baseHoldGDS,
  ticketGDS as baseTicketGDS,
  getCancellationCharges as baseGetCancellationCharges,
  sendCancelRequest as baseSendCancelRequest,
  getCancelStatus as baseGetCancelStatus,
  saveFlightBooking as baseSaveFlightBooking,
  getUserFlightBookings as baseGetUserFlightBookings,
  getFlightBookingDetails as baseGetFlightBookingDetails,
} from "../../../../../services/FlightService";

const activeSearchRequests = new Map();
let searchRequestSequence = 0;
const SEARCH_REQUEST_TTL_MS = 60000;

const nextSearchRequestId = () => {
  searchRequestSequence += 1;
  return `flight-search-${Date.now()}-${searchRequestSequence}`;
};

export function startFlightSearchRequest(params, requestedId) {
  const requestId = String(requestedId || nextSearchRequestId());
  if (activeSearchRequests.has(requestId)) return requestId;

  const entry = { requestId, params, cleanupTimer: null, promise: null };
  entry.promise = Promise.resolve().then(() => baseSearchFlights(params));
  activeSearchRequests.set(requestId, entry);
  entry.promise.then(
    () => {
      entry.cleanupTimer = setTimeout(() => {
        if (activeSearchRequests.get(requestId) === entry) activeSearchRequests.delete(requestId);
      }, SEARCH_REQUEST_TTL_MS);
    },
    () => {
      entry.cleanupTimer = setTimeout(() => {
        if (activeSearchRequests.get(requestId) === entry) activeSearchRequests.delete(requestId);
      }, SEARCH_REQUEST_TTL_MS);
    }
  );
  return requestId;
}

export async function consumeFlightSearchRequest(requestId, params) {
  const id = String(requestId || nextSearchRequestId());
  if (!activeSearchRequests.has(id)) startFlightSearchRequest(params, id);
  const entry = activeSearchRequests.get(id);
  if (entry?.cleanupTimer) clearTimeout(entry.cleanupTimer);
  try {
    return await entry.promise;
  } finally {
    if (activeSearchRequests.get(id) === entry) activeSearchRequests.delete(id);
  }
}

export async function searchFlights(params) {
  return await baseSearchFlights(params);
}

export async function getPlaces() {
  return await baseGetPlaces();
}

export async function getHotRoutes() {
  return await baseGetHotRoutes();
}

export async function getFeaturedOffers() {
  return await baseGetFeaturedOffers();
}

export async function getFlightFareRule(params) {
  return await baseGetFlightFareRule(params);
}

export async function getFareRule(params) {
  return await baseGetFareRule(params);
}

export async function getFlightFareQuote(params) {
  return await baseGetFlightFareQuote(params);
}

export async function getFareQuote(params) {
  return await baseGetFareQuote(params);
}

export async function getFlightSSR(params) {
  return await baseGetFlightSSR(params);
}

export async function getFlightSeatMap(params) {
  return await baseGetFlightSeatMap(params);
}

export async function ticketLCC(params) {
  return await baseTicketLCC(params);
}

export async function holdGDS(params) {
  return await baseHoldGDS(params);
}

export async function ticketGDS(params) {
  return await baseTicketGDS(params);
}

export async function getCancellationCharges(params) {
  return await baseGetCancellationCharges(params);
}

export async function sendCancelRequest(params) {
  return await baseSendCancelRequest(params);
}

export async function getCancelStatus(params) {
  return await baseGetCancelStatus(params);
}

export async function saveFlightBooking(payload) {
  return await baseSaveFlightBooking(payload);
}

export async function getUserFlightBookings() {
  return await baseGetUserFlightBookings();
}

export async function getFlightBookingDetails(bookingId) {
  return await baseGetFlightBookingDetails(bookingId);
}

