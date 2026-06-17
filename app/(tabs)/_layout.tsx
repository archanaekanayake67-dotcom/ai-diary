// _layout.tsx  (root)
// Wraps the app with SafeAreaProvider (required by useSafeAreaInsets),
// ThemeProvider, and AppProvider.
//
// FIX: SafeAreaProvider added so every screen can use useSafeAreaInsets()
//      to correctly avoid the status bar, device notch, and system nav buttons.

import React from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AppProvider } from "./context/AppContext";
import { ThemeProvider } from "./context/ThemeContext";
import HomeScreen from "./index";

export default function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <AppProvider>
          <HomeScreen />
        </AppProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
