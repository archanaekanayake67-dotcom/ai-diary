// services/geminiService.ts
//
// Single Gemini API call covers everything:
//   • Journal entry (polished first-person)
//   • Mood + emoji + color
//   • Completed tasks + new open tasks
//   • Follow-up questions (→ tomorrow 8 AM notification)
//   • AI reminders (→ tomorrow 9 AM, 11 AM … notifications)
//   • 3 notification messages for tomorrow's daily reminders (1 PM / 5 PM / 9 PM)
//     ↑ these replace the second Gemini call that notificationService used to make
//
// notificationService.scheduleNextDayReminders() receives the pre-written
// notification texts directly — no second API call needed.

import Constants from "expo-constants";
import { getAllJournalEntries, JournalEntry } from "./database";
import { scheduleNextDayReminders } from "./notificationService";

const BACKEND_URL = Constants.expoConfig?.extra?.backendUrl ?? "";
const APP_SECRET  = Constants.expoConfig?.extra?.appSecret  ?? "";

// ── Types ──────────────────────────────────────────────────────────────────────

export interface GeminiReminder {
  reminderReason:  string;
  reminderMessage: string;
}

/** Notification texts for tomorrow's 3 daily reminder slots, generated inline. */
export interface NotificationMessages {
  slot_1: string; // 1:00 PM
  slot_2: string; // 5:00 PM
  slot_3: string; // 9:00 PM
}

export interface GeminiJournalResult {
  organizedEntry: string;
  closingNote:    string;
  mood:           string;
  moodEmoji:      string;
  moodColor:      string;
  todosToAdd:      string[];
  todosToComplete: string[];
  followUpQuestions:    string[];
  reminders:            GeminiReminder[];
  notificationMessages: NotificationMessages; // ← new: replaces second API call
  wins:             string[];
  gratitude:        string[];
  memoryCandidates: string[];
  people:           string[];
  locations:        string[];
  events:           string[];
}

// ── Shared fetch helper ────────────────────────────────────────────────────────

async function geminiPost(body: object): Promise<string> {
  const resp = await fetch(`${BACKEND_URL}/api/gemini`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-app-secret": APP_SECRET,
    },
    body: JSON.stringify(body),
  });

  if (!resp.ok) {
    const errText = await resp.text().catch(() => `HTTP ${resp.status}`);
    throw new Error(`Proxy error (${resp.status}): ${errText}`);
  }

  const data      = await resp.json();
  const candidate = data?.candidates?.[0];
  if (!candidate) throw new Error(`No candidates. Response: ${JSON.stringify(data)}`);

  const finishReason = candidate.finishReason;
  if (finishReason && finishReason !== "STOP" && finishReason !== "MAX_TOKENS") {
    throw new Error(`Gemini blocked (finishReason: ${finishReason})`);
  }

  const text: string = candidate?.content?.parts?.[0]?.text ?? "";
  if (!text.trim()) throw new Error("Gemini returned an empty response.");
  return text.trim();
}

// ── Safe JSON parse ────────────────────────────────────────────────────────────

function parseJSON<T>(raw: string): T {
  const clean = raw.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
  try {
    return JSON.parse(clean) as T;
  } catch {
    throw new Error(`JSON parse failed.\nRaw response was:\n${raw}`);
  }
}

// ── Transcribe audio ──────────────────────────────────────────────────────────

export async function transcribeAudio(base64Audio: string, mimeType = "audio/m4a"): Promise<string> {
  return geminiPost({
    contents: [{
      parts: [
        { inlineData: { mimeType, data: base64Audio } },
        { text: "Transcribe everything said in this audio exactly as spoken. Return ONLY the plain text transcript — no labels, no commentary, no formatting." },
      ],
    }],
  });
}

// ── Process journal entry ──────────────────────────────────────────────────────

export async function processJournalEntry(
  rawText:            string,
  existingTodos:      { id: string; text: string }[],
  existingEntryBody?: string
): Promise<GeminiJournalResult> {

  const isAppend = !!existingEntryBody?.trim();

  // Include recent entries so notification messages can reference the user's history
  const recentEntries: JournalEntry[] = getAllJournalEntries().slice(0, 5);
  const recentSummary = recentEntries.length > 0
    ? recentEntries
        .map((e) => `[${e.date}] Mood: ${e.mood} — "${e.body.slice(0, 80)}${e.body.length > 80 ? "…" : ""}"`)
        .join("\n")
    : "No previous entries — new user.";

  const existingTodosText = existingTodos.length > 0
    ? `\nEXISTING TASKS (match completedTasks text as closely as possible to these):\n${existingTodos.map((t, i) => `${i + 1}. ${t.text}`).join("\n")}`
    : "";

  const appendContext = isAppend
    ? `\nEXISTING JOURNAL ENTRY (merge with the new content below — do not duplicate events):\n${existingEntryBody}\n\n---\n\nNEW CONTENT TO MERGE:\n`
    : "";

  const prompt = `You are a personal diary companion. Process the user's journal entry and return a single JSON response covering everything listed below. This is the ONLY API call — no follow-up calls will be made — so all outputs must be returned together.

The user will typically provide a voice note transcript or typed text describing their day.
${appendContext}

━━━━━━━━━━━━━━━━━━━━━━━━
YOUR RESPONSIBILITIES
━━━━━━━━━━━━━━━━━━━━━━━━

1. JOURNAL CREATION
Write a polished first-person diary entry.
- Preserve the user's original meaning and all important details
- Improve clarity, grammar, and flow
- Sound natural and personal — NOT robotic
- Do NOT invent events
${isAppend ? "- Merge the existing entry with the new content into one cohesive narrative" : ""}

2. EMOTIONAL ANALYSIS
Choose ONE dominant mood: Happy | Calm | Excited | Grateful | Anxious | Sad | Angry | Tired

moodColor (use exact hex):
  Happy="#4CD964"  Calm="#5AC8FA"  Excited="#FF2D55"  Grateful="#AF52DE"
  Anxious="#FF9500"  Sad="#5856D6"  Angry="#FF3B30"  Tired="#8E8E93"

moodEmoji: single emoji matching the mood.

3. TASK DETECTION
${existingTodosText}

A) completedTasks — tasks the user clearly says they FINISHED.
   Match wording to existing tasks above as closely as possible.

B) openTasks — anything the user plans/needs/wants/forgot to do.
   Rewrite as short actionable items.
   Example: "forgot to email my supervisor" → "Email supervisor"

4. DAILY REFLECTION
1–2 sentence closing thought. Personal, acknowledges effort. No generic phrases.

5. FOLLOW-UP QUESTIONS
Exactly 3 journal prompts personalised to this specific entry.
Must reference real details. Must encourage deeper reflection.
❌ "How was your day?"
✅ "You mentioned feeling nervous about the presentation — what would make you feel more prepared?"

6. REMINDER INTELLIGENCE
Reminders ONLY for real unfinished tasks, upcoming events, or commitments the user mentioned.
reminderMessage: warm, personal, ≤100 characters.

7. GRATITUDE & WINS
Extract accomplishments, gratitude moments, things worth celebrating.

8. LONG-TERM MEMORY CANDIDATES
Only genuinely memorable events (new job, first day, travel, milestones, achievements).

9. TOMORROW'S NOTIFICATION MESSAGES  ← eliminates a second API call
Generate 3 short push notification messages reminding the user to write TOMORROW's journal entry.
These are personalised based on today's entry AND recent history below.
Rules:
- Each must be unique in tone (no repeated ideas)
- Max 90 characters each including emoji
- Warm, gentle, personal — NOT generic, NOT guilt-tripping
- notif_1 = 1 PM tomorrow (afternoon energy, start reflecting)
- notif_2 = 5 PM tomorrow (day winding down, look back)
- notif_3 = 9 PM tomorrow (before bed, last chance)

RECENT JOURNAL HISTORY (for personalising tomorrow's notifications):
${recentSummary}

━━━━━━━━━━━━━━━━━━━━━━━━
RESPONSE FORMAT
━━━━━━━━━━━━━━━━━━━━━━━━
Return ONLY valid JSON. No markdown fences. No preamble. No trailing text.

{
  "journalEntry": "polished first-person diary entry",
  "reflection": "1-2 sentence closing thought",
  "mood": "one allowed mood word",
  "moodEmoji": "single emoji",
  "moodColor": "hex color string",
  "positiveEmotions": ["string"],
  "negativeEmotions": ["string"],
  "emotionalTriggers": ["string"],
  "people": ["string"],
  "locations": ["string"],
  "events": ["string"],
  "wins": ["string"],
  "gratitude": ["string"],
  "completedTasks": ["string"],
  "openTasks": ["string"],
  "followUpQuestions": ["string", "string", "string"],
  "reminders": [{ "reminderReason": "string", "reminderMessage": "string" }],
  "memoryCandidates": ["string"],
  "notificationMessages": {
    "slot_1": "1 PM tomorrow reminder text (≤90 chars)",
    "slot_2": "5 PM tomorrow reminder text (≤90 chars)",
    "slot_3": "9 PM tomorrow reminder text (≤90 chars)"
  }
}

━━━━━━━━━━━━━━━━━━━━━━━━
USER INPUT
━━━━━━━━━━━━━━━━━━━━━━━━
${rawText}`;

  // ── Single Gemini call ──────────────────────────────────────────────────────
  let raw: string;
  try {
    raw = await geminiPost({ contents: [{ parts: [{ text: prompt }] }] });
  } catch (err: any) {
    throw new Error(`Journal processing failed at API call: ${err?.message ?? err}`);
  }

  // ── Parse ───────────────────────────────────────────────────────────────────
  interface AIResponse {
    journalEntry?:     string;
    organizedEntry?:   string; // legacy
    reflection?:       string;
    closingNote?:      string; // legacy
    mood?:             string;
    moodEmoji?:        string;
    moodColor?:        string;
    openTasks?:        string[];
    todosToAdd?:       string[]; // legacy
    completedTasks?:   string[];
    todosToComplete?:  string[]; // legacy
    followUpQuestions?: string[];
    reminders?:         GeminiReminder[];
    wins?:              string[];
    gratitude?:         string[];
    memoryCandidates?:  string[];
    people?:            string[];
    locations?:         string[];
    events?:            string[];
    notificationMessages?: {
      slot_1?: string;
      slot_2?: string;
      slot_3?: string;
    };
  }

  let parsed: AIResponse;
  try {
    parsed = parseJSON<AIResponse>(raw);
  } catch (err: any) {
    throw new Error(`Journal processing failed at JSON parse: ${err?.message ?? err}`);
  }

  // Fallback notification texts in case the AI omits the field
  const defaultNotifMessages: NotificationMessages = {
    slot_1: "☀️ Hey! Don't forget to write your journal entry this afternoon.",
    slot_2: "🌤️ Evening check-in — how did today go? Your diary is waiting.",
    slot_3: "🌙 Before you sleep, take a few minutes to capture today's story.",
  };

  const notificationMessages: NotificationMessages = {
    slot_1: parsed.notificationMessages?.slot_1 || defaultNotifMessages.slot_1,
    slot_2: parsed.notificationMessages?.slot_2 || defaultNotifMessages.slot_2,
    slot_3: parsed.notificationMessages?.slot_3 || defaultNotifMessages.slot_3,
  };

  const result: GeminiJournalResult = {
    organizedEntry:  parsed.journalEntry    ?? parsed.organizedEntry   ?? rawText,
    closingNote:     parsed.reflection      ?? parsed.closingNote      ?? "",
    mood:            parsed.mood            ?? "Calm",
    moodEmoji:       parsed.moodEmoji       ?? "😌",
    moodColor:       parsed.moodColor       ?? "#5AC8FA",
    todosToAdd:      Array.isArray(parsed.openTasks)        ? parsed.openTasks        :
                     Array.isArray(parsed.todosToAdd)       ? parsed.todosToAdd       : [],
    todosToComplete: Array.isArray(parsed.completedTasks)   ? parsed.completedTasks   :
                     Array.isArray(parsed.todosToComplete)  ? parsed.todosToComplete  : [],
    followUpQuestions:   Array.isArray(parsed.followUpQuestions)  ? parsed.followUpQuestions  : [],
    reminders:           Array.isArray(parsed.reminders)           ? parsed.reminders           : [],
    notificationMessages,
    wins:            Array.isArray(parsed.wins)             ? parsed.wins             : [],
    gratitude:       Array.isArray(parsed.gratitude)        ? parsed.gratitude        : [],
    memoryCandidates:Array.isArray(parsed.memoryCandidates) ? parsed.memoryCandidates : [],
    people:          Array.isArray(parsed.people)           ? parsed.people           : [],
    locations:       Array.isArray(parsed.locations)        ? parsed.locations        : [],
    events:          Array.isArray(parsed.events)           ? parsed.events           : [],
  };

  // ── Schedule tomorrow's notifications — no extra API call needed ────────────
  // notificationMessages are already written above by the same Gemini call.
  // We pass them directly into scheduleNextDayReminders so it skips its own
  // generateReminderMessages() fetch entirely.
  scheduleNextDayReminders({
    recentEntries,
    followUpQuestions:    result.followUpQuestions,
    reminders:            result.reminders,
    notificationMessages: result.notificationMessages, // ← pre-written, no second call
  }).catch((err) =>
    console.warn("[geminiService] scheduleNextDayReminders failed silently:", err)
  );

  return result;
}
