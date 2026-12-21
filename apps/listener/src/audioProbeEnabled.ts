import { Platform } from "react-native";

// Explicitly opt the development build into a dedicated synthetic origin.
// A mismatched listener URL must never switch its playback or storage mode.
const probe = process.env.EXPO_PUBLIC_AUDIO_PROBE;
export const audioProbeEnabled =
  __DEV__ && (Platform.OS === "android" || Platform.OS === "ios") &&
  !!probe && probe === process.env.EXPO_PUBLIC_API_URL &&
  (probe === "http://127.0.0.1:8796" || /^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(probe));
