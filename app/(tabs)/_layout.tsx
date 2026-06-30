// _layout.tsx  (root) — UPDATED
//
// Changes from original:
//   • Passes three callbacks to useJournalNotifications:
//       - onWriteText  → navigates to JournalScreen (text mode)
//       - onWriteVoice → navigates to VoiceRecordScreen
//       - onNotificationTap → fallback (same as onWriteText here)
//   • Uses an EventEmitter pattern so AppShell can signal HomeScreen
//     to open a specific tab/modal without prop drilling.
//
// How navigation works in this app:
//   HomeScreen manages which screen is visible via its own state.
//   We use a simple global event emitter (mitt-like) to fire "openJournal"
//   and "openVoice" events from AppShell → HomeScreen listens in useEffect.
//
// If you already have a router (expo-router / react-navigation), replace
// the emitter calls with router.push("/journal") etc.

import React from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AppProvider } from "./context/AppContext";
import { ThemeProvider } from "./context/ThemeContext";
import { useJournalNotifications } from "./hooks/useJournalNotifications";
import HomeScreen from "./index";

// ── Tiny event emitter (no extra dependency needed) ───────────────────────────
type AppEvent = "openJournal" | "openVoice";
type Listener = () => void;

class AppEventEmitter {
  private listeners: Partial<Record<AppEvent, Listener[]>> = {};

  on(event: AppEvent, listener: Listener) {
    if (!this.listeners[event]) this.listeners[event] = [];
    this.listeners[event]!.push(listener);
  }

  off(event: AppEvent, listener: Listener) {
    this.listeners[event] = (this.listeners[event] ?? []).filter((l) => l !== listener);
  }

  emit(event: AppEvent) {
    (this.listeners[event] ?? []).forEach((l) => l());
  }
}

export const appEvents = new AppEventEmitter();

// ── Inner component so hooks can access AppProvider context ───────────────────
function AppShell() {
  useJournalNotifications({
    // Plain tap on notification body → open journal in text mode
    onNotificationTap: () => {
      appEvents.emit("openJournal");
    },

    // "✍️ Write" action button → open journal text entry
    onWriteText: () => {
      appEvents.emit("openJournal");
    },

    // "🎙️ Voice" action button → open voice recorder directly
    onWriteVoice: () => {
      appEvents.emit("openVoice");
    },
  });

  return <HomeScreen />;
}

// ── Root ──────────────────────────────────────────────────────────────────────
export default function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <AppProvider>
          <AppShell />
        </AppProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// WIRING IN HomeScreen / index.tsx
// ─────────────────────────────────────────────────────────────────────────────
//
// In your HomeScreen (index.tsx), add this inside the component:
//
//   import { appEvents } from "./_layout";
//
//   useEffect(() => {
//     const openJournal = () => {
//       // Whatever you do to show the journal tab / screen
//       setActiveScreen("journal");          // example
//       // or: router.push("/journal");
//     };
//
//     const openVoice = () => {
//       // Whatever you do to open VoiceRecordScreen
//       setShowVoiceModal(true);             // example
//       // or: router.push("/voice");
//     };
//
//     appEvents.on("openJournal", openJournal);
//     appEvents.on("openVoice",   openVoice);
//
//     return () => {
//       appEvents.off("openJournal", openJournal);
//       appEvents.off("openVoice",   openVoice);
//     };
//   }, []);
