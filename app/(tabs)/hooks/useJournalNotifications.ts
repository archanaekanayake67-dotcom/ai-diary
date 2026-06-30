// hooks/useJournalNotifications.ts
//
// Drop this hook into your app root (e.g. _layout.tsx or AppProvider).
// It handles:
//   1. Requesting notification permission on first launch
//   2. Syncing/scheduling reminders on app start and each day
//   3. Cancelling reminders when the user saves a journal entry
//   4. Handling notification taps:
//        - Plain tap (no action)  → onNotificationTap()
//        - "✍️ Write" action      → onWriteText()
//        - "🎙️ Voice" action      → onWriteVoice()

import { useEffect, useRef } from "react";
import * as Notifications from "expo-notifications";
import {
  markTodayEntryDone,
  syncJournalReminders,
  NOTIFICATION_ACTION,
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
   * Called when the user taps the notification body (no action button pressed).
   * Navigate to the journal screen in your preferred default mode.
   */
  onNotificationTap?: () => void;

  /**
   * Called when the user taps the "✍️ Write" action button.
   * Navigate to JournalScreen in text-entry mode.
   */
  onWriteText?: () => void;

  /**
   * Called when the user taps the "🎙️ Voice" action button.
   * Navigate to VoiceRecordScreen.
   */
  onWriteVoice?: () => void;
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

    if (todayEntry && newCount !== prevEntryCountRef.current) {
      markTodayEntryDone().catch((err) =>
        console.warn("useJournalNotifications: markTodayEntryDone failed", err)
      );
    }

    prevEntryCountRef.current = newCount;
  }, [journalStore, dbReady]);

  // ── 3. Handle notification interactions ──────────────────────────────────
  useEffect(() => {
    const subscription = Notifications.addNotificationResponseReceivedListener(
      (response) => {
        const data       = response.notification.request.content.data;
        const actionId   = response.actionIdentifier;

        // Only handle our journal reminder notifications
        if (!data?.dateKey) return;

        if (actionId === NOTIFICATION_ACTION.WRITE_VOICE) {
          // User tapped "🎙️ Voice" action button
          options.onWriteVoice?.();
        } else if (actionId === NOTIFICATION_ACTION.WRITE_TEXT) {
          // User tapped "✍️ Write" action button
          options.onWriteText?.();
        } else {
          // Default tap (Notifications.DEFAULT_ACTION_IDENTIFIER)
          // Fall through to onWriteText as a sensible default,
          // or call the generic onNotificationTap if provided.
          options.onWriteText?.() ?? options.onNotificationTap?.();
        }
      }
    );

    return () => subscription.remove();
  }, [options.onNotificationTap, options.onWriteText, options.onWriteVoice]);

  // ── 4. Re-sync at midnight when the app is open ──────────────────────────
  useEffect(() => {
    if (!dbReady) return;

    const interval = setInterval(
      () => { syncJournalReminders().catch(() => {}); },
      60 * 60 * 1000
    );

    return () => clearInterval(interval);
  }, [dbReady]);
}

// ── Helper ─────────────────────────────────────────────────────────────────────
function todayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
