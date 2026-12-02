import React, { useMemo, useState } from "react";
import { Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { sendRegistrationOtp, format10DigitPhoneNumber } from "../../../services/authService";
import VerifyRegistrationOtpModal from "./VerifyRegistrationOtpModal";
import AuthScreenLayout from "../../../components/auth/AuthScreenLayout";
import AuthTextInput from "../../../components/auth/AuthTextInput";
import AuthPrimaryButton from "../../../components/auth/AuthPrimaryButton";
import { authTheme } from "../../../components/auth/authStyles";

const EMAIL_REGEX =
  /^[a-zA-Z0-9](?:[a-zA-Z0-9_%+-]*[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9_%+-]*[a-zA-Z0-9])?)*@[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?)+$/;
const PHONE_REGEX = /^[6-9]\d{9}$/;
const STRONG_PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[\W_])[^\s]{8,64}$/;

const EMAIL_TYPO_SUGGESTIONS = {
  "gail.com": "gmail.com",
  "gmal.com": "gmail.com",
  "gamil.com": "gmail.com",
  "gmial.com": "gmail.com",
  "gmaill.com": "gmail.com",
  "gmail.co": "gmail.com",
  "gmai.com": "gmail.com",
  "gmil.com": "gmail.com",
  "gmaii.com": "gmail.com",
  "g-mail.com": "gmail.com",
  "yaho.com": "yahoo.com",
  "yahoo.co": "yahoo.com",
  "yaho.co": "yahoo.com",
  "yahoomail.co": "yahoo.com",
  "hotmai.com": "hotmail.com",
  "hotmail.co": "hotmail.com",
  "hotmial.com": "hotmail.com",
  "outloo.com": "outlook.com",
  "outlook.co": "outlook.com",
  "outlok.com": "outlook.com",
  "iclou.com": "icloud.com",
  "icloud.co": "icloud.com",
  "rediffmaill.com": "rediffmail.com",
};

const KEYBOARD_OFFSETS = {
  fullName: -210,
  mobile: -170,
  email: -130,
  password: -40,
  confirmPassword: 0,
};

function validateEmailAddress(emailStr) {
  const trimmed = String(emailStr || "").trim();
  if (!trimmed) return "Enter an email address.";
  if (!EMAIL_REGEX.test(trimmed)) return "Enter a valid email address (e.g., name@example.com).";

  const [localPart = "", domain = ""] = trimmed.toLowerCase().split("@");
  if (trimmed.length > 254 || localPart.length > 64) {
    return "Enter a valid email address (maximum 64 characters before @).";
  }

  if (EMAIL_TYPO_SUGGESTIONS[domain]) {
    const suggested = `${localPart}@${EMAIL_TYPO_SUGGESTIONS[domain]}`;
    return `Invalid email domain. Did you mean ${EMAIL_TYPO_SUGGESTIONS[domain]}? (${suggested})`;
  }

  return "";
}

function splitFullName(rawFullName) {
  const normalized = String(rawFullName || "").trim().replace(/\s+/g, " ");
  if (!normalized) return { firstName: "", lastName: "" };
  const parts = normalized.split(" ");
  return {
    firstName: parts[0] || normalized,
    lastName: parts.slice(1).join(" ") || "",
  };
}

function PasswordRequirements({ password }) {
  if (!password) return null;

  const requirements = [
    { label: "8-64 characters", valid: password.length >= 8 && password.length <= 64 },
    { label: "1 uppercase letter", valid: /[A-Z]/.test(password) },
    { label: "1 lowercase letter", valid: /[a-z]/.test(password) },
    { label: "1 number", valid: /\d/.test(password) },
    { label: "1 special character", valid: /[\W_]/.test(password) },
    { label: "No spaces", valid: !/\s/.test(password) && password.length > 0 },
  ];

  return (
    <View style={styles.requirementsCard}>
      <Text style={styles.requirementsTitle}>Password Requirements:</Text>
      <View style={styles.requirementsGrid}>
        {requirements.map((req) => (
          <View key={req.label} style={styles.requirementItem}>
            {req.valid ? (
              <Ionicons name="checkmark" size={13} color="#10B981" />
            ) : (
              <View style={styles.requirementDot} />
            )}
            <Text style={[styles.requirementText, req.valid && styles.requirementTextValid]}>
              {req.label}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const validateForm = (form) => {
  const errors = {};
  const trimmedName = form.fullName.trim();
  if (!trimmedName) {
    errors.fullName = "Enter your full name.";
  } else if (!/^[A-Za-z.\s'-]+$/.test(trimmedName) || !/[A-Za-z]/.test(trimmedName)) {
    errors.fullName = "Only letters allowed";
  }

  const cleanMobile = format10DigitPhoneNumber(form.mobile);
  if (!cleanMobile) {
    errors.mobile = "Enter your mobile number.";
  } else if (!PHONE_REGEX.test(cleanMobile)) {
    errors.mobile = "Enter a valid 10-digit mobile number starting with 6-9.";
  }

  const emailError = validateEmailAddress(form.email);
  if (emailError) {
    errors.email = emailError;
  }

  if (!form.password) {
    errors.password = "Create a password.";
  } else if (!STRONG_PASSWORD_REGEX.test(form.password)) {
    errors.password = "Password does not meet all requirements.";
  }

  if (!form.confirmPassword) {
    errors.confirmPassword = "Confirm your password.";
  } else if (form.password !== form.confirmPassword) {
    errors.confirmPassword = "Passwords do not match.";
  }

  return errors;
};

export default function CreateAccount() {
  const navigation = useNavigation();
  const [form, setForm] = useState({
    fullName: "",
    mobile: "",
    email: "",
    password: "",
    confirmPassword: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState("");
  const [showOtpModal, setShowOtpModal] = useState(false);
  const [focusedField, setFocusedField] = useState("fullName");

  const validationErrors = useMemo(() => validateForm(form), [form]);
  const nameParts = useMemo(() => splitFullName(form.fullName), [form.fullName]);

  const handleChange = (name, value) => {
    const nextValue = name === "mobile" ? String(value || "").replace(/\D/g, "").slice(0, 10) : value;
    setForm((prev) => ({ ...prev, [name]: nextValue }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: "" }));
    }
    setApiError("");
  };

  const handleSubmit = async () => {
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setLoading(true);
    setApiError("");
    const formattedPhone = format10DigitPhoneNumber(form.mobile);

    try {
      // Match web registration flow: always send verification OTP via Mobile SMS
      await sendRegistrationOtp({
        channel: "Mobile",
        phoneNumber: formattedPhone,
      });
      setShowOtpModal(true);
    } catch (err) {
      setApiError(err?.message || "Failed to send OTP. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const goBack = () => (navigation.canGoBack() ? navigation.goBack() : navigation.navigate("Login"));

  return (
    <AuthScreenLayout
      compact
      keyboardSafe
      keyboardVerticalOffset={KEYBOARD_OFFSETS[focusedField]}
      eyebrow="JOIN THE JOURNEY"
      title="Create account"
      subtitle="Register to enjoy a seamless booking experience."
      onBack={goBack}
    >
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        bounces={false}
        contentContainerStyle={styles.formContent}
      >
        {!!apiError && (
          <View style={styles.messageBox}>
            <Ionicons name="alert-circle-outline" size={18} color={authTheme.colors.error} />
            <Text style={styles.messageText}>{apiError}</Text>
          </View>
        )}

        <AuthTextInput
          dense
          label="FULL NAME"
          icon="person-outline"
          placeholder="Enter your full name"
          autoCapitalize="words"
          value={form.fullName}
          onFocus={() => setFocusedField("fullName")}
          onChangeText={(v) => handleChange("fullName", v)}
          error={errors.fullName}
        />

        <Text style={styles.fieldLabel}>MOBILE NUMBER</Text>
        <View style={styles.mobileRow}>
          <View style={styles.countryBadge}>
            <Text style={styles.countryBadgeText}>IN +91</Text>
          </View>
          <View style={styles.mobileField}>
            <AuthTextInput
              dense
              icon="call-outline"
              placeholder="Enter 10-digit mobile"
              keyboardType="number-pad"
              maxLength={10}
              value={form.mobile}
              onFocus={() => setFocusedField("mobile")}
              onChangeText={(v) => handleChange("mobile", v)}
              error={errors.mobile}
            />
          </View>
        </View>

        <AuthTextInput
          dense
          label="EMAIL ADDRESS"
          icon="mail-outline"
          placeholder="Enter your email address"
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          value={form.email}
          onFocus={() => setFocusedField("email")}
          onChangeText={(v) => handleChange("email", v)}
          error={errors.email}
        />

        <AuthTextInput
          dense
          label="SET PASSWORD"
          icon="lock-closed-outline"
          placeholder="Create a strong password"
          secureTextEntry={!showPassword}
          value={form.password}
          onFocus={() => setFocusedField("password")}
          onChangeText={(v) => handleChange("password", v)}
          error={errors.password}
          rightIcon={showPassword ? "eye-outline" : "eye-off-outline"}
          onRightPress={() => setShowPassword((visible) => !visible)}
        />
        <PasswordRequirements password={form.password} />

        <AuthTextInput
          dense
          label="CONFIRM PASSWORD"
          icon="lock-closed-outline"
          placeholder="Re-enter your password"
          secureTextEntry={!showConfirmPassword}
          value={form.confirmPassword}
          onFocus={() => setFocusedField("confirmPassword")}
          onChangeText={(v) => handleChange("confirmPassword", v)}
          error={errors.confirmPassword}
          rightIcon={showConfirmPassword ? "eye-outline" : "eye-off-outline"}
          onRightPress={() => setShowConfirmPassword((visible) => !visible)}
        />

        <AuthPrimaryButton compact title="Send OTP" onPress={handleSubmit} loading={loading} />

        <Text style={styles.termsText}>
          By continuing you agree to our <Text style={styles.linkText}>Terms &amp; Privacy Policy</Text>
        </Text>

        <View style={styles.loginRow}>
          <Text style={styles.loginText}>Already have an account?</Text>
          <TouchableOpacity onPress={() => navigation.navigate("Login")} style={styles.loginAction}>
            <Text style={styles.loginLink}>Back to Login</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      <VerifyRegistrationOtpModal
        visible={showOtpModal}
        formData={{
          ...form,
          firstName: nameParts.firstName,
          lastName: nameParts.lastName,
          channel: "Mobile",
        }}
        onClose={() => setShowOtpModal(false)}
        onBackToEdit={() => setShowOtpModal(false)}
        onSuccess={(msg) => {
          setShowOtpModal(false);
          Alert.alert("Success", msg || "Registration successful! You can now log in.", [
            { text: "Sign In", onPress: () => navigation.navigate("Login") },
          ]);
        }}
      />
    </AuthScreenLayout>
  );
}

const styles = StyleSheet.create({
  formContent: { paddingBottom: 2 },
  messageBox: {
    flexDirection: "row",
    gap: 9,
    padding: 12,
    borderRadius: 14,
    backgroundColor: authTheme.colors.errorSoft,
    marginBottom: 12,
  },
  messageText: {
    flex: 1,
    fontFamily: "Inter_500Medium",
    color: authTheme.colors.error,
    fontSize: 12.5,
    lineHeight: 18,
  },
  fieldLabel: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 10.5,
    color: authTheme.colors.inkSoft,
    marginBottom: 3,
    letterSpacing: 0.15,
  },
  mobileRow: { flexDirection: "row", gap: 8, alignItems: "flex-start" },
  countryBadge: {
    height: 46,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: authTheme.colors.authBorder,
    borderRadius: 12,
    backgroundColor: authTheme.colors.authField,
    alignItems: "center",
    justifyContent: "center",
  },
  countryBadgeText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 13,
    color: authTheme.colors.ink,
  },
  mobileField: { flex: 1 },
  requirementsCard: {
    backgroundColor: "#F8FAFC",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginTop: -2,
    marginBottom: 8,
  },
  requirementsTitle: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 11,
    color: "#334155",
    marginBottom: 6,
  },
  requirementsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    rowGap: 5,
    columnGap: 8,
  },
  requirementItem: {
    width: "48%",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  requirementDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: "#CBD5E1",
  },
  requirementText: {
    fontFamily: "Inter_400Regular",
    fontSize: 11,
    color: "#64748B",
    flexShrink: 1,
  },
  requirementTextValid: {
    color: "#10B981",
    fontFamily: "Inter_500Medium",
  },
  termsText: {
    fontFamily: "Inter_400Regular",
    fontSize: 11.5,
    lineHeight: 16,
    color: authTheme.colors.slate,
    textAlign: "center",
    marginTop: 8,
  },
  linkText: { color: authTheme.colors.redDeep, fontFamily: "Inter_600SemiBold" },
  loginRow: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    flexWrap: "wrap",
    marginTop: 4,
    gap: 4,
  },
  loginText: { fontFamily: "Inter_400Regular", color: authTheme.colors.slate, fontSize: 12.5 },
  loginAction: { minHeight: 32, justifyContent: "center", paddingHorizontal: 4 },
  loginLink: { fontFamily: "Inter_600SemiBold", color: authTheme.colors.redDeep, fontSize: 12.5 },
});
