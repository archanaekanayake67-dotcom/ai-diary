import React, { useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from "react-native";

// ── Types ──────────────────────────────────────────────────────────────────────
interface BulletPoint {
  id: string;
  text: string;
}

interface JournalEntry {
  date: Date;
  mood: string;
  moodEmoji: string;
  moodColor: string;
  greeting: string;
  greetingEmoji: string;
  body: string[];
  bullets: BulletPoint[];
  closingNote: string;
  audioSeconds: number;
}

// ── Helpers ────────────────────────────────────────────────────────────────────
const DAY_NAMES   = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
const MONTH_NAMES = ["January","February","March","April","May","June",
                     "July","August","September","October","November","December"];
const MONTH_SHORT = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

const formatDate = (d: Date): string =>
  `${d.getDate()} ${MONTH_SHORT[d.getMonth()]}, ${d.getFullYear()}`;

const formatDateLong = (d: Date): string =>
  `${MONTH_NAMES[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;

const formatTime = (secs: number): string => {
  const m = Math.floor(secs / 60).toString().padStart(2, "0");
  const s = (secs % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
};

const isSameDay = (a: Date, b: Date): boolean =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth()    === b.getMonth()    &&
  a.getDate()     === b.getDate();

const getGreeting = (d: Date): { greeting: string; emoji: string } => {
  const h = d.getHours();
  if (h < 12) return { greeting: "Good Morning!",  emoji: "☀️" };
  if (h < 17) return { greeting: "Good Afternoon!", emoji: "🌤️" };
  return       { greeting: "Good Evening!",  emoji: "🌙" };
};

// ── Seed entry for today ───────────────────────────────────────────────────────
const today = new Date();
const { greeting: todayGreeting, emoji: todayEmoji } = getGreeting(today);

const SEED_ENTRIES: JournalEntry[] = [
  {
    date: today,
    mood: "Productive & Happy",
    moodEmoji: "😊",
    moodColor: "#4CD964",
    greeting: todayGreeting,
    greetingEmoji: todayEmoji,
    body: [
      "Felt very focused today. Got through the planning for the bank call, which went well. The to-do list was a great help, and I'm ahead on packing travel essentials.",
      "My voice entry for the day is about 15 minutes long, ready to be processed. Planning a relaxing evening to review budget.",
      "Ready to start Sinhala lessons.",
      "Mood: Productive & Happy (Smiley).",
    ],
    bullets: [
      { id: "b1", text: "Bank call discussion went smoothly. Need to follow up on the documents." },
      { id: "b2", text: "Packing list almost complete – passport, charger, clothes, toiletries." },
      { id: "b3", text: "Evening plan: Review budget, then a light walk." },
      { id: "b4", text: "Started a new Sinhala lesson – learned 10 new words." },
      { id: "b5", text: "Overall feeling grateful and motivated." },
    ],
    closingNote: "A productive day with clear progress.\nGrateful for the small wins and looking forward to tomorrow. 🙏✨",
    audioSeconds: 900,
  },
];

// ── Props ──────────────────────────────────────────────────────────────────────
interface JournalScreenProps {
  onBack?: () => void;
}

// ── Audio Player Bar ───────────────────────────────────────────────────────────
const AudioBar: React.FC<{ totalSeconds: number }> = ({ totalSeconds }) => {
  const [playing, setPlaying]   = useState(false);
  const [progress, setProgress] = useState(0);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const toggle = () => {
    if (playing) {
      if (intervalRef.current) clearInterval(intervalRef.current);
      setPlaying(false);
    } else {
      setPlaying(true);
      intervalRef.current = setInterval(() => {
        setProgress((p) => {
          if (p >= totalSeconds) {
            if (intervalRef.current) clearInterval(intervalRef.current);
            setPlaying(false);
            return 0;
          }
          return p + 1;
        });
      }, 1000);
    }
  };

  const pct = totalSeconds > 0 ? progress / totalSeconds : 0;
  const waveSegs = 28;

  return (
    <View style={audioStyles.wrap}>
      {/* Mic icon */}
      <View style={audioStyles.micCircle}>
        <Text style={audioStyles.micIcon}>🎙️</Text>
      </View>

      {/* Play / Pause */}
      <TouchableOpacity style={audioStyles.playBtn} onPress={toggle}>
        <Text style={audioStyles.playIcon}>{playing ? "⏸" : "▶"}</Text>
      </TouchableOpacity>

      {/* Waveform */}
      <View style={audioStyles.waveWrap}>
        {Array.from({ length: waveSegs }).map((_, i) => {
          const heights = [10,16,22,14,20,18,24,12,20,16,22,10,18,24,14,20,16,22,12,18,24,10,16,22,14,20,18,12];
          const active = i / waveSegs <= pct;
          return (
            <View
              key={i}
              style={[
                audioStyles.waveSeg,
                { height: heights[i % heights.length] },
                active ? audioStyles.waveActive : audioStyles.waveInactive,
              ]}
            />
          );
        })}
      </View>

      {/* Time */}
      <Text style={audioStyles.timeLabel}>{formatTime(totalSeconds - progress)}</Text>
    </View>
  );
};

const audioStyles = StyleSheet.create({
  wrap: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 32,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 10,
    backgroundColor: "#7B5EA7",
    marginHorizontal: 18,
    marginBottom: 16,
    shadowColor: "#FF6B8A",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 6,
  },
  micCircle: {
    width: 42, height: 42, borderRadius: 21,
    backgroundColor: "rgba(255,255,255,0.2)",
    alignItems: "center", justifyContent: "center",
  },
  micIcon: { fontSize: 20 },
  playBtn: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.25)",
    alignItems: "center", justifyContent: "center",
  },
  playIcon: { fontSize: 16, color: "#fff" },
  waveWrap: { flex: 1, flexDirection: "row", alignItems: "center", gap: 2 },
  waveSeg: { width: 3, borderRadius: 2 },
  waveActive:   { backgroundColor: "#fff" },
  waveInactive: { backgroundColor: "rgba(255,255,255,0.35)" },
  timeLabel: { fontSize: 13, fontWeight: "700", color: "#fff", minWidth: 38, textAlign: "right" },
});

// ── Edit Entry Modal ───────────────────────────────────────────────────────────
interface EditModalProps {
  visible: boolean;
  entry: JournalEntry;
  onSave: (updated: JournalEntry) => void;
  onClose: () => void;
}

const EditModal: React.FC<EditModalProps> = ({ visible, entry, onSave, onClose }) => {
  const [mood, setMood]           = useState(entry.mood);
  const [bodyText, setBodyText]   = useState(entry.body.join("\n\n"));
  const [closing, setClosing]     = useState(entry.closingNote);

  const save = () => {
    onSave({
      ...entry,
      mood,
      body: bodyText.split("\n\n").filter(Boolean),
      closingNote: closing,
    });
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={editStyles.overlay}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <View style={editStyles.card}>
          <View style={editStyles.handle} />
          <Text style={editStyles.title}>Edit Entry</Text>

          <Text style={editStyles.label}>Mood</Text>
          <TextInput
            style={editStyles.input}
            value={mood}
            onChangeText={setMood}
            placeholder="How are you feeling?"
            placeholderTextColor="#ADADBE"
          />

          <Text style={editStyles.label}>Journal Body</Text>
          <TextInput
            style={[editStyles.input, editStyles.multiline]}
            value={bodyText}
            onChangeText={setBodyText}
            multiline
            placeholder="Write your thoughts..."
            placeholderTextColor="#ADADBE"
            textAlignVertical="top"
          />

          <Text style={editStyles.label}>Closing Note</Text>
          <TextInput
            style={[editStyles.input, { minHeight: 72 }]}
            value={closing}
            onChangeText={setClosing}
            multiline
            placeholder="A closing thought..."
            placeholderTextColor="#ADADBE"
            textAlignVertical="top"
          />

          <View style={editStyles.actions}>
            <TouchableOpacity style={editStyles.cancelBtn} onPress={onClose}>
              <Text style={editStyles.cancelText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity style={editStyles.saveBtn} onPress={save}>
              <Text style={editStyles.saveText}>Save</Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const editStyles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: "rgba(26,26,46,0.45)", justifyContent: "flex-end" },
  card: {
    backgroundColor: "#fff", borderTopLeftRadius: 28, borderTopRightRadius: 28,
    padding: 24, gap: 10, maxHeight: "90%",
  },
  handle: { width: 40, height: 4, borderRadius: 2, backgroundColor: "#E0DBF8", alignSelf: "center", marginBottom: 6 },
  title:  { fontSize: 20, fontWeight: "800", color: "#1A1A2E", marginBottom: 4 },
  label:  { fontSize: 13, fontWeight: "700", color: "#7B5EA7" },
  input:  {
    backgroundColor: "#F4F2FC", borderRadius: 14,
    paddingHorizontal: 14, paddingVertical: 12,
    fontSize: 14, color: "#1A1A2E",
    borderWidth: 1.5, borderColor: "#E0DBF8",
  },
  multiline: { minHeight: 100 },
  actions:    { flexDirection: "row", gap: 12, marginTop: 4 },
  cancelBtn:  { flex: 1, paddingVertical: 14, borderRadius: 14, backgroundColor: "#F4F2FC", alignItems: "center" },
  cancelText: { fontSize: 15, fontWeight: "700", color: "#7B5EA7" },
  saveBtn:    { flex: 1, paddingVertical: 14, borderRadius: 14, backgroundColor: "#7B5EA7", alignItems: "center" },
  saveText:   { fontSize: 15, fontWeight: "700", color: "#fff" },
});

// ── Main JournalScreen ─────────────────────────────────────────────────────────
const JournalScreen: React.FC<JournalScreenProps> = ({ onBack }) => {
  const [entries, setEntries]       = useState<JournalEntry[]>(SEED_ENTRIES);
  const [currentDate, setCurrentDate] = useState<Date>(new Date());
  const [editVisible, setEditVisible] = useState(false);

  const entry = entries.find((e) => isSameDay(e.date, currentDate)) ?? null;

  const goBack = () => {
    const d = new Date(currentDate);
    d.setDate(d.getDate() - 1);
    setCurrentDate(d);
  };

  const goForward = () => {
    const d = new Date(currentDate);
    d.setDate(d.getDate() + 1);
    if (d <= new Date()) setCurrentDate(d);
  };

  const saveEntry = (updated: JournalEntry) => {
    setEntries((prev) =>
      prev.map((e) => (isSameDay(e.date, updated.date) ? updated : e))
    );
  };

  const isToday   = isSameDay(currentDate, new Date());
  const isFuture  = currentDate > new Date();

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="dark-content" backgroundColor="#EEF0FA" />

      {/* ── Header ── */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.iconBtn} onPress={onBack}>
          <Text style={styles.iconBtnText}>←</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Daily Journal</Text>
        <TouchableOpacity style={styles.iconBtn}>
          <Text style={styles.iconBtnText}>•••</Text>
        </TouchableOpacity>
      </View>

      {/* ── Date navigator ── */}
      <View style={styles.dateNavRow}>
        <TouchableOpacity style={styles.navArrowBtn} onPress={goBack}>
          <Text style={styles.navArrow}>‹</Text>
        </TouchableOpacity>

        <View style={styles.datePill}>
          <Text style={styles.datePillIcon}>📅</Text>
          <Text style={styles.datePillText}>{formatDate(currentDate)}</Text>
        </View>

        <TouchableOpacity
          style={[styles.navArrowBtn, isFuture && styles.navArrowDisabled]}
          onPress={goForward}
          disabled={isFuture}
        >
          <Text style={[styles.navArrow, isFuture && styles.navArrowFaded]}>›</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.dayName}>{DAY_NAMES[currentDate.getDay()]}</Text>

      {/* ── Content ── */}
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {entry ? (
          <View style={styles.entryCard}>

            {/* Entry header */}
            <View style={styles.entryHeader}>
              <View style={[styles.moodCircle, { backgroundColor: entry.moodColor + "33" }]}>
                <Text style={styles.moodEmoji}>{entry.moodEmoji}</Text>
              </View>
              <View style={styles.entryMeta}>
                <Text style={styles.entryDateTitle}>
                  {isToday ? "Today" : DAY_NAMES[entry.date.getDay()]} – {formatDateLong(entry.date)}
                </Text>
                <Text style={styles.entryMoodLine}>
                  Mood:{" "}
                  <Text style={[styles.entryMoodHighlight, { color: entry.moodColor }]}>
                    {entry.mood} {entry.moodEmoji}
                  </Text>
                </Text>
              </View>
              <TouchableOpacity style={styles.editBtn} onPress={() => setEditVisible(true)}>
                <Text style={styles.editIcon}>✏️</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.divider} />

            {/* Greeting section */}
            <Text style={styles.sectionHeading}>
              {entry.greetingEmoji} {entry.greeting}
            </Text>

            {entry.body.map((para, i) => (
              <Text key={i} style={styles.bodyText}>{para}</Text>
            ))}

            {/* More Details */}
            <Text style={[styles.sectionHeading, { marginTop: 12 }]}>🧠 More Details</Text>
            {entry.bullets.map((b) => (
              <View key={b.id} style={styles.bulletRow}>
                <View style={styles.bulletDot} />
                <Text style={styles.bulletText}>{b.text}</Text>
              </View>
            ))}

            {/* Closing Note */}
            <Text style={styles.closingHeading}>Closing Note</Text>
            <Text style={styles.closingText}>{entry.closingNote}</Text>
          </View>
        ) : (
          /* Empty state for days with no entry */
          <View style={styles.emptyCard}>
            <Text style={styles.emptyEmoji}>📖</Text>
            <Text style={styles.emptyTitle}>No entry for this day</Text>
            <Text style={styles.emptySubtitle}>
              {isFuture
                ? "This day hasn't arrived yet."
                : "You didn't write anything on this day."}
            </Text>
          </View>
        )}
      </ScrollView>

      {/* ── Audio bar (only when entry exists) ── */}
      {entry && <AudioBar totalSeconds={entry.audioSeconds} />}

      {/* ── Edit Modal ── */}
      {entry && (
        <EditModal
          visible={editVisible}
          entry={entry}
          onSave={saveEntry}
          onClose={() => setEditVisible(false)}
        />
      )}
    </SafeAreaView>
  );
};

export default JournalScreen;

// ── Styles ─────────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#EEF0FA" },

  // Header
  header: {
    flexDirection: "row", alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18, paddingVertical: 14,
    paddingTop: 50,
  },
  iconBtn: {
    width: 44, height: 44, borderRadius: 14,
    backgroundColor: "#fff", alignItems: "center", justifyContent: "center",
    shadowColor: "#6C63FF", shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08, shadowRadius: 6, elevation: 2,
  },
  iconBtnText: { fontSize: 16, color: "#6C63FF", fontWeight: "700" },
  headerTitle: { fontSize: 22, fontWeight: "800", color: "#1A1A2E" },

  // Date navigator
  dateNavRow: {
    flexDirection: "row", alignItems: "center",
    justifyContent: "center", gap: 12, marginBottom: 4,
  },
  navArrowBtn: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: "#fff", alignItems: "center", justifyContent: "center",
    shadowColor: "#6C63FF", shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08, shadowRadius: 6, elevation: 2,
  },
  navArrowDisabled: { opacity: 0.4 },
  navArrow: { fontSize: 22, color: "#1A1A2E", fontWeight: "700" },
  navArrowFaded: { color: "#ADADBE" },
  datePill: {
    flexDirection: "row", alignItems: "center", gap: 8,
    backgroundColor: "#fff", borderRadius: 20,
    paddingHorizontal: 20, paddingVertical: 10,
    shadowColor: "#6C63FF", shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08, shadowRadius: 6, elevation: 2,
  },
  datePillIcon: { fontSize: 20 },
  datePillText: { fontSize: 16, fontWeight: "700", color: "#1A1A2E" },
  dayName: {
    textAlign: "center", fontSize: 13,
    color: "#9090A8", marginBottom: 14, fontWeight: "500",
  },

  // Scroll
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: 18, paddingBottom: 16 },

  // Entry card
  entryCard: {
    backgroundColor: "#fff", borderRadius: 24, padding: 18,
    shadowColor: "#6C63FF", shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08, shadowRadius: 12, elevation: 3, gap: 10,
  },
  entryHeader: { flexDirection: "row", alignItems: "center", gap: 12 },
  moodCircle: {
    width: 48, height: 48, borderRadius: 24,
    alignItems: "center", justifyContent: "center",
  },
  moodEmoji: { fontSize: 26 },
  entryMeta: { flex: 1 },
  entryDateTitle: { fontSize: 15, fontWeight: "800", color: "#1A1A2E" },
  entryMoodLine:  { fontSize: 13, color: "#9090A8", marginTop: 2 },
  entryMoodHighlight: { fontWeight: "700" },
  editBtn: {
    width: 38, height: 38, borderRadius: 19,
    backgroundColor: "#EDE8FF", alignItems: "center", justifyContent: "center",
  },
  editIcon: { fontSize: 16 },
  divider: { height: 1, backgroundColor: "#F0F0F8" },

  // Sections
  sectionHeading: { fontSize: 16, fontWeight: "800", color: "#1A1A2E", marginTop: 4 },
  bodyText: { fontSize: 15, color: "#3A3A4A", lineHeight: 24 },
  bulletRow: { flexDirection: "row", alignItems: "flex-start", gap: 10, paddingLeft: 4 },
  bulletDot: {
    width: 8, height: 8, borderRadius: 4,
    backgroundColor: "#7B5EA7", marginTop: 8,
  },
  bulletText: { flex: 1, fontSize: 14, color: "#3A3A4A", lineHeight: 22 },
  closingHeading: { fontSize: 16, fontWeight: "800", color: "#1A1A2E", marginTop: 6 },
  closingText: { fontSize: 14, color: "#3A3A4A", lineHeight: 22 },

  // Empty state
  emptyCard: {
    backgroundColor: "#fff", borderRadius: 24, padding: 48,
    alignItems: "center", gap: 10,
    shadowColor: "#6C63FF", shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06, shadowRadius: 12, elevation: 2,
  },
  emptyEmoji:    { fontSize: 52 },
  emptyTitle:    { fontSize: 18, fontWeight: "800", color: "#1A1A2E" },
  emptySubtitle: { fontSize: 14, color: "#9090A8", textAlign: "center" },
});
