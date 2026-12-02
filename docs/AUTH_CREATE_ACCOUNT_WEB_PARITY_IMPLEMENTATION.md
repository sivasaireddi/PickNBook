# Pick&Book Mobile — Create Account Web Parity Implementation

- **Date:** 2026-12-02
- **Scope:** Align mobile customer registration in [CreateAccount.jsx](file:///C:/Users/ADMIN/Documents/PickNBook/src/screens/auth/user/CreateAccount.jsx) and [VerifyRegistrationOtpModal.jsx](file:///C:/Users/ADMIN/Documents/PickNBook/src/screens/auth/user/VerifyRegistrationOtpModal.jsx) with the web Create Account flow in [AuthPage.js](file:///C:/Users/ADMIN/Music/PicknBook/frontend/src/pages/auth/AuthPage.js) (`C:\Users\ADMIN\Music\PicknBook`) and backend [AuthController.cs](file:///C:/Users/ADMIN/Music/PicknBook/backend/PickNBook.Api/Controllers/Public/AuthController.cs).
- **Left Untouched:** Forgot-password channel selector (`VerifyOtp.jsx` / `ForgotPassword`), `authService.js`, `StackNavigation.jsx`, and native/web login screens.

---

## Files Changed & Summary

| File | Web Reference Matched | Change Summary |
|---|---|---|
| [CreateAccount.jsx](file:///C:/Users/ADMIN/Documents/PickNBook/src/screens/auth/user/CreateAccount.jsx) | [AuthPage.js](file:///C:/Users/ADMIN/Music/PicknBook/frontend/src/pages/auth/AuthPage.js#L149-L177,L370-L419,L801-L875) | - Removed `"Receive verification OTP via"` (`Mobile SMS` / `Email OTP`) selector and locked registration OTP delivery to Mobile SMS (`channel: "Mobile"`).<br>- Replaced split `First name` / `Last name` inputs with a single `FULL NAME` input (`Enter your full name`) and split `firstName`/`lastName` on submit via `splitFullName` (matching `AuthPage.js#L413` and non-required `LastName` on `RegisterRequest`).<br>- Replaced `@react-native-picker/picker` (`+91 In...` truncation) with a joined `IN +91` country code badge beside the 10-digit mobile input.<br>- Added web's email domain typo detection (`EMAIL_TYPO_SUGGESTIONS`, e.g., `gmil.com` -> `gmail.com`).<br>- Added live 2-column `Password Requirements:` checklist (`8-64 characters`, `1 uppercase letter`, `1 lowercase letter`, `1 number`, `1 special character`, `No spaces`) matching `STRONG_PASSWORD_REGEX` (`/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[\W_])[^\s]{8,64}$/`).<br>- Switched CTA label to `"Send OTP"` with inline terms text (`"By continuing you agree to our Terms & Privacy Policy"`) and `"Back to Login"`, wrapped in `ScrollView` (`keyboardShouldPersistTaps="handled"`). |
| [VerifyRegistrationOtpModal.jsx](file:///C:/Users/ADMIN/Documents/PickNBook/src/screens/auth/user/VerifyRegistrationOtpModal.jsx#L100-L115) | [AuthController.cs](file:///C:/Users/ADMIN/Music/PicknBook/backend/PickNBook.Api/Controllers/Public/AuthController.cs#L464-L535) | Added `formData.fullName` splitting fallback before calling `registerUser({ firstName, lastName, phoneNumber, email, password })` so callers passing either `fullName` or `firstName`/`lastName` work seamlessly. |

---

## Verification

1. **Babel Transform (`babel-preset-expo`):**
   - `src/screens/auth/user/CreateAccount.jsx` -> passed (`14926` bytes).
   - `src/screens/auth/user/VerifyRegistrationOtpModal.jsx` -> passed (`11989` bytes).
2. **Android Metro Bundle Export (`$env:EXPO_NO_TELEMETRY="1"; npx.cmd expo export --platform android ... --no-bytecode --clear`):** Exited with code `0` (`Android Bundled 147484ms index.js (3715 modules)`).
3. **Pending Manual Verification:** Live device UI rendering, small-screen scroll/keyboard fit while typing password requirements, and end-to-end SMS OTP + registration submission against staging/live backend were not executed here.
