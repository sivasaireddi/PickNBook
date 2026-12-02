# Pick&Book Mobile — Video Splash Screen Implementation Report

- **Date:** 2026-12-02
- **Scope:** Replace the animated hero-image splash sequence in [SplashScreen.jsx](file:///C:/Users/ADMIN/Documents/PickNBook/src/screens/auth/SplashScreen.jsx) with the full-screen portrait splash video [pickandbook-splash-4s.mp4](file:///C:/Users/ADMIN/Documents/PickNBook/assets/pickandbook-splash-4s.mp4) (`1080×1920`, `4.00s`, `1.14 MB`).
- **Left Untouched:**
  - Native Expo static splash configuration in [app.config.js](file:///C:/Users/ADMIN/Documents/PickNBook/app.config.js#L9-L13) (`./assets/Splash-Icon.png` shown briefly while fonts load before `SplashScreen.hideAsync()` in [App.js](file:///C:/Users/ADMIN/Documents/PickNBook/App.js#L28-L45)).
  - `App.js` Cashfree recovery navigation timing (`resumeFlightPayment` at `2500ms`) and `StackNavigation.jsx` route registration.
  - Legacy `assets/splash/*.jpg` files (`bus-hero.jpg`, `hotel-hero.jpg`, `flight-hero.jpg`) left untouched on disk (no longer imported anywhere in `src/`).

---

## Files Changed & Summary

| File | Change Summary |
|---|---|
| [SplashScreen.jsx](file:///C:/Users/ADMIN/Documents/PickNBook/src/screens/auth/SplashScreen.jsx) | Replaced `Animated` / `LinearGradient` / `MaskedView` / `Svg` hero carousel (`3400ms` timer) with an `expo-av` `<Video>` player (`ResizeMode.COVER`, `shouldPlay`, `isLooping={false}`, `isMuted={Platform.OS === "web"}`, `useNativeControls={false}`) and hidden `<StatusBar style="dark" hidden />`. Resolves JWT auth session (`getStoredAuthToken`, `isJwtExpired`, `clearAuthSession`) concurrently on mount and navigates once (`navigation.replace("DashBoard" \| "Login")`) after playback completes (`didJustFinish`), errors (`onError`), or hits `FALLBACK_SPLASH_TIMEOUT_MS = 5500`ms. Debug logs are guarded behind `if (__DEV__)`. |
| [MOBILE_PROJECT_UNDERSTANDING_REPORT.md](file:///C:/Users/ADMIN/Documents/PickNBook/docs/MOBILE_PROJECT_UNDERSTANDING_REPORT.md#L157-L160) | Updated Section 8 (`Startup & Auth Blocking Assets`) to reflect the `pickandbook-splash-4s.mp4` video splash replacement. |

---

## Verification

1. **Asset Inspection:** Verified `assets/pickandbook-splash-4s.mp4` exists (`1,144,634` bytes, `1080×1920`, `00:00:04` duration via MP4 header & Windows shell metadata) and confirmed zero remaining `src/` references to `bus-hero`, `hotel-hero`, or `flight-hero`.
2. **Babel Transform (`babel-preset-expo`):** Transformed `src/screens/auth/SplashScreen.jsx` with `@babel/core` — passed (`3902` output bytes).
3. **Metro Android Bundle Export:** Ran `$env:EXPO_NO_TELEMETRY="1"; npx.cmd expo export --platform android --output-dir ...\scratch\expo-export-check --no-bytecode` inside sandbox — exited cleanly with code `0` (`Android Bundled 111996ms index.js (3715 modules)`), confirming `assets\pickandbook-splash-4s.mp4 (1.14 MB)` is bundled into the Android export.
4. **Pending Manual Verification:** Physical Android/iOS device visual playback, audio behavior check, and cold-start transition timing from native `expo-splash-screen` into the video were not run in this environment.
