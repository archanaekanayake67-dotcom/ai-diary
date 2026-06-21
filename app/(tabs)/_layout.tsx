// _layout.tsx  (root) — UPDATED
//
// Changes from original:
//   • Imports and uses useJournalNotifications() inside a thin inner wrapper
//     (the hook needs to be inside AppProvider to access useAppContext)
//   • onNotificationTap navigates the user to the journal tab/screen;
//     replace the console.log with your own navigation call if needed.

import React from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AppProvider } from "./context/AppContext";
import { ThemeProvider } from "./context/ThemeContext";
import { useJournalNotifications } from "./hooks/useJournalNotifications";
import HomeScreen from "./index";

// ── Inner component so hooks can access AppProvider context ─────────────────
function AppShell() {
  useJournalNotifications({
    onNotificationTap: () => {
      // TODO: Replace with your navigation call, e.g.:
      //   router.push("/journal");
      // or emit an event your HomeScreen listens to.
      console.log("[Notifications] User tapped journal reminder — navigate to journal screen.");
    },
  });

  return <HomeScreen />;
}

// ── Root ─────────────────────────────────────────────────────────────────────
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
