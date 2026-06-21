// services/notificationService.ts
//
// Install dependencies first:
//   npx expo install expo-notifications expo-task-manager
//
// What this does:
//   - Schedules 3 daily journal reminder notifications (1 PM, 5 PM, 9 PM)
//   - Each notification is personalised by Gemini, which studies the user's
//     recent journal entries to write a unique, contextual nudge
//   - If the user writes a journal entry for today, all remaining reminders
//     for that day are cancelled immediately
//   - State (whether today's entry is done, which slots have fired) is
//     persisted in AsyncStorage so it survives app restarts
//   - On a new day the state resets and the 3 slots are rescheduled

import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import { getAllJournalEntries, JournalEntry } from "./database";

// ─────────────────────────────────────────────────────────────────────────────
// Constants
// ─────────────────────────────────────────────────────────────────────────────

const STORAGE_KEY = "@journal_notification_state";

/** The three daily reminder slots */
export const REMINDER_SLOTS = [
  { id: "slot_1", hour: 13, minute: 0, label: "Afternoon" },
  { id: "slot_2", hour: 17, minute: 0, label: "Evening" },
  { id: "slot_3", hour: 21, minute: 0, label: "Night" },
] as const;

type SlotId = (typeof REMINDER_SLOTS)[number]["id"];

// ─────────────────────────────────────────────────────────────────────────────
// Persisted state shape
// ─────────────────────────────────────────────────────────────────────────────

interface NotificationState {
  /** YYYY-MM-DD — which day this state belongs to */
  dateKey: string;
  /** Has the user written today's entry? */
  entryDone: boolean;
  /** Which slots have already been scheduled (or fired) today */
  scheduledSlots: SlotId[];
  /** Expo notification IDs so we can cancel them */
  notificationIds: Record<SlotId, string | null>;
}

function todayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

async function loadState(): Promise<NotificationState> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed: NotificationState = JSON.parse(raw);
      // If persisted state is for today, use it; otherwise reset
      if (parsed.dateKey === todayKey()) return parsed;
    }
  } catch {
    // ignore — fall through to fresh state
  }
  return freshState();
}

function freshState(): NotificationState {
  return {
    dateKey: todayKey(),
    entryDone: false,
    scheduledSlots: [],
    notificationIds: { slot_1: null, slot_2: null, slot_3: null },
  };
}

async function saveState(state: NotificationState): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

// ─────────────────────────────────────────────────────────────────────────────
// Gemini — generate personalised notification messages
// ─────────────────────────────────────────────────────────────────────────────

const GEMINI_API_KEY = ""; // 🔑 Same key as geminiService.ts
const GEMINI_BASE    = "https://generativelanguage.googleapis.com/v1beta/models";
const MODEL          = "gemini-2.5-flash";

/**
 * Asks Gemini to generate 3 unique, personalised notification messages
 * (one per time slot) based on the user's recent journal entries.
 * Falls back to tasteful defaults if the API call fails.
 */
async function generateNotificationMessages(
  recentEntries: JournalEntry[]
): Promise<{ slot_1: string; slot_2: string; slot_3: string }> {

  const defaults = {
    slot_1: "☀️ Good afternoon! Take a moment to write today's journal entry.",
    slot_2: "🌤️ How's your evening going? Your diary is waiting for today's story.",
    slot_3: "🌙 Before you sleep — capture today in a few words. You'll be glad you did.",
  };

  if (!GEMINI_API_KEY || GEMINI_API_KEY.startsWith("YOUR_")) return defaults;

  // Build a compact summary of recent entries for context
  const entrySummary = recentEntries
    .slice(0, 7) // last 7 entries max
    .map((e) => `[${e.date}] Mood: ${e.mood} — "${e.body.slice(0, 120)}${e.body.length > 120 ? "…" : ""}"`)
    .join("\n");

  const prompt = `You are a warm, encouraging personal diary companion. Based on the user's recent journal entries below, write 3 short push notification messages to remind them to write today's journal entry.

Each message:
- Must be unique in tone/angle (don't repeat the same idea)
- Must be concise: max 90 characters including the emoji
- Should feel personal, specific to their recent mood/experiences — NOT generic
- Should be warm, gentle, and motivating — never guilt-tripping
- slot_1 = afternoon reminder (1 PM vibe — start of reflection)
- slot_2 = evening reminder (5 PM vibe — day winding down)
- slot_3 = night reminder (9 PM vibe — before bed, last chance)

RECENT JOURNAL ENTRIES:
${entrySummary || "No entries yet — this is a new user."}

Respond ONLY with a valid JSON object, no markdown fences:
{
  "slot_1": "...",
  "slot_2": "...",
  "slot_3": "..."
}`;

  try {
    const url  = `${GEMINI_BASE}/${MODEL}:generateContent?key=${GEMINI_API_KEY}`;
    const resp = await fetch(url, {
      method:  "POST",
      headers: { "Content-Type": "application/json" },
      body:    JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
    });

    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);

    const data      = await resp.json();
    const raw: string = data?.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
    const clean     = raw.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
    const parsed    = JSON.parse(clean);

    return {
      slot_1: parsed.slot_1 || defaults.slot_1,
      slot_2: parsed.slot_2 || defaults.slot_2,
      slot_3: parsed.slot_3 || defaults.slot_3,
    };
  } catch (err) {
    console.warn("notificationService: Gemini message generation failed, using defaults.", err);
    return defaults;
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Permission helpers
// ─────────────────────────────────────────────────────────────────────────────

export async function requestNotificationPermission(): Promise<boolean> {
  const { status: existing } = await Notifications.getPermissionsAsync();
  if (existing === "granted") return true;

  const { status } = await Notifications.requestPermissionsAsync();
  return status === "granted";
}

// ─────────────────────────────────────────────────────────────────────────────
// Core scheduling logic
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Call this once on app start and whenever the user saves a journal entry.
 *
 * - On a new day: resets state, generates fresh AI messages, schedules all 3 slots
 * - If today's entry is already done: cancels any pending reminders
 * - If the day is the same: only schedules slots that haven't been scheduled yet
 *   and whose time hasn't passed
 */
export async function syncJournalReminders(): Promise<void> {
  const hasPermission = await requestNotificationPermission();
  if (!hasPermission) return;

  const state = await loadState();

  // ── Mark entry as done if one exists for today ───────────────────────────
  const entries = getAllJournalEntries();
  const todayEntry = entries.find((e) => e.date === todayKey());
  if (todayEntry) {
    state.entryDone = true;
  }

  // ── If entry is done, cancel everything and stop ─────────────────────────
  if (state.entryDone) {
    await cancelAllTodayReminders(state);
    state.scheduledSlots = REMINDER_SLOTS.map((s) => s.id); // mark all as "handled"
    await saveState(state);
    return;
  }

  // ── Generate AI messages (only once per day — if no slots scheduled yet) ─
  let messages: { slot_1: string; slot_2: string; slot_3: string } | null = null;
  const needsMessages = state.scheduledSlots.length === 0;
  if (needsMessages) {
    messages = await generateNotificationMessages(entries);
  }

  // ── Schedule each slot that hasn't been scheduled and is still in the future
  const now = new Date();
  for (const slot of REMINDER_SLOTS) {
    if (state.scheduledSlots.includes(slot.id)) continue; // already scheduled

    // Build the trigger time for today
    const trigger = new Date();
    trigger.setHours(slot.hour, slot.minute, 0, 0);

    if (trigger <= now) continue; // time has already passed today

    // Lazily generate messages if we somehow skipped it above
    if (!messages) {
      messages = await generateNotificationMessages(entries);
    }

    const body = messages[slot.id];

    const notifId = await Notifications.scheduleNotificationAsync({
      content: {
        title: "📓 Journal Reminder",
        body,
        sound: true,
        // Pass slot id so the app can react when tapped
        data: { slotId: slot.id, dateKey: todayKey() },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: trigger,
      },
    });

    state.notificationIds[slot.id] = notifId;
    state.scheduledSlots.push(slot.id);

    console.log(`[Notifications] Scheduled ${slot.label} reminder (${slot.id}) at ${trigger.toLocaleTimeString()}`);
  }

  await saveState(state);
}

/**
 * Call this immediately after the user saves a journal entry for today.
 * Cancels all pending reminders and marks the day as done.
 */
export async function markTodayEntryDone(): Promise<void> {
  const state = await loadState();
  if (state.entryDone) return; // already done

  state.entryDone = true;
  await cancelAllTodayReminders(state);
  state.scheduledSlots = REMINDER_SLOTS.map((s) => s.id);
  await saveState(state);

  console.log("[Notifications] Today's entry done — all reminders cancelled.");
}

/**
 * Cancel every notification that was scheduled for today.
 */
async function cancelAllTodayReminders(state: NotificationState): Promise<void> {
  for (const slot of REMINDER_SLOTS) {
    const id = state.notificationIds[slot.id];
    if (id) {
      try {
        await Notifications.cancelScheduledNotificationAsync(id);
      } catch {
        // Notification may have already fired — that's fine
      }
      state.notificationIds[slot.id] = null;
    }
  }
}

/**
 * Returns a debug snapshot of today's notification state.
 * Useful for a settings screen or developer panel.
 */
export async function getNotificationStatus(): Promise<NotificationState> {
  return loadState();
}
