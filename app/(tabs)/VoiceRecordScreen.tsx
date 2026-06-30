// VoiceRecordScreen.tsx
// UI redesigned to match glassmorphism theme.
// All original logic (recording, Gemini transcription, processing) is 100% unchanged.

import { Audio } from "expo-av";
import Constants from "expo-constants";
import * as FileSystem from "expo-file-system/legacy";
import { LinearGradient } from "expo-linear-gradient";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Easing,
  Image,
  Modal,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "./context/ThemeContext";
import { GeminiJournalResult, processJournalEntry } from "./services/geminiService";

// ── Types (unchanged) ─────────────────────────────────────────────────────────
type RecordState = "idle" | "recording" | "processing" | "done" | "error";

interface VoiceRecordScreenProps {
  visible: boolean;
  onClose: () => void;
  onResult: (result: GeminiJournalResult, rawTranscript: string) => void;
  /** Pass a getter so we always read the live todo list at processing time, not a stale snapshot */
  existingTodos: { id: string; text: string }[] | (() => { id: string; text: string }[]);
}

// ── Waveform (unchanged) ──────────────────────────────────────────────────────
const BAR_COUNT = 32;
const BASE_HEIGHTS = [
  18,30,22,40,28,50,36,44,20,38,52,24,46,32,
  18,42,30,54,26,38,22,48,36,28,44,20,34,16,
  28,40,22,36,
];

const formatDuration = (secs: number): string => {
  const m = Math.floor(secs / 60).toString().padStart(2, "0");
  const s = (secs % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
};

// ── Main Component ────────────────────────────────────────────────────────────
const VoiceRecordScreen: React.FC<VoiceRecordScreenProps> = ({
  visible, onClose, onResult, existingTodos,
}) => {
  const { theme } = useTheme();
  const [state,      setState]      = useState<RecordState>("idle");
  const [duration,   setDuration]   = useState(0);
  const [errorMsg,   setErrorMsg]   = useState("");
  const [transcript, setTranscript] = useState("");

  const recordingRef = useRef<Audio.Recording | null>(null);
  const timerRef     = useRef<ReturnType<typeof setInterval> | null>(null);
  const pulseAnim    = useRef(new Animated.Value(1)).current;
  const ripple1      = useRef(new Animated.Value(1)).current;
  const ripple2      = useRef(new Animated.Value(1)).current;
  const rippleOp1    = useRef(new Animated.Value(0.5)).current;
  const rippleOp2    = useRef(new Animated.Value(0.3)).current;
  const waveAnims    = useRef(
    Array.from({ length: BAR_COUNT }, () => new Animated.Value(0.15))
  ).current;

  // ── Pulse + ripple (recording) ────────────────────────────────────────────
  useEffect(() => {
    if (state === "recording") {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1.12, duration: 700, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 1,    duration: 700, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        ])
      ).start();

      // Ripple ring 1
      Animated.loop(
        Animated.parallel([
          Animated.timing(ripple1, { toValue: 1.6, duration: 1400, easing: Easing.out(Easing.ease), useNativeDriver: true }),
          Animated.timing(rippleOp1, { toValue: 0, duration: 1400, useNativeDriver: true }),
        ])
      ).start();

      // Ripple ring 2 (offset)
      setTimeout(() => {
        Animated.loop(
          Animated.parallel([
            Animated.timing(ripple2, { toValue: 1.6, duration: 1400, easing: Easing.out(Easing.ease), useNativeDriver: true }),
            Animated.timing(rippleOp2, { toValue: 0, duration: 1400, useNativeDriver: true }),
          ])
        ).start();
      }, 700);
    } else {
      pulseAnim.stopAnimation(); pulseAnim.setValue(1);
      ripple1.stopAnimation();   ripple1.setValue(1);   rippleOp1.setValue(0.5);
      ripple2.stopAnimation();   ripple2.setValue(1);   rippleOp2.setValue(0.3);
    }
  }, [state]);

  // ── Waveform animation (unchanged logic) ──────────────────────────────────
  useEffect(() => {
    if (state === "recording") {
      waveAnims.forEach((anim, i) => {
        const delay = (i * 40) % 400;
        Animated.loop(
          Animated.sequence([
            Animated.timing(anim, { toValue: 0.3 + Math.random() * 0.7, duration: 350 + Math.random() * 250, delay, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
            Animated.timing(anim, { toValue: 0.1 + Math.random() * 0.4, duration: 350 + Math.random() * 250, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
          ])
        ).start();
      });
    } else {
      waveAnims.forEach((anim) => { anim.stopAnimation(); anim.setValue(0.15); });
    }
  }, [state]);

  // ── Duration timer (unchanged) ────────────────────────────────────────────
  useEffect(() => {
    if (state === "recording") {
      timerRef.current = setInterval(() => setDuration((d) => d + 1), 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [state]);

  // ── Reset when closed (unchanged) ─────────────────────────────────────────
  useEffect(() => {
    if (!visible) {
      setTimeout(() => { setState("idle"); setDuration(0); setErrorMsg(""); setTranscript(""); }, 300);
    }
  }, [visible]);

  // ── Start recording (unchanged) ───────────────────────────────────────────
  const startRecording = useCallback(async () => {
    try {
      const { status } = await Audio.requestPermissionsAsync();
      if (status !== "granted") { setErrorMsg("Microphone permission denied. Please enable it in settings."); setState("error"); return; }
      await Audio.setAudioModeAsync({ allowsRecordingIOS: true, playsInSilentModeIOS: true });
      const { recording } = await Audio.Recording.createAsync(Audio.RecordingOptionsPresets.HIGH_QUALITY);
      recordingRef.current = recording;
      setDuration(0);
      setState("recording");
    } catch (err) {
      console.error("Start recording error:", err);
      setErrorMsg("Could not start recording. Please try again.");
      setState("error");
    }
  }, []);

  // ── Stop + transcribe ─────────────────────────────────────────────────────
  const stopAndProcess = useCallback(async () => {
    if (!recordingRef.current) return;
    setState("processing");
    try {
      const recording = recordingRef.current;
      recordingRef.current = null;

      // Stop and unload — this finalises the file on disk
      await recording.stopAndUnloadAsync();

      // Get URI after stopping (works reliably on both platforms post-unload)
      const uri = recording.getURI();
      if (!uri) throw new Error("No recording URI — the audio file was not created.");

      // Poll for the file to appear on disk (Android can take >1 s to flush)
      const base64Audio = await waitForFileAndRead(uri);

      const rawTranscript = await transcribeAudioWithGemini(base64Audio);
      setTranscript(rawTranscript);

      // Resolve live todos at the moment of processing (not the stale mount-time snapshot)
      const liveTodos = typeof existingTodos === "function" ? existingTodos() : existingTodos;
      const result = await processJournalEntry(rawTranscript, liveTodos);
      setState("done");
      setTimeout(() => { onResult(result, rawTranscript); onClose(); }, 1200);
    } catch (err: any) {
      console.error("VoiceRecordScreen processing error:", err);
      setErrorMsg(err?.message ?? "Something went wrong. Please try again.");
      setState("error");
    }
  }, [existingTodos, onResult, onClose]);

  // ── Cancel (unchanged) ────────────────────────────────────────────────────
  const handleCancel = useCallback(async () => {
    if (recordingRef.current) {
      try { await recordingRef.current.stopAndUnloadAsync(); } catch (_) {}
      recordingRef.current = null;
    }
    onClose();
  }, [onClose]);

  // ── Derived colours ───────────────────────────────────────────────────────
  const btnColor =
    state === "recording"  ? "#FF3B30" :
    state === "processing" ? theme.accent + "99" :
    state === "done"       ? "#4CD964" :
    theme.accent;

  const stateLabel =
    state === "idle"       ? "Tap to begin" :
    state === "recording"  ? "Listening…" :
    state === "processing" ? "AI is thinking…" :
    state === "done"       ? "All done!" :
    "Try again";

  const hint =
    state === "idle"       ? "Speak naturally — AI will write your journal entry" :
    state === "recording"  ? "Tap the square to stop recording" :
    state === "processing" ? "Analysing your voice…" :
    state === "done"       ? "Adding to your journal!" : "";

  const FALLBACK_GRADIENT: [string, string, string] = ["#1a1a3e", "#2d1b4e", "#1a2a4e"];
  const rawGradient = theme?.wallpaper?.gradient;
  const [g0, g1, g2]: [string, string, string] =
    Array.isArray(rawGradient) && rawGradient.length >= 3 && rawGradient.every(Boolean)
      ? [rawGradient[0], rawGradient[1], rawGradient[2]]
      : FALLBACK_GRADIENT;
  const customUri = theme?.wallpaper?.customUri;

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={handleCancel}>
      <View style={styles.root}>
        {/* Wallpaper — custom photo or gradient */}
        {customUri ? (
          <Image source={{ uri: customUri }} style={StyleSheet.absoluteFill} resizeMode="cover" />
        ) : (
          <LinearGradient colors={[g0, g1, g2]} style={StyleSheet.absoluteFill} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} />
        )}
        {/* Overlay for depth/readability */}
        <View style={[styles.overlay, { backgroundColor: theme.isDark ? "rgba(0,0,0,0.45)" : "rgba(255,255,255,0.15)" }]} />

        <SafeAreaView style={styles.safe}>
          <StatusBar barStyle={theme.isDark ? "light-content" : "dark-content"} backgroundColor="transparent" translucent />

          {/* ── Header ── */}
          <View style={styles.header}>
            <TouchableOpacity
              style={[styles.iconBtn, { backgroundColor: theme.glass, borderColor: theme.glassBorder }]}
              onPress={handleCancel}
            >
              <Text style={[styles.iconBtnText, { color: theme.accent }]}>✕</Text>
            </TouchableOpacity>
            <Text style={[styles.headerTitle, { color: theme.textPrimary }]}>Voice Entry</Text>
            <View style={[styles.iconBtn, { backgroundColor: theme.glass, borderColor: theme.glassBorder }]}>
              <Text style={styles.iconBtnText}>🎙️</Text>
            </View>
          </View>

          {/* ── Body ── */}
          <View style={styles.body}>

            {/* State label */}
            <Text style={[styles.stateLabel, { color: theme.textPrimary }]}>{stateLabel}</Text>

            {/* Waveform */}
            <View style={[styles.waveCard, { backgroundColor: theme.glass, borderColor: theme.glassBorder }]}>
              <View style={styles.waveRow}>
                {waveAnims.map((anim, i) => (
                  <Animated.View
                    key={i}
                    style={[
                      styles.bar,
                      {
                        height: BASE_HEIGHTS[i % BASE_HEIGHTS.length],
                        backgroundColor:
                          state === "recording"
                            ? i % 3 === 0 ? theme.accent
                            : i % 3 === 1 ? theme.accent + "AA"
                            : theme.accent + "55"
                            : theme.glassBorder,
                        transform: [{ scaleY: anim }],
                      },
                    ]}
                  />
                ))}
              </View>

              {/* Duration */}
              {(state === "recording" || state === "processing") && (
                <Text style={[styles.duration, { color: theme.accent }]}>{formatDuration(duration)}</Text>
              )}
            </View>

            {/* ── Mic button area ── */}
            <View style={styles.micArea}>

              {/* Ripple rings (recording only) */}
              {state === "recording" && (
                <>
                  <Animated.View style={[
                    styles.ripple,
                    { borderColor: btnColor, transform: [{ scale: ripple1 }], opacity: rippleOp1 }
                  ]} />
                  <Animated.View style={[
                    styles.ripple,
                    { borderColor: btnColor, transform: [{ scale: ripple2 }], opacity: rippleOp2 }
                  ]} />
                </>
              )}

              {/* Button */}
              {(state === "idle" || state === "error") && (
                <TouchableOpacity onPress={startRecording} activeOpacity={0.85}>
                  <View style={[styles.micOuter, { backgroundColor: btnColor + "22" }]}>
                    <LinearGradient
                      colors={[btnColor, btnColor + "CC"]}
                      style={styles.micInner}
                      start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                    >
                      <Text style={styles.micIcon}>🎙️</Text>
                    </LinearGradient>
                  </View>
                </TouchableOpacity>
              )}

              {state === "recording" && (
                <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
                  <TouchableOpacity onPress={stopAndProcess} activeOpacity={0.85}>
                    <View style={[styles.micOuter, { backgroundColor: btnColor + "22" }]}>
                      <LinearGradient
                        colors={[btnColor, btnColor + "CC"]}
                        style={styles.micInner}
                        start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                      >
                        <View style={styles.stopSquare} />
                      </LinearGradient>
                    </View>
                  </TouchableOpacity>
                </Animated.View>
              )}

              {state === "processing" && (
                <View style={[styles.micOuter, { backgroundColor: btnColor + "22" }]}>
                  <LinearGradient
                    colors={[btnColor, btnColor + "CC"]}
                    style={styles.micInner}
                    start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                  >
                    <ActivityIndicator size="large" color="#fff" />
                  </LinearGradient>
                </View>
              )}

              {state === "done" && (
                <View style={[styles.micOuter, { backgroundColor: btnColor + "22" }]}>
                  <LinearGradient
                    colors={[btnColor, btnColor + "99"]}
                    style={styles.micInner}
                    start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                  >
                    <Text style={styles.doneCheck}>✓</Text>
                  </LinearGradient>
                </View>
              )}
            </View>

            {/* Hint */}
            {!!hint && (
              <Text style={[styles.hint, { color: theme.textMuted }]}>{hint}</Text>
            )}

            {/* Error */}
            {state === "error" && (
              <View style={[styles.errorBox, { backgroundColor: theme.glass, borderColor: "#FF3B30" }]}>
                <Text style={[styles.errorTxt, { color: "#FF3B30" }]}>⚠️  {errorMsg}</Text>
              </View>
            )}

            {/* Transcript preview */}
            {transcript.length > 0 && state !== "done" && (
              <View style={[styles.transcriptBox, { backgroundColor: theme.glass, borderColor: theme.glassBorder }]}>
                <Text style={[styles.transcriptLabel, { color: theme.accent }]}>TRANSCRIPT</Text>
                <Text style={[styles.transcriptText, { color: theme.textSecondary }]} numberOfLines={4}>{transcript}</Text>
              </View>
            )}
          </View>

          {/* ── Footer tips ── */}
          <View style={[styles.tipsCard, { backgroundColor: theme.glass, borderColor: theme.glassBorder }]}>
            {[
              ["📝", "Mention tasks to auto-add them to your to-do list"],
              ["🎭", "Your mood will be detected automatically"],
              ["✨", "AI will polish your entry for you"],
            ].map(([icon, tip]) => (
              <View key={tip} style={styles.tipRow}>
                <Text style={styles.tipIcon}>{icon}</Text>
                <Text style={[styles.tipText, { color: theme.textMuted }]}>{tip}</Text>
              </View>
            ))}
          </View>

        </SafeAreaView>
      </View>
    </Modal>
  );
};

// ── Wait for file to appear on disk, then read as base64 ─────────────────────
// Android can take several seconds to flush the recording to disk after
// stopAndUnloadAsync resolves. We poll every 300 ms for up to 10 s rather
// than using a fixed delay, so fast devices aren't penalised.
async function waitForFileAndRead(
  uri: string,
  maxWaitMs = 10_000,
  intervalMs = 300
): Promise<string> {
  const deadline = Date.now() + maxWaitMs;

  while (Date.now() < deadline) {
    const info = await FileSystem.getInfoAsync(uri);

    if (info.exists && (info as any).size > 0) {
      const base64 = await FileSystem.readAsStringAsync(uri, {
        encoding: FileSystem.EncodingType.Base64,
      });
      if (base64) return base64;
    }

    // File not ready yet — wait one interval then retry
    await new Promise<void>((resolve) => setTimeout(resolve, intervalMs));
  }

  throw new Error(
    "Recording file not found after 10 s — please check microphone permissions and try again."
  );
}

// ── Gemini transcription (100% unchanged) ─────────────────────────────────────
async function transcribeAudioWithGemini(base64Audio: string): Promise<string> {
  const BACKEND_URL = Constants.expoConfig?.extra?.backendUrl ?? "";
  const APP_SECRET  = Constants.expoConfig?.extra?.appSecret  ?? "";

  const body = {
    contents: [{
      parts: [
        { inlineData: { mimeType: "audio/m4a", data: base64Audio } },
        { text: "Please transcribe everything said in this audio recording exactly as spoken. Return ONLY the plain text transcript with no extra commentary, labels, or formatting." },
      ],
    }],
  };

  const resp = await fetch(`${BACKEND_URL}/api/gemini`, {
    method:  "POST",
    headers: {
      "Content-Type": "application/json",
      "x-app-secret": APP_SECRET,
    },
    body: JSON.stringify(body),
  });

  if (!resp.ok) { const err = await resp.text(); throw new Error(`Transcription error: ${err}`); }
  const data = await resp.json();
  const text: string = data?.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
  if (!text.trim()) throw new Error("Gemini returned an empty transcript.");
  return text.trim();
}
export default VoiceRecordScreen;

// ── Styles ────────────────────────────────────────────────────────────────────
const MIC_OUTER = 130;
const MIC_INNER = 96;

const styles = StyleSheet.create({
  root:   { flex: 1 },
  overlay:{ ...StyleSheet.absoluteFillObject },
  safe:   { flex: 1 },

  header: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: 20, paddingTop: 20, paddingBottom: 12,
  },
  iconBtn: {
    width: 44, height: 44, borderRadius: 14, borderWidth: 1,
    alignItems: "center", justifyContent: "center",
  },
  iconBtnText:  { fontSize: 16, fontWeight: "700" },
  headerTitle:  { fontSize: 20, fontWeight: "900", letterSpacing: 0.3 },

  body: {
    flex: 1, alignItems: "center", justifyContent: "center",
    paddingHorizontal: 24, gap: 22,
  },

  stateLabel: { fontSize: 22, fontWeight: "800", letterSpacing: -0.3, textAlign: "center" },

  // Waveform card
  waveCard: {
    width: "100%", borderRadius: 22, borderWidth: 1,
    paddingVertical: 16, paddingHorizontal: 12, alignItems: "center", gap: 10,
  },
  waveRow: { flexDirection: "row", alignItems: "center", gap: 3, height: 60 },
  bar:     { width: 5, borderRadius: 3 },
  duration:{ fontSize: 30, fontWeight: "200", letterSpacing: 3 },

  // Mic button
  micArea: { alignItems: "center", justifyContent: "center", width: MIC_OUTER + 80, height: MIC_OUTER + 80 },
  ripple:  {
    position: "absolute",
    width: MIC_OUTER, height: MIC_OUTER, borderRadius: MIC_OUTER / 2,
    borderWidth: 2,
  },
  micOuter: {
    width: MIC_OUTER, height: MIC_OUTER, borderRadius: MIC_OUTER / 2,
    alignItems: "center", justifyContent: "center",
  },
  micInner: {
    width: MIC_INNER, height: MIC_INNER, borderRadius: MIC_INNER / 2,
    alignItems: "center", justifyContent: "center",
    shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.45, shadowRadius: 20, elevation: 0,
  },
  micIcon:   { fontSize: 42 },
  stopSquare:{ width: 30, height: 30, borderRadius: 7, backgroundColor: "#fff" },
  doneCheck: { fontSize: 44, color: "#fff", fontWeight: "700" },

  hint: { fontSize: 13, textAlign: "center", lineHeight: 20, paddingHorizontal: 20 },

  errorBox: { borderRadius: 16, borderWidth: 1.5, padding: 14, width: "100%" },
  errorTxt: { fontSize: 13, lineHeight: 20, fontWeight: "500" },

  transcriptBox: { borderRadius: 16, borderWidth: 1, padding: 14, width: "100%" },
  transcriptLabel:{ fontSize: 10, fontWeight: "800", letterSpacing: 1.2, marginBottom: 6 },
  transcriptText: { fontSize: 14, lineHeight: 22 },

  // Tips
  tipsCard: {
    marginHorizontal: 20, marginBottom: 24, borderRadius: 20, borderWidth: 1,
    paddingHorizontal: 18, paddingVertical: 14, gap: 8,
  },
  tipRow:  { flexDirection: "row", alignItems: "center", gap: 10 },
  tipIcon: { fontSize: 16 },
  tipText: { fontSize: 12, flex: 1, lineHeight: 18 },
});
