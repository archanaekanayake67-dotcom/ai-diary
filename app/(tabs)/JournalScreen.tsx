// JournalScreen.tsx
// UI redesigned with glassmorphism / frosted-glass theme.
// All original logic (AI save, mood picker, date navigation, read/write modes) is preserved exactly.

import { LinearGradient } from "expo-linear-gradient";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAppContext } from "./context/AppContext";
import { useTheme } from "./context/ThemeContext";
import { processJournalEntry } from "./services/geminiService";
import {
  scheduleAIReminders,
  scheduleFollowUpNotification,
} from "./services/notificationService";
import VoiceRecordScreen from "./VoiceRecordScreen";

import type { JournalEntry, JournalStore } from "./context/AppContext";
export type { JournalEntry, JournalStore };

// ── Helpers (unchanged) ───────────────────────────────────────────────────────
const DAY_NAMES   = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
const MONTH_SHORT = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const MONTH_LONG  = ["January","February","March","April","May","June","July","August","September","October","November","December"];

const toKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
const fmtShort = (d: Date) => `${d.getDate()} ${MONTH_SHORT[d.getMonth()]}, ${d.getFullYear()}`;
const fmtLong  = (d: Date) => `${MONTH_LONG[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
const fmtTime  = (d: Date) => { const h24=d.getHours(); const h12=h24%12===0?12:h24%12; const m=String(d.getMinutes()).padStart(2,"0"); return `${h12}:${m} ${h24<12?"AM":"PM"}`; };
const getGreetingEmoji = () => { const h=new Date().getHours(); return h<12?"☀️":h<17?"🌤️":"🌙"; };

// ── Moods (unchanged) ─────────────────────────────────────────────────────────
interface MoodOption { label: string; emoji: string; color: string; }
const MOODS: MoodOption[] = [
  { label: "Happy",    emoji: "😊", color: "#4CD964" },
  { label: "Calm",     emoji: "😌", color: "#5AC8FA" },
  { label: "Anxious",  emoji: "😰", color: "#FF9500" },
  { label: "Sad",      emoji: "😢", color: "#5856D6" },
  { label: "Angry",    emoji: "😤", color: "#FF3B30" },
  { label: "Excited",  emoji: "🤩", color: "#FF2D55" },
  { label: "Grateful", emoji: "🙏", color: "#AF52DE" },
  { label: "Tired",    emoji: "😴", color: "#8E8E93" },
];

// ── Props ─────────────────────────────────────────────────────────────────────
interface JournalScreenProps {
  store: JournalStore;
  onStoreChange: (s: JournalStore) => void;
  onBack?: () => void;
  /** Optional: open screen pre-navigated to this date key (YYYY-MM-DD) */
  initialDateKey?: string;
  /** Optional: navigate to the Calendar screen */
  onCalendarPress?: () => void;
}

// ── Mood Picker Modal (restyled) ──────────────────────────────────────────────
interface MoodPickerProps { visible: boolean; selected: string; onSelect: (m: MoodOption) => void; onClose: () => void; }

const MoodPicker: React.FC<MoodPickerProps> = ({ visible, selected, onSelect, onClose }) => {
  const { theme } = useTheme();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <TouchableOpacity style={mp.overlay} activeOpacity={1} onPress={onClose}>
        <View style={[mp.card, { backgroundColor: theme.cardBg }]}>
          <View style={[mp.handle, { backgroundColor: theme.divider }]} />
          <Text style={[mp.title, { color: theme.textPrimary }]}>How are you feeling?</Text>
          <View style={mp.grid}>
            {MOODS.map((m) => (
              <TouchableOpacity
                key={m.label}
                style={[mp.moodBtn, { backgroundColor: theme.glassDeep, borderColor: selected === m.label ? m.color : "transparent" }, selected === m.label && { borderWidth: 2 }]}
                onPress={() => { onSelect(m); onClose(); }}
              >
                <Text style={mp.moodEmoji}>{m.emoji}</Text>
                <Text style={[mp.moodLabel, { color: selected === m.label ? m.color : theme.textMuted }, selected === m.label && { fontWeight: "700" }]}>{m.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </TouchableOpacity>
    </Modal>
  );
};

const mp = StyleSheet.create({
  overlay:   { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "flex-end" },
  card:      { borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, paddingBottom: 36 },
  handle:    { width: 40, height: 4, borderRadius: 2, alignSelf: "center", marginBottom: 16 },
  title:     { fontSize: 18, fontWeight: "800", marginBottom: 16 },
  grid:      { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  moodBtn:   { width: "22%", alignItems: "center", paddingVertical: 10, borderRadius: 16, borderWidth: 2 },
  moodEmoji: { fontSize: 26 },
  moodLabel: { fontSize: 11, marginTop: 4 },
});

// ── Write View (same logic, restyled) ────────────────────────────────────────
interface WriteViewProps {
  dateLabel: string; draft: Partial<JournalEntry>;
  onChange: (k: keyof JournalEntry, v: string) => void;
  onSave: () => void; onSaveRaw: () => void; onMoodPress: () => void; onDiscard: () => void; isExisting: boolean;
  onVoicePress: () => void;
}

const WriteView: React.FC<WriteViewProps> = ({ dateLabel, draft, onChange, onSave, onSaveRaw, onMoodPress, onDiscard, isExisting, onVoicePress }) => {
  const { theme } = useTheme();
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"} keyboardVerticalOffset={0}>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={wv.scrollContent} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={[wv.card, { backgroundColor: theme.cardBg, borderColor: theme.glassBorder }]}>
          {/* Date + mood */}
          <View style={wv.topRow}>
            <Text style={[wv.dateLabel, { color: theme.textPrimary }]}>{getGreetingEmoji()} {isExisting ? "Edit entry" : dateLabel}</Text>
            <TouchableOpacity style={[wv.moodChip, { borderColor: draft.moodColor ?? theme.accent }]} onPress={onMoodPress}>
              <Text style={wv.moodChipEmoji}>{draft.moodEmoji ?? "😊"}</Text>
              <Text style={[wv.moodChipText, { color: draft.moodColor ?? theme.accent }]}>{draft.mood ?? "Mood"}</Text>
              <Text style={[wv.moodChipArrow, { color: theme.textMuted }]}>›</Text>
            </TouchableOpacity>
          </View>

          <View style={[wv.divider, { backgroundColor: theme.divider }]} />

          {/* Voice input banner */}
          <TouchableOpacity
            style={[wv.voiceBanner, { backgroundColor: theme.accent + "18", borderColor: theme.accent + "40" }]}
            onPress={onVoicePress}
            activeOpacity={0.75}
          >
            <Text style={wv.voiceBannerIcon}>🎙️</Text>
            <View style={{ flex: 1 }}>
              <Text style={[wv.voiceBannerTitle, { color: theme.accent }]}>Record Voice Entry</Text>
              <Text style={[wv.voiceBannerSub, { color: theme.textMuted }]}>Speak your day — AI transcribes & writes it for you</Text>
            </View>
            <Text style={[wv.voiceBannerArrow, { color: theme.accent }]}>›</Text>
          </TouchableOpacity>

          <Text style={[wv.fieldLabel, { color: theme.textPrimary }]}>📝 Journal Entry</Text>
          <TextInput
            style={[wv.bodyInput, { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textPrimary }]}
            placeholder={"Write freely about your day...\n\nWhat happened? How do you feel?"}
            placeholderTextColor={theme.textMuted}
            multiline value={draft.body ?? ""} onChangeText={(v) => onChange("body", v)}
            textAlignVertical="top" autoFocus={!draft.body}
          />

          <View style={[wv.aiHint, { backgroundColor: theme.accent + "15" }]}>
            <Text style={[wv.aiHintText, { color: theme.accent }]}>
              {isExisting
                ? "✨ AI will rewrite your full edited entry and re-analyse mood & tasks"
                : "✨ AI will organise your entry, predict your mood & update tasks"}
            </Text>
          </View>

          <View style={wv.actions}>
            <TouchableOpacity style={[wv.discardBtn, { backgroundColor: theme.glassDeep }]} onPress={onDiscard}>
              <Text style={[wv.discardText, { color: theme.accent }]}>{isExisting ? "Cancel" : "Discard"}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[wv.saveRawBtn, { backgroundColor: theme.glassDeep, borderColor: theme.accent + "60", borderWidth: 1.5 }, !(draft.body ?? "").trim() && { opacity: 0.45 }]}
              onPress={onSaveRaw} disabled={!(draft.body ?? "").trim()}
            >
              <Text style={[wv.saveRawText, { color: theme.accent }]}>💾  Save</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[wv.saveBtn, { backgroundColor: theme.accent }, !(draft.body ?? "").trim() && { opacity: 0.45 }]}
              onPress={onSave} disabled={!(draft.body ?? "").trim()}
            >
              <Text style={wv.saveText}>✨  AI Save</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const wv = StyleSheet.create({
  scrollContent: { padding: 18, paddingBottom: 40 },
  card: { borderRadius: 22, padding: 18, gap: 12, borderWidth: 1, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.08, shadowRadius: 12, elevation: 3 },
  topRow:        { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  dateLabel:     { fontSize: 15, fontWeight: "700", flex: 1 },
  moodChip:      { flexDirection: "row", alignItems: "center", gap: 5, borderWidth: 2, borderRadius: 20, paddingHorizontal: 12, paddingVertical: 6 },
  moodChipEmoji: { fontSize: 18 },
  moodChipText:  { fontSize: 13, fontWeight: "700" },
  moodChipArrow: { fontSize: 16 },
  divider:       { height: 1 },
  fieldLabel:    { fontSize: 14, fontWeight: "700" },
  bodyInput:     { borderRadius: 16, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, lineHeight: 24, minHeight: 160, borderWidth: 1.5 },
  aiHint:        { borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8 },
  aiHintText:    { fontSize: 12, fontWeight: "500", textAlign: "center" },
  actions:       { flexDirection: "row", gap: 10, marginTop: 4 },
  discardBtn:    { flex: 1, paddingVertical: 14, borderRadius: 14, alignItems: "center" },
  discardText:   { fontSize: 14, fontWeight: "700" },
  saveRawBtn:    { flex: 1.1, paddingVertical: 14, borderRadius: 14, alignItems: "center" },
  saveRawText:   { fontSize: 14, fontWeight: "700" },
  saveBtn:       { flex: 1.3, paddingVertical: 14, borderRadius: 14, alignItems: "center" },
  saveText:      { fontSize: 14, fontWeight: "700", color: "#fff" },
  voiceBanner:   { flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 16, borderWidth: 1.5, paddingHorizontal: 14, paddingVertical: 12 },
  voiceBannerIcon:  { fontSize: 26 },
  voiceBannerTitle: { fontSize: 14, fontWeight: "700" },
  voiceBannerSub:   { fontSize: 12, marginTop: 2, lineHeight: 16 },
  voiceBannerArrow: { fontSize: 20, fontWeight: "700" },
});

// ── Read View (same logic, restyled) ─────────────────────────────────────────
interface ReadViewProps { entry: JournalEntry; dateLabel: string; dayName: string; isToday: boolean; onEdit: () => void; onDelete: () => void; }

const ReadView: React.FC<ReadViewProps> = ({ entry, dateLabel, dayName, isToday, onEdit, onDelete }) => {
  const { theme } = useTheme();
  return (
    <ScrollView contentContainerStyle={rv.scrollContent} showsVerticalScrollIndicator={false}>
      <View style={[rv.card, { backgroundColor: theme.cardBg, borderColor: theme.glassBorder }]}>
        <View style={rv.header}>
          <View style={[rv.moodCircle, { backgroundColor: entry.moodColor + "28" }]}>
            <Text style={rv.moodEmoji}>{entry.moodEmoji}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[rv.dateTitle, { color: theme.textPrimary }]}>{isToday ? "Today" : dayName} – {dateLabel}</Text>
            <Text style={[rv.moodLine, { color: theme.textMuted }]}>Mood: <Text style={[rv.moodHighlight, { color: entry.moodColor }]}>{entry.mood} {entry.moodEmoji}</Text></Text>
            <Text style={[rv.savedAt, { color: theme.textMuted }]}>Saved at {entry.savedAt}</Text>
          </View>
          <View style={rv.headerBtns}>
            <TouchableOpacity style={[rv.iconBtn, { backgroundColor: theme.glassDeep, borderColor: theme.glassBorder }]} onPress={onEdit}>
              <Text style={rv.iconBtnText}>✏️</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[rv.iconBtn, { backgroundColor: "#FF3B3015", borderColor: theme.divider }]} onPress={onDelete}>
              <Text style={rv.iconBtnText}>🗑️</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={[rv.divider, { backgroundColor: theme.divider }]} />

        <View style={[rv.aiBadge, { backgroundColor: entry.source === "manual" ? theme.glassDeep : theme.accent + "18" }]}>
          <Text style={[rv.aiBadgeText, { color: entry.source === "manual" ? theme.textMuted : theme.accent }]}>
            {entry.source === "manual" ? "✍️ Saved manually" : "✨ Organised by AI"}
          </Text>
        </View>

        <Text style={[rv.sectionTitle, { color: theme.textPrimary }]}>📝 Journal Entry</Text>
        <Text style={[rv.bodyText, { color: theme.textSecondary }]}>{entry.body}</Text>

        {!!entry.rawInput && (
          <>
            <View style={[rv.divider, { backgroundColor: theme.divider }]} />
            <Text style={[rv.sectionTitle, { color: theme.textPrimary }]}>✍️ Your Words</Text>
            <View style={[rv.rawInputBox, { backgroundColor: theme.glassDeep, borderColor: theme.glassBorder }]}>
              <Text style={[rv.rawInputText, { color: theme.textMuted }]}>{entry.rawInput}</Text>
            </View>
          </>
        )}
      </View>
    </ScrollView>
  );
};

const rv = StyleSheet.create({
  scrollContent: { padding: 18, paddingBottom: 24 },
  card:          { borderRadius: 22, padding: 18, gap: 12, borderWidth: 1, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.08, shadowRadius: 12, elevation: 0 },
  header:        { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  moodCircle:    { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center" },
  moodEmoji:     { fontSize: 26 },
  dateTitle:     { fontSize: 15, fontWeight: "800" },
  moodLine:      { fontSize: 13, marginTop: 2 },
  moodHighlight: { fontWeight: "700" },
  savedAt:       { fontSize: 11, marginTop: 2 },
  headerBtns:    { gap: 6 },
  iconBtn:       { width: 36, height: 36, borderRadius: 12, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  iconBtnText:   { fontSize: 16 },
  divider:       { height: 1 },
  aiBadge:       { alignSelf: "flex-start", borderRadius: 10, paddingHorizontal: 10, paddingVertical: 4 },
  aiBadgeText:   { fontSize: 11, fontWeight: "700" },
  sectionTitle:  { fontSize: 15, fontWeight: "800" },
  bodyText:      { fontSize: 15, lineHeight: 26 },
  rawInputBox:   { borderRadius: 14, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 12 },
  rawInputText:  { fontSize: 14, lineHeight: 22, fontStyle: "italic" },
});

// ── Loading Overlay (restyled) ────────────────────────────────────────────────
const LoadingOverlay: React.FC = () => {
  const { theme } = useTheme();
  return (
    <View style={[lo.container]}>
      <View style={[lo.card, { backgroundColor: theme.cardBg, borderColor: theme.glassBorder }]}>
        <ActivityIndicator size="large" color={theme.accent} />
        <Text style={[lo.title, { color: theme.textPrimary }]}>✨ AI is working...</Text>
        <Text style={[lo.sub, { color: theme.textMuted }]}>Organising your entry,{"\n"}predicting mood & updating tasks</Text>
      </View>
    </View>
  );
};

const lo = StyleSheet.create({
  container: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 40 },
  card:      { borderRadius: 24, padding: 32, alignItems: "center", gap: 14, width: "100%", borderWidth: 1, shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.12, shadowRadius: 16, elevation: 6 },
  title:     { fontSize: 18, fontWeight: "800" },
  sub:       { fontSize: 14, textAlign: "center", lineHeight: 22 },
});

// ── Main JournalScreen (all logic unchanged) ──────────────────────────────────
const JournalScreen: React.FC<JournalScreenProps> = ({ store, onStoreChange, onBack, initialDateKey, onCalendarPress }) => {
  const { todos, setTodos, saveJournalEntry, deleteJournalEntry: dbDeleteJournalEntry, addMoodEntry } = useAppContext();
  const { theme } = useTheme();

  // If an initialDateKey is provided (from Calendar), start on that date
  const initDate = initialDateKey
    ? (() => { const [y, m, d] = initialDateKey.split("-").map(Number); return new Date(y, m - 1, d); })()
    : new Date();

  const [currentDate, setCurrentDate]       = useState<Date>(initDate);
  const [mode, setMode]                     = useState<"read" | "write">("read");
  const [draft, setDraft]                   = useState<Partial<JournalEntry>>({});
  const [moodPickerOpen, setMoodPickerOpen] = useState(false);
  const [isProcessing, setIsProcessing]     = useState(false);
  const [voiceOpen, setVoiceOpen]           = useState(false);

  const key       = toKey(currentDate);
  const entry     = store[key] ?? null;
  const isToday   = key === toKey(new Date());
  const isFuture  = currentDate > new Date();
  const dateLabel = fmtShort(currentDate);
  const dayName   = DAY_NAMES[currentDate.getDay()];

  const openWrite = (existing?: JournalEntry) => {
    setDraft(existing
      ? { mood: existing.mood, moodEmoji: existing.moodEmoji, moodColor: existing.moodColor, body: existing.body, closingNote: existing.closingNote }
      : { mood: "Happy", moodEmoji: "😊", moodColor: "#4CD964", body: "", closingNote: "" }
    );
    setMode("write");
  };

  const discardWrite = () => {
    if ((draft.body ?? "").trim()) {
      Alert.alert("Discard changes?", "Your unsaved text will be lost.", [
        { text: "Keep editing", style: "cancel" },
        { text: "Discard", style: "destructive", onPress: () => setMode("read") },
      ]);
    } else { setMode("read"); }
  };

  const saveEntry = async () => {
    if (!(draft.body ?? "").trim()) return;
    setIsProcessing(true);
    try {
      const existingEntry = store[key];
      const draftBody = (draft.body ?? "").trim();

      // When editing an existing entry the user has modified the full body in-place
      // (draft.body was pre-filled). We send it straight to AI — no merge needed.
      // When writing a fresh entry there's no existingEntry, same path applies.
      const result = await processJournalEntry(
        draftBody,
        todos.map((t) => ({ id: t.id, text: t.text }))
        // no existingEntryBody — the user has already integrated everything into draft.body
      );

      // Preserve original rawInput when editing; for a brand-new entry use draft body as rawInput
      const rawInput = existingEntry?.rawInput ?? draftBody;

      const saved: JournalEntry = {
        date: key, mood: result.mood, moodEmoji: result.moodEmoji, moodColor: result.moodColor,
        body: result.organizedEntry, closingNote: "", savedAt: fmtTime(new Date()),
        rawInput,
      };
      saveJournalEntry(saved);
      onStoreChange({ ...store, [key]: saved });
      addMoodEntry({ day: currentDate.getDate(), month: MONTH_SHORT[currentDate.getMonth()], dayName: DAY_NAMES[currentDate.getDay()], emoji: result.moodEmoji, color: result.moodColor, dotColor: result.moodColor, dateKey: key });
      if (result.todosToAdd.length > 0) {
        const newItems = result.todosToAdd.map((text: string, i: number) => ({ id: `${Date.now() + i}-${Math.random().toString(36).slice(2)}`, text, completed: false }));
        setTodos((prev: any) => [...prev, ...newItems]);
      }
      if (result.todosToComplete && result.todosToComplete.length > 0) {
        setTodos((prev: any) =>
          prev.map((t: any) =>
            result.todosToComplete.some((r: string) => t.text.toLowerCase().includes(r.toLowerCase()))
              ? { ...t, completed: true }
              : t
          )
        );
      }
      // Schedule AI-generated reminders and follow-up questions
      if (result.reminders?.length) {
        scheduleAIReminders(result.reminders).catch((err) =>
          console.warn("JournalScreen: failed to schedule AI reminders", err)
        );
      }
      if (result.followUpQuestions?.length) {
        scheduleFollowUpNotification(result.followUpQuestions).catch((err) =>
          console.warn("JournalScreen: failed to schedule follow-up notification", err)
        );
      }
      setMode("read");
    } catch (error) {
      Alert.alert("AI Unavailable", "Could not reach the AI. Your entry will be saved as written.", [
        { text: "Save Anyway", onPress: () => {
          const existingEntry = store[key];
          const draftBody = (draft.body ?? "").trim();
          const rawInput = existingEntry?.rawInput ?? draftBody;
          const fallback: JournalEntry = {
            date: key, mood: draft.mood ?? "Happy", moodEmoji: draft.moodEmoji ?? "😊",
            moodColor: draft.moodColor ?? "#4CD964", body: draftBody,
            closingNote: "", savedAt: fmtTime(new Date()),
            source: "manual", rawInput,
          };
          saveJournalEntry(fallback);
          onStoreChange({ ...store, [key]: fallback });
          setMode("read");
        }},
        { text: "Keep Editing", style: "cancel" },
      ]);
    } finally { setIsProcessing(false); }
  };

  const saveRaw = () => {
    if (!(draft.body ?? "").trim()) return;
    const existingEntry = store[key];
    const draftBody = (draft.body ?? "").trim();
    // rawInput: keep original if editing; use draft body for a fresh entry
    const rawInput = existingEntry?.rawInput ?? draftBody;
    const saved: JournalEntry = {
      date:        key,
      mood:        draft.mood        ?? "Happy",
      moodEmoji:   draft.moodEmoji   ?? "😊",
      moodColor:   draft.moodColor   ?? "#4CD964",
      body:        draftBody,
      closingNote: "",
      savedAt:     fmtTime(new Date()),
      source:      "manual",
      rawInput,
    };
    saveJournalEntry(saved);
    onStoreChange({ ...store, [key]: saved });
    addMoodEntry({
      day:     currentDate.getDate(),
      month:   MONTH_SHORT[currentDate.getMonth()],
      dayName: DAY_NAMES[currentDate.getDay()],
      emoji:   saved.moodEmoji,
      color:   saved.moodColor,
      dotColor: saved.moodColor,
      dateKey: key,
    });
    setMode("read");
  };

  const handleVoiceResult = async (result: import("./services/geminiService").GeminiJournalResult, rawTranscript: string) => {
    // Populate draft with AI-processed result and immediately save
    setIsProcessing(true);
    try {
      const existingEntry = store[key];
      const combinedRaw = existingEntry?.rawInput
        ? `${existingEntry.rawInput}\n\n---\n\n${rawTranscript}`
        : rawTranscript;

      // If there's already an entry today, re-process both old body + new transcript together
      const combinedBody = existingEntry
        ? await (async () => {
            const merged = await processJournalEntry(
              rawTranscript,
              todos.map((t) => ({ id: t.id, text: t.text })),
              existingEntry.body
            );
            return merged.organizedEntry;
          })()
        : result.organizedEntry;

      const saved: JournalEntry = {
        date: key,
        mood: result.mood,
        moodEmoji: result.moodEmoji,
        moodColor: result.moodColor,
        body: combinedBody,
        closingNote: "",
        savedAt: fmtTime(new Date()),
        rawInput: combinedRaw,
      };
      saveJournalEntry(saved);
      onStoreChange({ ...store, [key]: saved });
      addMoodEntry({ day: currentDate.getDate(), month: MONTH_SHORT[currentDate.getMonth()], dayName: DAY_NAMES[currentDate.getDay()], emoji: result.moodEmoji, color: result.moodColor, dotColor: result.moodColor, dateKey: key });
      if (result.todosToAdd.length > 0) {
        const newItems = result.todosToAdd.map((text: string, i: number) => ({ id: `${Date.now() + i}-${Math.random().toString(36).slice(2)}`, text, completed: false }));
        setTodos((prev: any) => [...prev, ...newItems]);
      }
      if (result.todosToComplete && result.todosToComplete.length > 0) {
        setTodos((prev: any) =>
          prev.map((t: any) =>
            result.todosToComplete.some((r: string) => t.text.toLowerCase().includes(r.toLowerCase()))
              ? { ...t, completed: true }
              : t
          )
        );
      }
      // Schedule AI reminders and follow-up questions from voice result
      if (result.reminders?.length) {
        scheduleAIReminders(result.reminders).catch(() => {});
      }
      if (result.followUpQuestions?.length) {
        scheduleFollowUpNotification(result.followUpQuestions).catch(() => {});
      }
      setMode("read");
    } catch (error) {
      Alert.alert("Error", "Could not save voice entry. Please try again.");
    } finally {
      setIsProcessing(false);
    }
  };

  const deleteEntry = () => {
    Alert.alert("Delete Entry", "Remove this journal entry permanently?", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => { dbDeleteJournalEntry(key); const next = { ...store }; delete next[key]; onStoreChange(next); } },
    ]);
  };

  const navigate = (dir: -1 | 1) => {
    const d = new Date(currentDate); d.setDate(d.getDate() + dir);
    if (dir === 1 && d > new Date()) return;
    setCurrentDate(d); setMode("read");
  };

  const [g0, g1, g2] = theme.wallpaper.gradient;
  const customUri = theme.wallpaper.customUri;

  // Reusable background — gradient or photo
  const Background = () => customUri ? (
    <>
      <Image source={{ uri: customUri }} style={StyleSheet.absoluteFill} resizeMode="cover" />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: theme.isDark ? "rgba(0,0,0,0.40)" : "rgba(255,255,255,0.18)" }]} />
    </>
  ) : (
    <LinearGradient colors={[g0, g1, g2]} style={StyleSheet.absoluteFill} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} />
  );

  if (isProcessing) {
    return (
      <View style={{ flex: 1 }}>
        <Background />
        <SafeAreaView style={{ flex: 1 }}>
          <LoadingOverlay />
        </SafeAreaView>
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <Background />

      <SafeAreaView style={s.safe}>
        <StatusBar barStyle={theme.isDark ? "light-content" : "dark-content"} backgroundColor="transparent" translucent />

        {/* Header */}
        <View style={s.header}>
          <TouchableOpacity style={[s.iconBtn, { backgroundColor: theme.glass, borderColor: theme.glassBorder }]} onPress={mode === "write" ? discardWrite : onBack}>
            <Text style={[s.iconBtnText, { color: theme.accent }]}>←</Text>
          </TouchableOpacity>
          <Text style={[s.headerTitle, { color: theme.textPrimary }]}>Daily Journal</Text>
          <TouchableOpacity
            style={[s.iconBtn, { backgroundColor: theme.glass, borderColor: theme.glassBorder }]}
            onPress={onCalendarPress}
            disabled={!onCalendarPress}
          >
            <Text style={s.iconBtnText}>📅</Text>
          </TouchableOpacity>
        </View>

        {/* Date navigator */}
        <View style={s.dateNavRow}>
          <TouchableOpacity style={[s.navBtn, { backgroundColor: theme.glass, borderColor: theme.glassBorder }]} onPress={() => navigate(-1)}>
            <Text style={[s.navArrow, { color: theme.textPrimary }]}>‹</Text>
          </TouchableOpacity>
          <View style={[s.datePill, { backgroundColor: theme.glass, borderColor: theme.glassBorder }]}>
            <Text style={s.datePillIcon}>📅</Text>
            <Text style={[s.datePillText, { color: theme.textPrimary }]}>{dateLabel}</Text>
          </View>
          <TouchableOpacity
            style={[s.navBtn, { backgroundColor: theme.glass, borderColor: theme.glassBorder }, isToday && s.navBtnDisabled]}
            onPress={() => navigate(1)} disabled={isToday}
          >
            <Text style={[s.navArrow, { color: theme.textPrimary }, isToday && { opacity: 0.35 }]}>›</Text>
          </TouchableOpacity>
        </View>
        <Text style={[s.dayName, { color: theme.textMuted }]}>{dayName}</Text>

        {/* Content */}
        {mode === "write" ? (
          <WriteView dateLabel={dateLabel} draft={draft} onChange={(k, v) => setDraft((p) => ({ ...p, [k]: v }))} onSave={saveEntry} onSaveRaw={saveRaw} onMoodPress={() => setMoodPickerOpen(true)} onDiscard={discardWrite} isExisting={!!entry} onVoicePress={() => setVoiceOpen(true)} />
        ) : isFuture ? (
          <View style={s.emptyCard}>
            <Text style={s.emptyEmoji}>🔮</Text>
            <Text style={[s.emptyTitle, { color: theme.textPrimary }]}>Future date</Text>
            <Text style={[s.emptySubtitle, { color: theme.textMuted }]}>This day hasn't arrived yet.</Text>
          </View>
        ) : entry ? (
          <ReadView entry={entry} dateLabel={fmtLong(currentDate)} dayName={dayName} isToday={isToday} onEdit={() => openWrite(entry)} onDelete={deleteEntry} />
        ) : (
          <View style={s.emptyCard}>
            <Text style={s.emptyEmoji}>📖</Text>
            <Text style={[s.emptyTitle, { color: theme.textPrimary }]}>No entry yet</Text>
            <Text style={[s.emptySubtitle, { color: theme.textMuted }]}>Write or speak your entry — AI will organise it for you.</Text>
            <TouchableOpacity style={[s.newEntryBtn, { backgroundColor: theme.accent }]} onPress={() => openWrite()}>
              <Text style={s.newEntryBtnText}>{isToday ? "✏️  Write Today's Entry" : "✏️  Write Entry"}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[s.newEntryBtn, { backgroundColor: theme.glass, borderWidth: 1.5, borderColor: theme.accent }]} onPress={() => { openWrite(); setTimeout(() => setVoiceOpen(true), 100); }}>
              <Text style={[s.newEntryBtnText, { color: theme.accent }]}>🎙️  Record Voice Entry</Text>
            </TouchableOpacity>
          </View>
        )}

        <MoodPicker
          visible={moodPickerOpen}
          selected={draft.mood ?? ""}
          onSelect={(m) => setDraft((p) => ({ ...p, mood: m.label, moodEmoji: m.emoji, moodColor: m.color }))}
          onClose={() => setMoodPickerOpen(false)}
        />

        <VoiceRecordScreen
          visible={voiceOpen}
          onClose={() => setVoiceOpen(false)}
          onResult={handleVoiceResult}
          existingTodos={() => todos.map((t) => ({ id: t.id, text: t.text }))}
        />
      </SafeAreaView>
    </View>
  );
};

export default JournalScreen;

const s = StyleSheet.create({
  safe:           { flex: 1 },
  header:         { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 18, paddingVertical: 14, paddingTop: 22 },
  iconBtn:        { width: 44, height: 44, borderRadius: 14, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  iconBtnText:    { fontSize: 18, fontWeight: "700" },
  headerTitle:    { fontSize: 22, fontWeight: "800" },
  dateNavRow:     { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 12, marginBottom: 4 },
  navBtn:         { width: 40, height: 40, borderRadius: 20, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  navBtnDisabled: { opacity: 0.35 },
  navArrow:       { fontSize: 24, fontWeight: "700" },
  datePill:       { flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 20, borderWidth: 1, paddingHorizontal: 20, paddingVertical: 10 },
  datePillIcon:   { fontSize: 20 },
  datePillText:   { fontSize: 16, fontWeight: "700" },
  dayName:        { textAlign: "center", fontSize: 13, marginBottom: 14, fontWeight: "500" },
  emptyCard:      { flex: 1, alignItems: "center", justifyContent: "center", gap: 10, paddingHorizontal: 40 },
  emptyEmoji:     { fontSize: 56 },
  emptyTitle:     { fontSize: 20, fontWeight: "800" },
  emptySubtitle:  { fontSize: 14, textAlign: "center", lineHeight: 22 },
  newEntryBtn:    { marginTop: 12, paddingVertical: 16, paddingHorizontal: 32, borderRadius: 20 },
  newEntryBtnText:{ fontSize: 16, fontWeight: "700", color: "#fff" },
});
