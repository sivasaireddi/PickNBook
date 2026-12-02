# Pick&Book Mobile Application — Complete Project Understanding Report

**Date:** 2026-12-02  
**Repository:** `C:\Users\ADMIN\Documents\PickNBook` (`sarath-branch`)  
**Prepared As:** Single comprehensive baseline engineering reference for the Pick&Book React Native (Expo) mobile app  
**Verification Basis:** **Static codebase inspection and AST/regex inventory only.** No runtime app execution, React DevTools render profiling, EAS build, Jest test run, or live network/Cashfree verification was performed in this audit. Findings inferred from source patterns vs. verified by runtime tools are explicitly distinguished.

---

## 1. Project Understanding

**Pick&Book** (display name `PickNbook`, Android package `picknbook.in`, operated by *PIRNAV SOFTWARE SOLUTIONS PRIVATE LIMITED*) is an Expo / React Native consumer travel-booking mobile application supporting **three active B2C booking verticals** alongside account, traveler, and wallet management:

1. **Bus Booking (Active Production):** City/boarding-point autocomplete search (`BusScreen` / `BusBookingSection`), filterable and sortable operator listings (`BusListScreen` / `BusCards`), interactive deck/seat selection (`SeaterSleeper2Plus1Standard`), boarding & dropping point timeline (`BordingNDroppingPoints`), passenger details, Aadhaar/coupon/pricing preview & SRDV seat blocking (`PostBusBookingScreen`), shared Cashfree + PickCash hybrid checkout (`CheckoutScreen`), post-booking ticket details (`BusBookingDetailsScreen`), and full/partial passenger cancellation (`BusBookingCancellationScreen`).
2. **Hotel Booking (Active Production):** Destination search (`HotelsScreen`), list + interactive map search results (`HotelSearchResultsScreen`), room category & rate-plan selection (`HotelOfferDetailsScreen`), 10-minute room block hold timer & guest checkout preparation (`HotelPassengerDetailsScreen` + `HotelBookingContext`), shared Cashfree + PickCash checkout (`CheckoutScreen`), post-booking details (`HotelBookingDetailsScreen`), and full-booking cancellation (`HotelBookingCancellationScreen`).
3. **Flight Booking (Active Production — Domestic Single-Trace):** Airport search (`FlightAirportSearchScreen`), One-Way / Round-Trip / Multi-City search (`FlightSearchScreen`), listing & FareQuote revalidation (`FlightListingScreen` + `FlightDetailsScreen`), passenger details + FareRule modal (`FlightPassengerDetailsScreen`), multi-leg seat map & SSR baggage/meal add-ons (`FlightSeatSelectionScreen`), dedicated 12-minute quote-refresh checkout with idempotent Cashfree payment & recovery state (`FlightCheckoutScreen`), verification polling & booking correlation (`FlightPaymentProcessingScreen`), and booking confirmation (`FlightConfirmationScreen`). *(International checkout is intentionally blocked client-side until backend nationality transmission is supported.)*
4. **Account, Wallet & Utilities:** Email/password & OTP login, registration OTP, forgot/reset password, profile editing (`ProfileScreen`), saved travelers CRUD (`TravelersScreen`), PickCash wallet summary/transactions/deposits (`WalletScreen`, `WalletTransactionsScreen`), unified Bookings hub (`BookingsScreen`), featured offers (`OffersScreen`), notifications (`NotificationsScreen`), and FAQ/support (`HelpScreen`).
5. **Orphaned / Legacy Prototypes Retained in Repo:** An unreachable B2C Admin Drawer (`SideBarNavigation` + 11 `sideBarScreens`), an unreachable GPS ride/attendance tracker (`RideScreen`, `components/ride/*`), legacy UI kit experiments (`components/redesign/*`), and superseded single-component search/card implementations.

> [!IMPORTANT]
> **Critical Directory Naming Trap (`src/practice/`):** Despite its folder name, `src/practice/` contains **live production Bus screens** imported directly by `src/navigation/StackNavigation.jsx`: `SeaterSleeper2Plus1Standard.jsx` (the sole seat-map screen navigated to by `BusCards.jsx`) and `PostBusBookingScreen.jsx` (4,014-line passenger, coupon, pricing-preview, `/block`, and `CheckoutScreen` handoff screen).

---

## 2. Technology Stack

Verified directly in `package.json`, `app.config.js`, `babel.config.js`, `android/gradle.properties`, and `src/` imports:

| Layer | Technologies / Packages (`package.json`) & Observed Role |
|---|---|
| **Framework & Runtime** | `expo` `~54.0.37`, `react` `19.1.0`, `react-native` `0.81.5` (Hermes JS engine + React Native New Architecture + Edge-to-Edge enabled in `android/gradle.properties`) |
| **Navigation** | `@react-navigation/native`, `@react-navigation/native-stack`, `@react-navigation/bottom-tabs`, `@react-navigation/drawer` (v7) |
| **UI, Graphics & Typography** | `expo-linear-gradient`, `react-native-svg`, `@expo/vector-icons`, `lucide-react-native`, `react-native-safe-area-context`, `react-native-size-matters`, `@react-native-masked-view/masked-view`, `@expo-google-fonts/inter`, `@expo-google-fonts/space-grotesk`, `expo-splash-screen`, `expo-status-bar`, `expo-av` |
| **Animations & Bottom Sheets** | `react-native-reanimated` `~4.1.1` (`react-native-reanimated/plugin` in `babel.config.js`), `react-native-gesture-handler`, `@gorhom/bottom-sheet` `^5.2.14` |
| **Forms, Pickers & Inputs** | `@react-native-community/datetimepicker`, `@react-native-picker/picker`, `react-native-keyboard-aware-scroll-view`, `@pushpendersingh/react-native-otp-verify`, `expo-image-picker`, `expo-clipboard` |
| **Networking & Storage** | `axios` `^1.18.1`, global `fetch`, `expo-secure-store` `~15.0.8`, `expo-constants` |
| **Payments** | `react-native-cashfree-pg-sdk` `^2.4.0`, `cashfree-pg-api-contract` `^2.1.1` |
| **Maps & Location** | `react-native-maps` `1.20.1`, `react-native-maps-directions`, `expo-location` `~19.0.8`, `expo-task-manager` |
| **Dependencies With 0 `src/` Imports (14)** | `@hookform/resolvers`, `expo-dev-client`, `expo-file-system`, `expo-print`, `expo-sharing`, `expo-system-ui`, `react-dom`, `react-hook-form`, `react-native-google-places-autocomplete`, `react-native-responsive-screen`, `react-native-screens`, `react-native-web`, `react-native-worklets`, `yup` *(note: `expo-dev-client`, `expo-system-ui`, `react-native-screens`, `react-native-worklets` are Expo/RN native/peer packages)* |
| **Testing & Verification Tooling** | No `test` script and no Jest devDependency in `package.json`; includes static assertion script `scripts/verify-hotel-guest-form.cjs` plus duplicate unit test specs at `__tests__/useFlightResults.test.js` and `src/screens/dashboard/bottomTabScreens/flights/hooks/__tests__/useFlightResults.test.js` |

---

## 3. Project Structure

Repository inventory excluding 10 ignored build/cache/VCS/dependency directories (`node_modules`, `.git`, `.expo`, `.expo-check`, `.expo-preview-check`, `.android-toolchain`, `android/.gradle`, `android/build`, `android/app/build`, `android/app/.cxx`): **75 directories, 411 files** (`src/` holds **272 files / 67,504 lines**).

- **Root & Tooling (18 files):** `index.js`, `App.js`, `app.config.js`, `eas.json`, `package.json`, `package-lock.json`, `babel.config.js`, `ANDROID_BUILD.md`, `.gitignore`, `.easignore`, `.env`, `credentials.json`, root utility scripts (`create_png_icons.js`, `fetchPlaces.js`, `fix_images.js`, `test_api.js`, `update_icon.ps1`), and untracked `before-recovery-revert.patch` (3,115 lines covering a 26-file Flight payment recovery diff).
- `plugins/` (1) & `scripts/` (2): `plugins/withProfileCropperTheme.js`, `scripts/generate-launcher-icons.cjs`, `scripts/verify-hotel-guest-form.cjs`.
- `credentials/` (1): `credentials/android/keystore.jks` (release signing keystore).
- `android/` (45): Generated/configured native Android Gradle project (`build.gradle`, `gradle.properties`, `settings.gradle`, `app/build.gradle`, `app/proguard-rules.pro`, manifests for `main`/`debug`/`debugOptimized`, `MainActivity.kt`, `MainApplication.kt`, mipmaps/drawables/values).
- `assets/` (57 files, **39.63 MB** total): App icons, splash graphics, airline logos, banner JPG/PNGs, background MP4 videos (`picknbook_bus_hero_mobile_9x16.mp4` 6.84 MB, `BusdrivingAnimation.mp4` 974 KB).
- `docs/` (14): 13 prior phase/domain audit & contract reports + `launcher-icon-mask-preview.png` (plus this report).
- `__tests__/` (1): `useFlightResults.test.js` (identical copy of the test under `flights/hooks/__tests__/`).
- `src/` (272 files):
  - `src/constants/` (3) & `src/theme/` (3): `config.js`, `colors.js`, `spacing.js`, `tokens.js`, `busSeatTheme.js`, `flightTheme.js`.
  - `src/context/` (3) & `src/tasks/` (1): `AuthContext.js` (empty stub), `HotelBookingContext.js`, `NotificationContext.js`, `backgroundLocationTask.js`.
  - `src/navigation/` (4): `StackNavigation.jsx`, `BottomTabNavigation.jsx`, `SideBarNavigation.jsx`, `CustomDrawer.jsx`.
  - `src/hooks/` (5) & `src/services/` (13): OTP retriever, Cashfree hooks (`native` + `.web.js`), flight search/results hooks, domain API services.
  - `src/utils/` (21): Auth session helpers, normalization (`busSeatGrid.js` SRDV matrix normalizer), validation, filter logic, seat-layout & hold-timer utilities.
  - `src/bottomSheets/` (2) & `src/components/` (53): Auth shell (`auth/`), vector bus seat primitives (`busSeats/`, including `BusSeatVectors.jsx`, `SeatItem.jsx`, `SeatLegend.jsx`, `SeatPriceFilters.jsx`, `DeckHeader.jsx`, `DriverIndicator.jsx`, `ExitIndicator.jsx`), shared hero/button chrome (`travelSearch/`), root shared components, plus unused `redesign/`, `ride/`, and superseded search/hotel cards.
  - `src/practice/` (5): Production `SeaterSleeper2Plus1Standard.jsx` and `PostBusBookingScreen.jsx`, plus 3 unreachable seat layout variants (`Seater.jsx`, `Sleeper.jsx`, `SeaterSleeper2Plus1Hybrid.jsx`).
  - `src/screens/` (156): Auth (`auth/`, `auth/user/`), shared checkout/confirmation/failure (`CheckoutScreen.js`, `BookingConfirmationScreen.js`, `BookingFailureScreen.js`), Bus/Hotel post-booking (`BusBookingDetailsScreen.jsx`, `BusBookingCancellationScreen.jsx`, `HotelBookingDetailsScreen.jsx`, `HotelBookingCancellationScreen.jsx`), legacy `BookingDetailsScreen.jsx`, `TravelersScreen.js`, `wallet/` (3), `dashboard/bottomTabScreens/` (active + legacy tabs + `flights/*` + `hotelDetailsComponents/` + `hotelCheckoutComponents/`), and orphaned `dashboard/sideBarScreens/` (11).

---

## 4. Application Architecture

### 4.1 Entry & Root Wrapper Hierarchy
1. `index.js` imports `./src/tasks/backgroundLocationTask` at module evaluation time (registering the background location task globally via `TaskManager.defineTask`) before calling `registerRootComponent(App)`.
2. `App.js` loads `SpaceGrotesk` (600/700) and `Inter` (400/500/600) via `expo-font`, hides native splash on font resolution, and wraps the navigation tree in:
   `GestureHandlerRootView` → `BottomSheetModalProvider` → `HotelBookingProvider` → `NotificationProvider` → `NavigationContainer`.
3. `NavigationContainer.onReady` in `App.js` waits `2500ms`, checks `readFlightPaymentRecovery()` and non-expired JWT status (`getStoredAuthToken` + `isJwtExpired`), and automatically navigates to `FlightPaymentProcessingScreen` if a recoverable Flight order exists.

### 4.2 Authentication & Session Persistence
- **No Active `AuthContext.Provider`:** `src/context/AuthContext.js` exports a default context whose `signIn` and `signOut` are empty no-ops, and no `<AuthContext.Provider>` mounts in `App.js`. Even though `UserLoginScreen.jsx`, `VerifyMobileOtpScreen.jsx`, `ChangePassword.jsx`, and `ProfileScreen.jsx` call `useContext(AuthContext)`, real session persistence reads/writes directly through `src/utils/authSession.js` and `expo-secure-store` (`token`, `user`, `role`, `phone`, `userId`, `guestId`).
- **Token Lifecycle:** Auth headers read the stored Bearer JWT per request and check expiry client-side via `isJwtExpired`; **no refresh-token endpoint or automatic 401 refresh interceptor exists**.
- **Notification Polling:** `NotificationContext.js` starts a `30000ms` `setInterval(refreshUnreadCount, 30000)` on app mount regardless of login state or foreground/background transitions.

### 4.3 Domain State & Checkout Architecture
- **Bus Flow State:** Route parameters pass search data, seat selection (`selectedSeats`, `selectedSeatDetails`), points, and `bookingAttempt` (`seatHold`, `resumeParams`, `seatSelectionRouteName`). `BusCards.jsx` caches route responses in module-level `busSearchCache = new Map()`, and `busService.js` maintains `lastSearchResults`. `CheckoutScreen.js` handles final coupon revalidation, PickCash wallet toggle, Cashfree payment, and `bookSeats` / `confirmBusBooking`. Returning from checkout uses `navigation.popTo(bookingAttempt?.seatSelectionRouteName || 'SeaterSleeper2Plus1Standard')`, where `SeaterSleeper2Plus1Standard.jsx` handles hold validity and overlapping-seat reselection.
- **Hotel Flow State:** `HotelBookingContext` centralizes search params, trace session (`traceId`, `srdvType`, `srdvIndex`), selected hotel & rooms, `pricingPreview`, `successfulBlockRequestSnapshot`, and 10-minute `blockExpiresAtMs` hold expiry synced with `AppState`. `HotelPassengerDetailsScreen.jsx` runs `/BlockRoom` + `/pricing-preview` and hands off to `CheckoutScreen.js`.
- **Flight Flow State:** Search requests start in `FlightSearchScreen.js` via `startFlightSearchRequest()` (prefetch cache consumed by `FlightListingScreen` via `consumeFlightSearchRequest()`). Step-to-step state persists via route params and `flightBookingFlowStore.js` (`SecureStore`). `FlightCheckoutScreen.jsx` enforces a **12-minute FareQuote staleness check** (`isFlightQuoteExpired`), writes an idempotent pre-payment snapshot to `flightPaymentRecoveryStore.js`, invokes `useCashfreePayment(..., { delegateVerification: true })`, and delegates polling/booking verification to `FlightPaymentProcessingScreen.jsx`.
- **Payment SDK & Docs-vs-Code Status:** `useCashfreePayment.js` uses `CFSession` & `CFEnvironment.PRODUCTION` from `cashfree-pg-api-contract` with `CFPaymentGatewayService.doWebPayment` and polls `GET /api/cashfree/orders/{orderId}/payments` every 5s up to 24 attempts (with `useCashfreePayment.web.js` as a stub). Earlier planned Phase 1 files in `docs/PHASE_1_CASHFREE_ARCHITECTURE.md` (`cashfreeGateway.js`, `paymentStatus.js`, `paymentPolling.js`, `__tests__/payments.test.cjs`) do not exist in the working tree—having been superseded by `useCashfreePayment.js`, `cashfreeService.js`, `cashfreeApi.js`, and `FlightCheckoutScreen.jsx`.

---

## 5. Screen and Navigation Inventory

### 5.1 Active Navigator Hierarchy
1. **Root Stack (`src/navigation/StackNavigation.jsx` — 50 routes, `initialRouteName="SplashScreen"`):**
   - **Auth:** `SplashScreen` → `Login` (`UserLoginScreen`) / `MobileLoginScreen` → `VerifyMobileOtpScreen`, `CreateAccount` (+ alias `Register`), `ForgotPassword` → `VerifyOtp`, `ChangePassword`, `OTP` (`OTPScreen`).
   - **Main Tabs (`DashBoard` → `src/navigation/BottomTabNavigation.jsx` — 5 tabs):**
     - `Home` (`HomeStackNavigator`: `HomeScreenMain`, plus local stack registrations for `Hotels`, `HotelSearchResultsScreen`, `HotelOfferDetails`, `HotelPassengerDetails`, `HotelBookingConfirmation`, `BusScreen`, `FlightScreen`, `BusLocationSearchScreen`).
     - `Bookings` (`BookingsScreen` — Bus, Hotel, Flight tabs across Upcoming/Completed/Cancelled).
     - `Offers` (`OffersScreen`).
     - `Help` (`HelpScreen`).
     - `Account` (`ProfileScreen`).
   - **Active Bus Journey:** `BusScreen` (`BusBookingSection`) → `BusListScreen` (`BusCards` + `RouteHeader` + `SortBar` + `FilterModal`) → `SeaterSleeper2Plus1Standard` (`src/practice/`) → `BordingNDroppingPoints` → `PostBusBooking` (`src/practice/PostBusBookingScreen.jsx`) → `CheckoutScreen`. Post-booking: `BookingsScreen` → `BusBookingDetails` → `BusBookingCancellation`.
   - **Active Hotel Journey:** `Hotels` (`HotelsScreen`) → `HotelSearchResultsScreen` (`HotelFilterModal` + `MapView`) → `HotelOfferDetails` → `HotelPassengerDetails` → `CheckoutScreen`. Post-booking: `BookingsScreen` → `HotelBookingDetails` → `HotelBookingCancellation`.
   - **Active Flight Journey:** `FlightScreen` → `flights/FlightSearchScreen` → `FlightSearchScreen.js` ↔ `FlightAirportSearchScreen` → `FlightListingScreen` (↔ `FlightDetailsScreen`) → `FlightPassengerDetailsScreen` → `FlightSeatSelectionScreen` → `FlightCheckoutScreen` → `FlightPaymentProcessingScreen` → `FlightConfirmationScreen`.
   - **Account Sub-screens:** `NotificationsScreen`, `TravelersScreen`, `WalletScreen` → `WalletTransactionsScreen`.

### 5.2 Registered Routes Without Active Callers / Rendered Inline
- **Bypassed / Orphaned Registered Routes:**
  - `BusLocationSearchScreen` (replaced by `InlineLocationPanel` inside `BusBookingSection`).
  - `BusSeats`, `Seater`, `Sleeper`, `SeaterSleeper2Plus1Hybrid`, `SeaterSleeper` (`BusCards.jsx:114` hardcodes returning `"SeaterSleeper2Plus1Standard"`).
  - `search` (`SearchScreen.jsx` static blue `"Travel....."` mockup), `Travel` (`TravelScreen.jsx` + `TravelTabs.jsx`), `BookingDetailsScreen` (`src/screens/booking/BookingDetailsScreen.jsx` legacy flight viewer displaying `"Bus Name"`).
  - `sidebar` (`SideBarNavigation.jsx` + 11 `sideBarScreens/*`) — reachable only via `OTPScreen` ← unregistered `LoginScreen`/`LoginScreen2`.
- **Rendered Inline Inside `CheckoutScreen` Rather Than Pushed as Stack Routes:** `HotelBookingConfirmation`, `BookingConfirmationScreen`, `BookingFailureScreen` (though also registered in navigation files).
- **Unregistered Dead Screen Files:** `LoginScreen.jsx`, `LoginScreen1.jsx`, `LoginScreen2.jsx`, `Captcha.jsx`, `BottomBar.jsx`, `CancelledBookings.jsx`, `CheckInScreen.jsx`, `PickCashScreen.jsx`, `RideScreen.jsx`, `RideScreen.web.jsx`, `FlightPaymentScreen.jsx`, `FlightReviewScreen.jsx`, `FlightResultsScreen.jsx`.

---

## 6. API and Backend Integration

### 6.1 Transport & Base Configuration
- **Base URL:** Resolved in `src/constants/config.js` from `process.env.EXPO_PUBLIC_API_BASE_URL` or `Constants.expoConfig?.extra?.EXPO_PUBLIC_API_BASE_URL`, stripping trailing `/` and throwing if unset (`eas.json` sets `production` to `https://www.picknbook.in`).
- **Multiple Transport Clients:** Individual `axios.create` instances in `authService.js` (`15000ms` timeout), `busService.js` (no default timeout), `FlightService.js`, `travelerService.js`, `WalletService.js`, `couponService.js`, `notificationService.js`, and `blogService.js`; raw `axios` in `hotelService.js`; raw `fetch` without `AbortController` timeouts in `cashfreeApi.js` and `UserLoginScreen.jsx`.

### 6.2 Verified Screen-to-Service-to-Endpoint Map (74+ Unique Endpoints)

| Domain | Consumer Screens | Service File(s) | Endpoints Observed in Code |
|---|---|---|---|
| **Auth & Profile** | `UserLoginScreen`, `MobileLoginScreen`, `VerifyMobileOtpScreen`, `CreateAccount`, `ForgotPassword`, `VerifyOtp`, `ChangePassword`, `OTPScreen`, `ProfileScreen` | `authService.js`, direct calls | `POST /api/Auth/login`, `/send-login-otp`, `/verify-login-otp`, `/send-registration-otp`, `/verify-registration-otp`, `/register`, `/forgot-password/send-otp`, `/forgot-password/verify-otp`, `/reset-password`, `/change-password`, `/admin/login/verify-otp`, `GET /api/profile`, `PUT /api/profile/edit` |
| **Content, Offers & Alerts** | `HomeScreen`, `HomeScreen.web`, `OffersScreen`, `NotificationsScreen`, `OffersCarousel`, `PostBusBookingScreen` | `blogService.js`, `couponService.js`, `notificationService.js`, `busService.js`, `FlightService.js` | `GET /api/Blogs`, `GET /api/Coupons`, `GET /api/FeaturedOffers`, `GET /api/notifications`, `/unread-count`, `/{id}/read`, `/mark-all-read`, `GET /api/Places`, `/api/places`, `GET /api/flight/popular-routes`, `GET /api/FlightBookings/hot-routes` |
| **Bus** | `BusBookingSection`, `BusCards`, `RouteHeader`, `SeaterSleeper2Plus1Standard`, `BordingNDroppingPoints`, `PostBusBookingScreen`, `BusBookingDetailsScreen`, `BusBookingCancellationScreen` | `busService.js` | `GET /api/Places`, `POST /api/BusBookings/search`, `/seat-layout`, `/boarding-points`, `/pricing-preview`, `/block`, `/book`, `GET /api/BusBookings/bookings`, `/user/available`, `GET .../cancellation-quote`, `POST .../cancel-passengers`, `POST .../cancel` |
| **Hotel** | `HotelsScreen`, `HotelSearchResultsScreen`, `HotelOfferDetailsScreen`, `HotelPassengerDetailsScreen`, `HotelBookingDetailsScreen`, `HotelBookingCancellationScreen` | `hotelService.js` | `GET /api/Places`, `POST /api/Hotels/SearchHotels`, `/GetHotelInfo`, `/rooms`, `/BlockRoom`, `/pricing-preview`, `/coupons/validate`, `GET /api/Hotels/coupons`, `/my-bookings`, `/bookings`, `/bookings/{id}`, `/bookings/{id}/cancellation-quote`, `POST /bookings/{id}/cancel` |
| **Flight** | `FlightSearchScreen`, `FlightAirportSearchScreen`, `FlightListingScreen`, `FlightPassengerDetailsScreen`, `FlightSeatSelectionScreen`, `FlightCheckoutScreen`, `FlightPaymentProcessingScreen`, `BookingsScreen` | `FlightService.js`, `flightBookingService.js`, `cashfreeService.js` | `POST /api/flight/srdv/Search`, `/FareQuote`, `/FareRule`, `/SeatMap`, `/SSR`, `/TicketLCC`, `/HoldGDS`, `/TicketGDS`, `GET /api/flight/srdv/my-bookings`, `GET /api/FlightBookings/bookings` *(broken 404 in `BookingsScreen`)*, `GET /api/flight/bookings`, `GET /api/flight/bookings/{id}` *(404 without `/voucher`)*, `/GetCancellationCharges`, `/SendChangeRequest`, `/GetCancelStatus` *(Note: backend also exposes `GET /api/flight/bookings/{id}/voucher` and `POST /api/tickets/resend-flight/{bookingReference}`, unused by mobile)* |
| **Payments & Wallet** | `CheckoutScreen`, `FlightCheckoutScreen`, `FlightPaymentProcessingScreen`, `WalletScreen`, `WalletTransactionsScreen` | `cashfreeService.js`, `cashfreeApi.js`, `WalletService.js` | `POST /api/cashfree/create-order` *(Flight wrapper omits `CouponCode`, `UseWallet`, `WalletAmount`)*, `GET /api/cashfree/orders/{id}/payments`, `POST /api/Coupons/validate`, `GET /api/wallet/summary`, `/transactions`, `/deposits` |
| **Saved Travelers** | `TravelersScreen`, `PostBusBookingScreen`, `HotelPassengerDetailsScreen`, `FlightPassengerDetailsScreen` | `travelerService.js` | `GET/POST /api/travelers` (plus fallbacks `/api/Travelers`, `/api/user/travelers`), `GET/PUT/DELETE /api/travelers/{id}` |
| **Orphaned GPS** | *(Global `backgroundLocationTask` + dead `RideScreen`)* | `locationService.js` | `POST /api/Attendance/checkin` |

*(Cross-repo inspection against `C:\Users\ADMIN\Music\PicknBook` (`main` @ `1fc00ab`, 2026-11-27; backend @ `5ac77ba`, 2026-11-25) confirmed Nov 17 constraints still hold—client-summed SSR pricing, skipped `TravelValidationHelper`, missing SRDV `Nationality`, process-local `IMemoryCache`, non-unique `PaymentReference` index, `/cancel` releasing wallet holds—plus Nov 24–25 additions for automatic/manual Flight ticket PDF email (`4a3cc74`) and cancelled Flight PDF vouchers (`5ac77ba`). See [FLIGHT_WEB_BACKEND_REAUDIT_REPORT.md](file:///C:/Users/ADMIN/Documents/PickNBook/docs/FLIGHT_WEB_BACKEND_REAUDIT_REPORT.md).)*

---

## 7. Component and Dependency Relationships

- **Shared Search & Auth Shell:** `HomeScreen` / `BusBookingSection` / `HotelsScreen` / `FlightSearchScreen.js` converge on `components/travelSearch/TravelSearchChrome.jsx` and `AppHeader.jsx` (and `LegalEntityFooter.jsx`). All 6 main user auth screens share `components/auth/AuthScreenLayout.jsx`, `AuthTicketCard.jsx`, and `authStyles.js`.
- **Active Vertical Subcomponent Sets (`100%` inspected):**
  - `components/busSeats/` (8/9 active: `SeatItem`, `SeatLegend`, `SeatBottomSheet`, `SeatLayoutHeader`, `SeatPriceFilters`, `DriverIndicator`, `DeckHeader`, `ExitIndicator`; unused: `WomenZoneBadge`).
  - `flights/components/` (24/32 active supporting listing, fare rules, passenger forms, and seat maps; 7 unused + 1 dead import `FlightItineraryCard`).
  - `hotelDetailsComponents/` (12/12 files used, though `HotelOverviewSection`, `HotelAttractionsSection`, and `infoSectionStyles` in `HotelInfoSections.jsx` have 0 callers) and `hotelCheckoutComponents/` (all 10 active in `HotelPassengerDetailsScreen`).
- **Complex Cross-Screen Flows:**
  - `PostBusBookingScreen` ↔ `TravelersScreen` (`newlyCreatedTravelerId` return param) ↔ `CheckoutScreen` ↔ `SeaterSleeper2Plus1Standard` (seat-hold overlap detection on checkout return).
  - `HotelPassengerDetailsScreen` ↔ `TravelersScreen` / `getTravelers` + `HotelBookingContext` (`successfulBlockRequestSnapshot`, `blockExpiresAtMs` synced across Checkout `Recheck Room`).
  - `FlightCheckoutScreen` → `useCashfreePayment(..., { delegateVerification: true })` → `FlightPaymentProcessingScreen` ↔ `flightPaymentRecoveryStore` ↔ `App.js` startup recovery.

---

## 8. Performance Findings

*(All performance findings below are statically evidenced from source inspection; actual FPS, startup TTI, and heap footprint require runtime device profiling.)*

### Confirmed Static Anti-Patterns & Bottlenecks
1. **Startup & Auth Blocking Assets:**
   - `SplashScreen.jsx` plays `assets/pickandbook-splash-4s.mp4` (**1.14 MB**, `1080×1920`, 4s) full-screen via `expo-av` with a `5500ms` fallback timeout before replacing to `DashBoard`/`Login` (replacing the earlier 3.4s `MaskedView`/`Svg` hero carousel; `assets/splash/{bus-hero,hotel-hero,flight-hero}.jpg` are now unreferenced in `src/`).
   - `AuthScreenLayout.jsx` plays looping `assets/picknbook_bus_hero_mobile_9x16.mp4` (**6.84 MB**) via `expo-av` on auth screens.
2. **Background Timers & Context Churn:**
   - `NotificationContext.js` polls `GET /api/notifications/unread-count` every 30s (`setInterval`) from app mount even when logged out or backgrounded.
   - `HotelBookingContext.js` wraps root `NavigationContainer` with an un-memoized `value={{ ... }}` object literal.
   - `SeaterSleeper2Plus1Standard.jsx` triggers a `1000ms` `setInterval(() => setHoldClock(Date.now()), 1000)` whenever a seat hold exists, re-rendering both decks at 1 Hz despite no visible timer.
3. **Production Synchronous JSON Serialization & Console Noise (`324` `console.*` calls in `src/`):**
   - `busService.js` (`busFlowLog`) and `hotelService.js` (`hotelFlowLog`) execute `redactBusLog` / `JSON.parse(JSON.stringify(...))` and pretty-printed `JSON.stringify(..., null, 2)` **without `__DEV__` guards** on large search (up to 500 hotels) and seat-layout payloads.
   - Heavy logging also occurs in `FlightPassengerDetailsScreen.jsx` (26 consoles), `FlightSeatSelectionScreen.jsx` (26), `BusCards.jsx` (16), `PostBusBookingScreen.jsx` (16 + deep recursive `redactBookingLog`), `FlightListingScreen.jsx` (15), `HotelOfferDetailsScreen.jsx` (7, including full JSON dump), and `HotelsScreen.jsx` (6).
4. **Non-Virtualized Lists & Map Projection:**
   - Static audit counted **79 `<ScrollView>` vs. 16 `<FlatList>`/`<SectionList>`** (`61` files use `ScrollView` without `FlatList`), notably `WalletScreen.jsx`, `WalletTransactionsScreen.jsx`, `HotelOfferDetailsScreen.jsx` (`requiredRoomCount * roomsList.length` room cards), `PostBusBookingScreen.jsx` (saved-travelers modal list lacks a `ScrollView`), and hotel modals (`AmenitiesBottomSheet`, `AttractionsPreview`, `RoomSelectionSheet`, `CouponBottomSheet`).
   - `HotelSearchResultsScreen.jsx` calls `await activeMap.pointForCoordinate` for every filtered hotel inside `refreshMarkerPoints` on `onRegionChangeComplete` and renders all `<HotelPriceMarker>` items via `.map()`, while also re-prepending `selectedHotel` into `displayedHotels` on marker selection.
5. **Re-render, Algorithmic & Memoization Gaps:**
   - Missing `React.memo` on list/repeated cards (`CompactFlightCard`, all 22 `hotelDetailsComponents`/`hotelCheckoutComponents`), or broken child `React.memo` via inline arrow callbacks (`PassengerCard`, `ContactCard`, `SeatMap`, `GuestForm`, `SegmentControl`).
   - `AboutHotelCard.jsx`, `AttractionsPreview.jsx`, and `HotelInfoSections.jsx` construct plain JS style objects instead of `StyleSheet.create`.
   - `SeatItem.jsx` runs `require(...)` PNGs inside render; `busService.searchBuses` awaits `resolveCityCode` sequentially instead of `Promise.all`; `busService.getSeatLayout` uses an `O(N²)` inner `.filter()`; `FlightSeatSelectionScreen` repeatedly calls `parseSrdvSeatMap` per leg inside `seatCharges` and `handleContinue`.
   - State/effect hazards: `useFlightResults.js` calls `setFilters` inside `useMemo`; `useFlightSearch.js` calls `setDestination` inside `setOrigin`'s updater; `OffersCarousel.jsx` calls `scrollTo` inside `setActiveIndex`'s updater; `PostBusBookingScreen.jsx` mutates passenger objects in place and includes `seatPricingLoading` in the `fetchPricingPreview` `useEffect` dependency array (causing double `/pricing-preview` calls).
6. **Heavy Media Assets (`39.63 MB` across 57 files):** `20` assets exceed 500 KB (`picknbook_bus_hero_mobile_9x16.mp4` 6.84 MB, `busBanner.jpg` 5.23 MB, `HotelBanner1.jsx.jpg` 2.43 MB, `flightBanner.png` 1.94 MB, `loginimage.png` 1.04 MB, etc.).

---

## 9. Code Cleanup Findings

1. **Statically Unreachable Modules (`58` files from `index.js` + `18` registered-but-bypassed screens):**
   - **Dead / Legacy Auth & Tabs (13):** `LoginScreen.jsx` (252 commented lines), `LoginScreen1.jsx` (6-line stub), `LoginScreen2.jsx`, `user/Captcha.jsx`, `BottomBar.jsx`, `CancelledBookings.jsx` (logic bug: filters cancelled items then checks `tripState === 'Upcoming'`), `CheckInScreen.jsx`, `PickCashScreen.jsx` (hardcoded `₹250.00`), `RideScreen.jsx`, `RideScreen.web.jsx`, `styles.jsx` (broken import `{ COLORS, CARD_GAP } from "./HomeScreen"`), `FlightPaymentScreen.jsx`, `FlightReviewScreen.jsx`, `FlightResultsScreen.jsx`.
   - **Bypassed / Orphaned Stack & Drawer Routes (20):** `SearchScreen.jsx` (static blue mockup), `TravelScreen.jsx` + `TravelTabs.jsx`, `BusLocationSearchScreen.jsx`, `BusSeats.jsx`, `Seater.jsx`, `Sleeper.jsx`, `SeaterSleeper2Plus1Hybrid.jsx`, `BookingDetailsScreen.jsx`, and all 11 files in `sideBarScreens/` (`DashBoards.jsx`, `PopularRoutes.jsx`, plus 9 14-line `B2CBusManagement/*` stubs).
   - **Superseded Components & Utilities (35):** Root `src/components/` legacy cards/modals (14 files: `AirportCard`, `AirportSearchModal`, `AmenitiesBottomSheet`, `CabinClassCard`, `FareSummaryCard`, `GuestDetailsForm`, `HostCard`, `HotelGallery`, `HotelInfoCard`, `MultiCityCard`, `RoomCard`, `StayHighlights`, `TravellerCard`, `TripTypeToggle`), `busSeats/WomenZoneBadge.jsx`, all 5 `redesign/*`, all 8 `ride/*`, 7 unused `flights/components/*` + dead `FlightItineraryCard.jsx` import, unused `HotelInfoSections` exports (`HotelOverviewSection`, `HotelAttractionsSection`, `infoSectionStyles`), `useFlightResults.js` root re-export, duplicate `flightCouponService.js` (`src/services/` + `flights/services/`), `locationService.js`, `flightTheme.js`, `travelClasses.js`, `flights/utils/{dateUtils.js, validation.js}`, `travelerSelectionHelper.js`.
   - **Root Scraps, Duplicate Specs & Patches:** `create_png_icons.js` (references missing `assets/icon.jpeg`), `fetchPlaces.js` (unimported `axios`), `test_api.js`, duplicate `__tests__/useFlightResults.test.js`, and untracked `before-recovery-revert.patch`.
2. **Unused Assets (`16` of `57` files, ~`14.90 MB` / 37.6% of `assets/`):** Unreferenced images/videos including `Generated image_ Twilight Bayfront Luxury Terrace.png` (2.97 MB), `DashBoard.png` (2.55 MB), `apartments-rent-greens-area.jpg` (2.43 MB — byte-identical to `HotelBanner1.jsx.jpg`), `dest_{manali,kerala,goa}.jpg`, `HotelBanner.jpg`, `BusdrivingAnimation.mp4`, `hero_bus.jpg`, `hero_bg.jpg`, `offer1–4.jpg`, `android-icon-monochrome.png`, `android-icon-background.png`.
3. **Duplicates:** Two `AmenitiesBottomSheet.jsx`, two unrelated `RouteHeader.jsx`, `formatCurrency` copied across 5 hotel components, `getAmenityIcon` duplicated between `AmenitiesPreview` and `AmenitiesBottomSheet`, 4 CTA button wrappers, and 4+ separate theme/color files.

---

## 10. UI/UX Findings

- **Core Design Tokens:** `src/theme/tokens.js` (`red: '#E5383F'`, `redDeep: '#B4182A'`, `ink: '#11162B'`, `SpaceGrotesk` / `Inter`) + `authStyles.js`. Newer surfaces (`UserLoginScreen`, `HomeScreen`, `BusBookingSection`, `BordingNDroppingPoints`, `HotelsScreen`, `Bus/HotelBookingDetails` + `Cancellation`) look modern and cohesive.
- **Confirmed Visual, Functional & Accessibility Defects:**
  1. **Color & Brand Drift:** 7+ hardcoded red hex codes across files alongside blue off-brand screens (`ChangePassword.jsx` `#1d4ed8` branded `"Welcome to Travling"`, `SearchScreen.jsx` `#173f7b`, `CheckInScreen.jsx` `#1d63bf`) and purple `#6200ee` `SideBarNavigation`.
  2. **Premature / Broken UI States:**
     - `PostBusBookingScreen.jsx:2316` displays `"CONFIRMED TRIP"` before payment; invalid coupons flash red applied state prior to 400 rejection; tapping an offered coupon fails to update `couponInputText`.
     - `ProfileScreen.jsx` hides `settingsModalVisible` (the only UI navigation path to `ChangePassword`) and `paymentModalVisible` (fake Visa `4242` / `₹1,250.00` UI) behind unreachable booleans, uses `'Reddy'` as a default `lastName` fallback (`line 242`), and contains duplicate `StyleSheet` keys.
     - `BordingNDroppingPoints.jsx` duplicates style keys inside `createStyles`.
     - `FlightConfirmationScreen.jsx` has mock `Alert.alert` stubs for Download/Email ticket buttons and reads `flowState.flight?.airline` instead of `airlineName`.
     - `FlightSeatSelectionScreen.jsx` aliases SSR baggage/meal state for Multi-City legs >= 3 onto leg 2 (`activeLegIndex === 0 ? outbound : return`) and hardcodes `passengerIndex: 0`.
     - `BookingDetailsScreen.jsx` displays `"Bus Name"` / `"bus-outline"` on flight bookings.
     - `BusCards.jsx` falls back to synthetic demo operator/route text (`"Jagan Travels Elite"`, `"ITI CIRCLE"`, `"Shamshabad"`).
  3. **RN Styling & Safe-Area Bugs:**
     - Invalid `fontWeight: "750"` in `Seat.jsx`, `RoomCard.jsx`, `RideBottomSheet.jsx`, and `TripStats.jsx`.
     - `<Ionicons>` nested inside `<Text>` in `RoomRateOption.jsx` and `FareSummary.jsx`.
     - Deprecated RN `SafeAreaView` (`react-native`) in `ProfileScreen`, `FlightItineraryCard`, `CancellationPolicySheet`, `CouponBottomSheet`, and `SeaterSleeper2Plus1Hybrid`; missing bottom `useSafeAreaInsets` on `CheckoutBottomBar`, `BookingBottomBar`, `BottomSummary`, `FareRuleModal`, `FilterSheet`, `SortSheet`.
     - Sub-44dp touch targets (`InputField` 37px, `Seat` 38x38, `HotelHeader`/`CheckoutHeader`/`RouteHeader` 36x36 back buttons), `6px–10px` micro labels, and sparse accessibility attributes across `hotelCheckoutComponents` (0/10) and `hotelDetailsComponents` (1/12).

---

## 11. Configuration and Build Understanding

- **Expo (`app.config.js`):** Name `PickNbook`, scheme `picknbook`, Android package `picknbook.in`, `version: "1.0.0"`, `android.versionCode: 5`, plugins for `datetimepicker`, `expo-secure-store`, `expo-image-picker`, `./plugins/withProfileCropperTheme` (`#111827` toolbar, `"SAVE"` button), `expo-location` (`isAndroidBackgroundLocationEnabled: false`, `isAndroidForegroundServiceEnabled: false`, blocking `ACCESS_BACKGROUND_LOCATION`, `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_LOCATION`). Contains a hardcoded Google Maps API key string in `android.config.googleMaps.apiKey`.
- **EAS (`eas.json`):** `cli.version >= 20.0.0`, `appVersionSource: "remote"`; `development` (`developmentClient: true`, APK), `preview` (internal APK), `production` (`app-bundle`, `autoIncrement: true`, `EXPO_PUBLIC_API_BASE_URL: "https://www.picknbook.in"`).
- **Android Native Project (`android/`):**
  - `android/` and `ios/` are excluded by both `.gitignore` and `.easignore`, creating drift between local Gradle builds (`versionCode 14`, `versionName "1.0.1"`, `ANDROID_BUILD.md` portable JDK 17 in `.android-toolchain/`, Gradle 8.14.3, AGP 8.11.0, NDK 27.1.12297006) and EAS prebuild (`app.config.js` `versionCode: 5`).
  - `android/app/build.gradle`: `enableMinifyInReleaseBuilds` defaults `false`; release signing uses `../../credentials/android/keystore.jks` + `PICKNBOOK_*` env vars.
  - `android/gradle.properties`: `newArchEnabled=true`, `hermesEnabled=true`, `edgeToEdgeEnabled=true`, `EX_DEV_CLIENT_NETWORK_INSPECTOR=true`.
  - `AndroidManifest.xml`: `expo.modules.updates.ENABLED=false`, deep-link schemes `picknbook` & `exp+picknbook-in`, portrait orientation lock, `adjustResize`, strips background location/foreground service perms while keeping storage/audio/alert-window perms and hardcoded Maps API key `<meta-data>`. Debug manifests enable `usesCleartextTraffic="true"`.
  - Resource quirk: `drawable/ic_launcher_background.xml` is actually a splash `<layer-list>`; `values/colors.xml` sets `#023c69` (`colorPrimary`) & white status bar, diverging from red in-app branding.

---

## 12. Potential Risks

1. **`src/practice/` Misidentification:** Deleting or modifying `src/practice/` without updating `StackNavigation`, `BusCards`, and `CheckoutScreen` breaks live Bus booking.
2. **`AuthContext` Misassumption:** Code assuming `useContext(AuthContext)` manages login/logout silently calls no-op defaults; true auth state lives solely in `authSession.js` / `SecureStore`.
3. **Payment & Booking Guardrails:**
   - `useCashfreePayment.js` hardcodes `CFEnvironment.PRODUCTION` (live Cashfree charges if run from dev/preview APKs).
   - Flight international checkout guard prevents supplier nationality errors until backend supports `Nationality`.
   - `flightBookingFlowStore.js` caps and writes up to 30 confirmed flight bookings into a single `SecureStore` key despite SecureStore's ~2 KB Android/Keystore size guidance.
4. **Native/EAS Divergence:** Changes made inside `android/` are ignored by Git & EAS Cloud builds unless ported into `app.config.js` / config plugins.
5. **Latent UI/Hook Crashes:**
   - `FilterModal.jsx` `PriceSlider` captures initial `min`/`max` (`0`/`0`) in `PanResponder` refs before async `busData` loads, risking broken range drags.
   - `FlightCard.jsx` and `FlightItineraryCard.jsx` violate Rules of Hooks (early returns before `useMemo`).
6. **Background Location vs. Manifest Conflict:** `index.js` registers `backgroundLocationTask.js` at startup despite `app.config.js` & `AndroidManifest.xml` stripping background location permissions.

---

## 13. Recommended Engineering Roadmap

*(Prioritized plan for future phases — do not execute bulk changes without scoped testing)*

1. **Critical Functional & Architectural Fixes:** Align auth around a real provider or pure `authSession` helper; gate `NotificationContext` 30s polling on auth + foreground `AppState`; remove `backgroundLocationTask` global registration unless actively required; make `CFEnvironment` env-configurable safely; fix `PriceSlider` stale `min`/`max` refs, `useFlightResults` render-time `setFilters`, `useFlightSearch` nested `setState`, and `PostBusBookingScreen` `seatPricingLoading` loop + premature `"CONFIRMED TRIP"` copy; fix `FlightConfirmationScreen` stubs/airline field, `FlightSeatSelectionScreen` leg-3+ SSR mapping, `BookingDetailsScreen` bus copy, and move `confirmed_flight_bookings_list_v1` out of `SecureStore`; externalize hardcoded Maps API keys.
2. **Major Performance Bottlenecks:** Remove/reduce 3.4s `SplashScreen` block and 6.84 MB auth MP4 video; guard all unguarded `console.*`/`JSON.stringify` telemetry behind `__DEV__` (especially `busService`, `hotelService`, `PostBusBookingScreen`, `Flight*`, `Hotel*`); modularize 4,014-line `PostBusBookingScreen`; drop the 1 Hz `SeaterSleeper2Plus1Standard` interval; memoize `HotelBookingContext` value and repeated cards; replace `.map()` scroll lists with `FlatList`; optimize `HotelSearchResultsScreen` map marker projection.
3. **Code & Resource Cleanup:** Verify with stakeholders and remove dead screens/components (`sideBarScreens`, `RideScreen*`, `LoginScreen*`, `SearchScreen`, `CheckInScreen`, `PickCashScreen`, `CancelledBookings`, `BottomBar`, `styles.jsx`, `FlightPaymentScreen`/`ReviewScreen`/`ResultsScreen`, superseded `src/components/*` & `flights/components/*`, duplicate `flightCouponService.js`, `before-recovery-revert.patch`) and purge/compress the 16 unused assets (~14.9 MB) + 5.23 MB `busBanner.jpg`; relocate live `src/practice/` files to `src/screens/bus/` cleanly once routes & `popTo` targets are updated atomically.
4. **API & Data-Loading Optimization:** Unify Axios/Fetch helpers with explicit timeouts and `401` handling; parallelize `resolveCityCode` calls in `busService.searchBuses` via `Promise.all` and eliminate `O(N²)` seat layout matching.
5. **UI/UX Improvements:** Consolidate styling on `theme/tokens.js` (replacing off-brand blue `"Travling"`/`SearchScreen` surfaces); fix `ProfileScreen` hidden `settingsModalVisible`, `'Reddy'` fallback, and duplicate `StyleSheet` keys; fix `fontWeight: "750"`, icon-in-`<Text>`, deprecated `SafeAreaView`, missing bottom insets, small touch targets, and missing accessibility attributes.
6. **Final Production Validation:** Restore Jest runner & scripts in `package.json`, verify `app.config.js` vs `android/` build parity (EAS + local APK/AAB), and profile cold startup, list scroll FPS, and live sandbox/staging booking & cancellation flows on physical Android and iOS devices.

---

## 14. Inspection Completion Status

| Category | Exact Count | Coverage Details |
|---|---:|---|
| **Discovered Total (non-ignored)** | **411 files, 75 dirs** | Excludes `node_modules`, `.git`, `.expo*`, `.android-toolchain`, `android/.gradle`, `android/build`, `android/app/{build,.cxx}` |
| **Completely Inspected (Source, Config, XML & Docs)** | **324 files (100%)** | `src/` (**272/272**), root/plugins/scripts/tests (**18/18**), `android/` config/Kotlin/XML (**21/21**), `docs/` text/md reports (**13/13**) |
| **Partially Inspected** | **1 file** | `before-recovery-revert.patch` (header lines 1–80 + full 26-file `diff --git` manifest of 3,115 lines) |
| **Excluded From Inspection** | **5 files** | Secrets not read to avoid exposure: `.env`, `credentials.json`; auto-generated lockfile: `package-lock.json` (377 KB); boilerplate Gradle scripts: `android/gradlew`, `android/gradlew.bat` |
| **N/A (Binary / Media / Keystore Assets)** | **81 files** | `assets/` (**57** `.jpg`/`.png`/`.mp4` checked for byte size, duplicates & references), `android/app/src/main/res` PNG/WebP (**20**), `docs/launcher-icon-mask-preview.png` (**1**), `.jar`/`.keystore`/`.jks` (**3**) |

**Limitations & Out-of-Scope Areas:** Runtime performance measurements, live API contracts on the external backend (`https://www.picknbook.in`), and sibling web repository (`C:\Users\ADMIN\Music\PicknBook`) parity checks were outside this static mobile discovery pass.
