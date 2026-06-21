// hooks/useJournalNotifications.ts
//
// Drop this hook into your app root (e.g. _layout.tsx or AppProvider).
// It handles:
//   1. Requesting notification permission on first launch
//   2. Syncing/scheduling reminders on app start and each day
//   3. Cancelling reminders when the user saves a journal entry
//   4. Handling notification taps (optional: navigate to journal screen)

import { useEffect, useRef } from "react";
import * as Notifications from "expo-notifications";
import {
  markTodayEntryDone,
  syncJournalReminders,
} from "../services/notificationService";
import { useAppContext } from "../context/AppContext";

// Configure how notifications appear when the app is in the foreground
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge:  false,
    shouldShowBanner: true,
    shouldShowList:   true,
  }),
});

interface UseJournalNotificationsOptions {
  /**
   * Optional callback triggered when the user taps a reminder notification.
   * Use this to navigate to the journal screen.
   */
  onNotificationTap?: () => void;
}

export function useJournalNotifications(
  options: UseJournalNotificationsOptions = {}
): void {
  const { journalStore, dbReady } = useAppContext();
  const prevEntryCountRef          = useRef<number>(0);

  // ── 1. Sync reminders once the DB is ready ───────────────────────────────
  useEffect(() => {
    if (!dbReady) return;
    syncJournalReminders().catch((err) =>
      console.warn("useJournalNotifications: syncJournalReminders failed", err)
    );
  }, [dbReady]);

  // ── 2. Re-sync every time journalStore changes (new entry saved) ─────────
  useEffect(() => {
    if (!dbReady) return;

    const today = todayKey();
    const todayEntry = journalStore[today];
    const newCount   = Object.keys(journalStore).length;

    // If today's entry just appeared, cancel remaining reminders immediately
    if (todayEntry && newCount !== prevEntryCountRef.current) {
      markTodayEntryDone().catch((err) =>
        console.warn("useJournalNotifications: markTodayEntryDone failed", err)
      );
    }

    prevEntryCountRef.current = newCount;
  }, [journalStore, dbReady]);

  // ── 3. Handle notification tap ───────────────────────────────────────────
  useEffect(() => {
    if (!options.onNotificationTap) return;

    const subscription = Notifications.addNotificationResponseReceivedListener(
      (response) => {
        const data = response.notification.request.content.data;
        // Only handle our journal reminders
        if (data?.dateKey) {
          options.onNotificationTap?.();
        }
      }
    );

    return () => subscription.remove();
  }, [options.onNotificationTap]);

  // ── 4. Re-sync at midnight when the app is open ──────────────────────────
  useEffect(() => {
    if (!dbReady) return;

    const interval = setInterval(
      () => {
        syncJournalReminders().catch(() => {});
      },
      // Check every hour — lightweight, just reads AsyncStorage + possibly
      // schedules one notification if the day rolled over while app is open
      60 * 60 * 1000
    );

    return () => clearInterval(interval);
  }, [dbReady]);
}

// ── Helper (duplicated locally to avoid circular imports) ─────────────────────
function todayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
