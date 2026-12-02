import React, { useCallback, useEffect, useRef } from "react";
import { Platform, StyleSheet, View } from "react-native";
import { ResizeMode, Video } from "expo-av";
import { StatusBar } from "expo-status-bar";
import {
  clearAuthSession,
  getStoredAuthToken,
  isJwtExpired,
} from "../../utils/authSession";

const splashVideo = require("../../../assets/pickandbook-splash-4s.mp4");
const FALLBACK_SPLASH_TIMEOUT_MS = 5500;

const SplashScreen = ({ navigation }) => {
  const isMountedRef = useRef(true);
  const navigatedRef = useRef(false);
  const targetRouteRef = useRef(null);
  const playbackFinishedRef = useRef(false);
  const fallbackTimerRef = useRef(null);

  const attemptNavigate = useCallback(() => {
    if (!isMountedRef.current || navigatedRef.current) return;
    if (!targetRouteRef.current || !playbackFinishedRef.current) return;

    navigatedRef.current = true;
    if (fallbackTimerRef.current) {
      clearTimeout(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }
    navigation?.replace?.(targetRouteRef.current);
  }, [navigation]);

  const finishPlayback = useCallback(() => {
    if (playbackFinishedRef.current) return;
    playbackFinishedRef.current = true;
    attemptNavigate();
  }, [attemptNavigate]);

  useEffect(() => {
    isMountedRef.current = true;

    const resolveSession = async () => {
      try {
        const token = await getStoredAuthToken();
        if (!isMountedRef.current) return;

        if (token && String(token).trim()) {
          if (isJwtExpired(token)) {
            if (__DEV__) {
              console.log("[SplashScreen] Stored token expired. Clearing session -> Login");
            }
            await clearAuthSession();
            targetRouteRef.current = "Login";
          } else {
            if (__DEV__) {
              console.log("[SplashScreen] Valid auth token found -> DashBoard");
            }
            targetRouteRef.current = "DashBoard";
          }
        } else {
          if (__DEV__) {
            console.log("[SplashScreen] No active token found -> Login");
          }
          targetRouteRef.current = "Login";
        }
      } catch (error) {
        if (__DEV__) {
          console.warn("[SplashScreen] Token verification error:", error?.message);
        }
        targetRouteRef.current = "Login";
      }

      attemptNavigate();
    };

    resolveSession();

    fallbackTimerRef.current = setTimeout(() => {
      if (__DEV__ && !playbackFinishedRef.current) {
        console.warn("[SplashScreen] Fallback timeout reached, advancing navigation.");
      }
      finishPlayback();
    }, FALLBACK_SPLASH_TIMEOUT_MS);

    return () => {
      isMountedRef.current = false;
      if (fallbackTimerRef.current) {
        clearTimeout(fallbackTimerRef.current);
        fallbackTimerRef.current = null;
      }
    };
  }, [attemptNavigate, finishPlayback]);

  const handlePlaybackStatusUpdate = useCallback(
    (status) => {
      if (status?.isLoaded && status?.didJustFinish) {
        finishPlayback();
      }
    },
    [finishPlayback]
  );

  const handleVideoError = useCallback(
    (error) => {
      if (__DEV__) {
        console.warn("[SplashScreen] Video playback error:", error);
      }
      finishPlayback();
    },
    [finishPlayback]
  );

  return (
    <View style={styles.container}>
      <StatusBar style="dark" hidden />
      <Video
        source={splashVideo}
        style={StyleSheet.absoluteFillObject}
        resizeMode={ResizeMode.COVER}
        shouldPlay
        isLooping={false}
        isMuted={Platform.OS === "web"}
        useNativeControls={false}
        onPlaybackStatusUpdate={handlePlaybackStatusUpdate}
        onError={handleVideoError}
      />
    </View>
  );
};

export default SplashScreen;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },
});
