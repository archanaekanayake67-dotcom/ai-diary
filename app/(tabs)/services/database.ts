// services/database.ts
//
// Install first:
//   npx expo install expo-sqlite
//
// This file owns ALL database logic. Every other file imports from here.
// Tables:
//   todos        — to-do items
//   journal      — one row per day (keyed by YYYY-MM-DD)
//   mood_history — one row per day (keyed by YYYY-MM-DD)

import * as SQLite from "expo-sqlite";

// ── Open (or create) the database ─────────────────────────────────────────────
const db = SQLite.openDatabaseSync("diary.db");

// ── Types (mirrors your existing interfaces exactly) ──────────────────────────
export interface TodoItem {
  id: string;
  text: string;
  subText?: string;
  completed: boolean;
}

export interface JournalEntry {
  date: string;       // YYYY-MM-DD (primary key)
  mood: string;
  moodEmoji: string;
  moodColor: string;
  body: string;
  closingNote: string;
  savedAt: string;    // "HH:MM AM/PM"
  source?: "ai" | "manual"; // how the entry was saved
  rawInput?: string;  // original unprocessed user text / voice transcript
}

export interface MoodEntry {
  dateKey: string;    // YYYY-MM-DD (primary key)
  day: number;
  month: string;
  dayName: string;
  emoji: string;
  color: string;
  dotColor: string;
}


export interface UserProfile {
  fullName: string;
  email: string;
  homeAddress: string;
  birthday: string; // DD/MM/YYYY
  gender: string;
}

// ── Initialise schema (run once on app start) ──────────────────────────────────
export function initDatabase(): void {
  db.execSync(`
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS todos (
      id        TEXT PRIMARY KEY NOT NULL,
      text      TEXT NOT NULL,
      sub_text  TEXT,
      completed INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS journal (
      date         TEXT PRIMARY KEY NOT NULL,
      mood         TEXT NOT NULL DEFAULT '',
      mood_emoji   TEXT NOT NULL DEFAULT '',
      mood_color   TEXT NOT NULL DEFAULT '',
      body         TEXT NOT NULL DEFAULT '',
      closing_note TEXT NOT NULL DEFAULT '',
      saved_at     TEXT NOT NULL DEFAULT '',
      source       TEXT NOT NULL DEFAULT 'ai',
      raw_input    TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS mood_history (
      date_key TEXT PRIMARY KEY NOT NULL,
      day      INTEGER NOT NULL,
      month    TEXT NOT NULL,
      day_name TEXT NOT NULL,
      emoji    TEXT NOT NULL,
      color    TEXT NOT NULL,
      dot_color TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS user_profile (
      key   TEXT PRIMARY KEY NOT NULL,
      value TEXT NOT NULL DEFAULT ''
    );
  `);

  // ── Migrate existing DBs: add source column if it doesn't exist yet ──────────
  try {
    db.execSync(`ALTER TABLE journal ADD COLUMN source TEXT NOT NULL DEFAULT 'ai'`);
  } catch {
    // Column already exists — ignore
  }

  // ── Migrate: add raw_input column if it doesn't exist yet ────────────────────
  try {
    db.execSync(`ALTER TABLE journal ADD COLUMN raw_input TEXT NOT NULL DEFAULT ''`);
  } catch {
    // Column already exists — ignore
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// TODOS
// ═══════════════════════════════════════════════════════════════════════════════

export function getTodos(): TodoItem[] {
  const rows = db.getAllSync<{
    id: string;
    text: string;
    sub_text: string | null;
    completed: number;
  }>("SELECT * FROM todos ORDER BY rowid ASC");

  return rows.map((r) => ({
    id:        r.id,
    text:      r.text,
    subText:   r.sub_text ?? undefined,
    completed: r.completed === 1,
  }));
}

export function insertTodo(item: TodoItem): void {
  db.runSync(
    "INSERT OR REPLACE INTO todos (id, text, sub_text, completed) VALUES (?, ?, ?, ?)",
    item.id,
    item.text,
    item.subText ?? null,
    item.completed ? 1 : 0
  );
}

export function updateTodoCompleted(id: string, completed: boolean): void {
  db.runSync(
    "UPDATE todos SET completed = ? WHERE id = ?",
    completed ? 1 : 0,
    id
  );
}

export function deleteTodo(id: string): void {
  db.runSync("DELETE FROM todos WHERE id = ?", id);
}

export function deleteAllTodos(): void {
  db.runSync("DELETE FROM todos");
}

// ═══════════════════════════════════════════════════════════════════════════════
// JOURNAL
// ═══════════════════════════════════════════════════════════════════════════════

export function getAllJournalEntries(): JournalEntry[] {
  const rows = db.getAllSync<{
    date: string;
    mood: string;
    mood_emoji: string;
    mood_color: string;
    body: string;
    closing_note: string;
    saved_at: string;
    source: string;
    raw_input: string;
  }>("SELECT * FROM journal ORDER BY date DESC");

  return rows.map(rowToJournalEntry);
}

export function getJournalEntry(dateKey: string): JournalEntry | null {
  const row = db.getFirstSync<{
    date: string;
    mood: string;
    mood_emoji: string;
    mood_color: string;
    body: string;
    closing_note: string;
    saved_at: string;
    source: string;
    raw_input: string;
  }>("SELECT * FROM journal WHERE date = ?", dateKey);

  return row ? rowToJournalEntry(row) : null;
}

export function upsertJournalEntry(entry: JournalEntry): void {
  db.runSync(
    `INSERT INTO journal (date, mood, mood_emoji, mood_color, body, closing_note, saved_at, source, raw_input)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(date) DO UPDATE SET
       mood         = excluded.mood,
       mood_emoji   = excluded.mood_emoji,
       mood_color   = excluded.mood_color,
       body         = excluded.body,
       closing_note = excluded.closing_note,
       saved_at     = excluded.saved_at,
       source       = excluded.source,
       raw_input    = excluded.raw_input`,
    entry.date,
    entry.mood,
    entry.moodEmoji,
    entry.moodColor,
    entry.body,
    entry.closingNote,
    entry.savedAt,
    entry.source ?? "ai",
    entry.rawInput ?? ""
  );
}

export function deleteJournalEntry(dateKey: string): void {
  db.runSync("DELETE FROM journal WHERE date = ?", dateKey);
}

// Helper
function rowToJournalEntry(r: {
  date: string; mood: string; mood_emoji: string;
  mood_color: string; body: string; closing_note: string; saved_at: string; source?: string; raw_input?: string;
}): JournalEntry {
  return {
    date:        r.date,
    mood:        r.mood,
    moodEmoji:   r.mood_emoji,
    moodColor:   r.mood_color,
    body:        r.body,
    closingNote: r.closing_note,
    savedAt:     r.saved_at,
    source:      (r.source === "manual" ? "manual" : "ai") as "ai" | "manual",
    rawInput:    r.raw_input ?? "",
  };
}

// ═══════════════════════════════════════════════════════════════════════════════
// MOOD HISTORY
// ═══════════════════════════════════════════════════════════════════════════════

export function getMoodHistory(limit = 7): MoodEntry[] {
  const rows = db.getAllSync<{
    date_key: string;
    day: number;
    month: string;
    day_name: string;
    emoji: string;
    color: string;
    dot_color: string;
  }>("SELECT * FROM mood_history ORDER BY date_key DESC LIMIT ?", limit);

  return rows.map((r) => ({
    dateKey:  r.date_key,
    day:      r.day,
    month:    r.month,
    dayName:  r.day_name,
    emoji:    r.emoji,
    color:    r.color,
    dotColor: r.dot_color,
  }));
}

export function upsertMoodEntry(entry: MoodEntry): void {
  db.runSync(
    `INSERT INTO mood_history (date_key, day, month, day_name, emoji, color, dot_color)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(date_key) DO UPDATE SET
       day      = excluded.day,
       month    = excluded.month,
       day_name = excluded.day_name,
       emoji    = excluded.emoji,
       color    = excluded.color,
       dot_color = excluded.dot_color`,
    entry.dateKey,
    entry.day,
    entry.month,
    entry.dayName,
    entry.emoji,
    entry.color,
    entry.dotColor
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// USER PROFILE
// ═══════════════════════════════════════════════════════════════════════════════

const PROFILE_KEY = "main";

export function getUserProfile(): UserProfile {
  const rows = db.getAllSync<{ key: string; value: string }>(
    "SELECT key, value FROM user_profile WHERE key = ?", PROFILE_KEY
  );
  if (rows.length === 0) {
    return { fullName: "", email: "", homeAddress: "", birthday: "", gender: "" };
  }
  try {
    return JSON.parse(rows[0].value) as UserProfile;
  } catch {
    return { fullName: "", email: "", homeAddress: "", birthday: "", gender: "" };
  }
}

export function saveUserProfile(profile: UserProfile): void {
  db.runSync(
    `INSERT INTO user_profile (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    PROFILE_KEY,
    JSON.stringify(profile)
  );
}
