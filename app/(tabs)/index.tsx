// index.tsx — HomeScreen
// UI redesigned to match the glassmorphism / frosted-glass aesthetic from the design reference.
// All original logic (voice, journal, todos, mood, profile) is preserved exactly.
//
// FIXES applied:
//  1. useSafeAreaInsets used throughout to respect device nav bar / gesture area.
//  2. BottomNav paddingBottom now adapts to system insets so hardware/gesture nav buttons
//     are never blocked by the floating pill.
//  3. ScrollView bottom spacer is also inset-aware.
//  4. Default greeting name changed from "there" → "User".
//  5. StatusBar translucent + paddingTop compensates for status bar height automatically.

import { LinearGradient } from "expo-linear-gradient";
import React, { useEffect, useState } from "react";
import {
  BackHandler,
  Dimensions,
  Image,
  ImageBackground,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import CalendarScreen from "./CalendarScreen";
import JournalScreen from "./JournalScreen";
import ProfileScreen from "./ProfileScreen";
import TodoListScreen from "./TodoListScreen";
import VoiceRecordScreen from "./VoiceRecordScreen";
import { appEvents } from "./_layout";
import { useAppContext } from "./context/AppContext";
import { useTheme } from "./context/ThemeContext";
import { GeminiJournalResult } from "./services/geminiService";
import {
  scheduleAIReminders,
  scheduleFollowUpNotification,
} from "./services/notificationService";

const { width } = Dimensions.get("window");

// ── Types ─────────────────────────────────────────────────────────────────────
interface MoodEntry {
  day: number;
  month: string;
  dayName: string;
  emoji: string;
  color: string;
  dotColor: string;
  dateKey?: string;
}

// ── Clock ─────────────────────────────────────────────────────────────────────
const DAY_NAMES   = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
const MONTH_NAMES = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

const MOOD_PRESETS: Pick<MoodEntry,"emoji"|"color"|"dotColor">[] = [
  { emoji: "😊", color: "#4CD964", dotColor: "#4CD964" },
  { emoji: "🙂", color: "#5AC8FA", dotColor: "#8B8FF8" },
  { emoji: "😊", color: "#AF52DE", dotColor: "#AF52DE" },
];

const getFallbackMoodHistory = (): MoodEntry[] =>
  [1,2,3].map((offset, i) => {
    const d = new Date(); d.setDate(d.getDate() - offset);
    return { day: d.getDate(), month: MONTH_NAMES[d.getMonth()], dayName: DAY_NAMES[d.getDay()], ...MOOD_PRESETS[i] };
  });

interface ClockData { day: number; month: string; year: number; dayName: string; timeStr: string; greeting: string; }

const useRealTimeClock = (): ClockData => {
  const [now, setNow] = useState<Date>(new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(t); }, []);
  const h24 = now.getHours();
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  const min  = now.getMinutes().toString().padStart(2,"0");
  return {
    day: now.getDate(), month: MONTH_NAMES[now.getMonth()], year: now.getFullYear(),
    dayName: DAY_NAMES[now.getDay()],
    timeStr: `${h12}:${min} ${h24 < 12 ? "AM" : "PM"}`,
    greeting: h24 < 12 ? "Good morning," : h24 < 17 ? "Good afternoon," : "Good evening,",
  };
};

const todayKey = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
};

// ── GlassPanel ────────────────────────────────────────────────────────────────
const GlassPanel: React.FC<{ style?: any; children: React.ReactNode }> = ({ style, children }) => {
  const { theme } = useTheme();
  return (
    <View style={[{
      backgroundColor: theme.glass,
      borderRadius: 22,
      borderWidth: 1,
      borderColor: theme.glassBorder,
      overflow: "hidden",
    }, style]}>
      {children}
    </View>
  );
};

// ── TopBar ────────────────────────────────────────────────────────────────────
const TopBar: React.FC<{ onCalendarPress: () => void }> = ({ onCalendarPress }) => {
  const { day, month, year, dayName, timeStr } = useRealTimeClock();
  const { theme } = useTheme();
  return (
    <View style={styles.topBar}>
      <TouchableOpacity onPress={onCalendarPress} activeOpacity={0.8} style={{ flex: 1 }}>
        <GlassPanel style={styles.dateCard}>
          <View style={[styles.dateIconBox, { backgroundColor: theme.accent + "22" }]}>
            <Text style={styles.dateIconNum}>{String(day).padStart(2,"0")}</Text>
            <Text style={[styles.dateIconMon, { color: theme.accent }]}>{month.toUpperCase()}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.dateText, { color: theme.textPrimary }]}>{`${day} ${month}, ${year}`}</Text>
            <Text style={[styles.dayText, { color: theme.textMuted }]}>{dayName}</Text>
          </View>
          <Text style={[styles.calChevron, { color: theme.accent }]}>📅</Text>
        </GlassPanel>
      </TouchableOpacity>

      <GlassPanel style={styles.timeCard}>
        <Text style={styles.clockEmoji}>🕐</Text>
        <Text style={[styles.timeText, { color: theme.accent }]}>{timeStr}</Text>
      </GlassPanel>
    </View>
  );
};

// ── Greeting ──────────────────────────────────────────────────────────────────
const Greeting: React.FC<{ userName: string; onProfilePress: () => void }> = ({ userName, onProfilePress }) => {
  const { greeting } = useRealTimeClock();
  const { theme, profilePicUri } = useTheme();
  return (
    <View style={styles.greetingRow}>
      <View style={{ flex: 1 }}>
        <Text style={[styles.greetingLine1, { color: theme.textPrimary }]}>{greeting}</Text>
        <View style={styles.greetingNameRow}>
          {/* FIX: default name is "User" instead of "there" */}
          <Text style={[styles.greetingName, { color: theme.accent }]} numberOfLines={1}>
            {userName?.trim() || "User"}{" "}
          </Text>
          <Text style={styles.waveEmoji}>👋</Text>
        </View>
      </View>
      <TouchableOpacity onPress={onProfilePress} activeOpacity={0.85}>
        <View style={[styles.avatarBubble, { backgroundColor: theme.glass, borderColor: theme.glassBorder }]}>
          {profilePicUri ? (
            <Image source={{ uri: profilePicUri }} style={styles.avatarBubbleImg} />
          ) : (
            <Text style={styles.avatarBubbleEmoji}>👤</Text>
          )}
        </View>
      </TouchableOpacity>
    </View>
  );
};

// ── Action Buttons ────────────────────────────────────────────────────────────
interface ActionBtnProps {
  icon: string;
  label: string;
  accent?: boolean;
  moodColor?: string;
  onPress?: () => void;
}
const ActionBtn: React.FC<ActionBtnProps> = ({ icon, label, accent = false, moodColor, onPress }) => {
  const { theme } = useTheme();
  const circleBg = accent
    ? theme.accent
    : moodColor
      ? moodColor
      : theme.glassDeep;
  const circleBorder = !accent && !moodColor
    ? { borderWidth: 1, borderColor: theme.glassBorder }
    : {};
  return (
    <TouchableOpacity style={styles.actionWrap} activeOpacity={0.75} onPress={onPress}>
      <View style={[
        styles.actionCircle,
        { backgroundColor: circleBg, shadowColor: accent ? theme.accent : moodColor ?? "transparent" },
        circleBorder,
      ]}>
        <Text style={[styles.actionIcon, accent && { fontSize: 34 }]}>{icon}</Text>
      </View>
      <Text style={[styles.actionLabel, { color: accent ? theme.accent : moodColor ?? theme.textSecondary }, (accent || !!moodColor) && { fontWeight: "700" }]}>
        {label}
      </Text>
    </TouchableOpacity>
  );
};

// ── Today's Entry ─────────────────────────────────────────────────────────────
const TodayEntry: React.FC<{ journalBody?: string; onWritePress: () => void }> = ({ journalBody, onWritePress }) => {
  const { theme } = useTheme();
  return (
    <View>
      <View style={styles.entryHeader}>
        <Text style={[styles.entryTitle, { color: theme.textPrimary }]}>Today's Entry</Text>
        <TouchableOpacity
          style={[styles.editBtn, { backgroundColor: theme.glassDeep, borderColor: theme.glassBorder }]}
          onPress={onWritePress}
        >
          <Text style={styles.editIcon}>✏️</Text>
        </TouchableOpacity>
      </View>
      <TouchableOpacity onPress={onWritePress} activeOpacity={0.8}>
        {journalBody ? (
          <Text style={[styles.entryPreview, { color: theme.textSecondary }]} numberOfLines={3}>{journalBody}</Text>
        ) : (
          <>
            <Text style={[styles.entryPlaceholder, { color: theme.textMuted }]}>Tap to begin your reflection…</Text>
            {[0,1,2].map(i => <View key={i} style={[styles.entryLine, { backgroundColor: theme.divider }]} />)}
          </>
        )}
      </TouchableOpacity>
    </View>
  );
};

// ── Mood Row ──────────────────────────────────────────────────────────────────
const MoodRow: React.FC<{ entry: MoodEntry }> = ({ entry }) => {
  const { theme } = useTheme();
  return (
    <View style={[styles.moodRow, { backgroundColor: theme.glassDeep, borderColor: theme.glassBorder }]}>
      <View style={[styles.moodEmojiCircle, { backgroundColor: entry.color + "28" }]}>
        <Text style={styles.moodEmoji}>{entry.emoji}</Text>
      </View>
      <View style={styles.moodDateWrap}>
        <Text style={[styles.moodDayName, { color: theme.textPrimary }]}>{entry.dayName}</Text>
        <Text style={[styles.moodDayNum, { color: theme.textMuted }]}>{entry.day} {entry.month}</Text>
      </View>
      <View style={[styles.moodDot, { backgroundColor: entry.dotColor }]} />
    </View>
  );
};

// ── Mood History Card ─────────────────────────────────────────────────────────
const MoodHistory: React.FC = () => {
  const { moodHistory } = useAppContext();
  const { theme } = useTheme();
  const entries: MoodEntry[] = moodHistory.length > 0 ? moodHistory.slice(0,3) : getFallbackMoodHistory();

  return (
    <GlassPanel style={styles.moodCard}>
      <View style={styles.cardHeader}>
        <Text style={[styles.cardTitle, { color: theme.textPrimary }]}>Mood History</Text>
        <Text style={styles.trendIcon}>📈</Text>
      </View>
      {entries.map((e, i) => <MoodRow key={i} entry={e} />)}
      <View style={[styles.aiBadge, { backgroundColor: theme.accent + "18" }]}>
        <Text style={[styles.aiBadgeText, { color: theme.accent }]}>✦ AI predicted</Text>
      </View>
    </GlassPanel>
  );
};

// ── Todo Preview ──────────────────────────────────────────────────────────────
const TodoList: React.FC<{ onOpen: () => void }> = ({ onOpen }) => {
  const { todos, toggleTodo } = useAppContext();
  const { theme } = useTheme();
  const preview = todos;

  return (
    <GlassPanel style={styles.todoCard}>
      <View style={styles.cardHeader}>
        <Text style={[styles.cardTitle, { color: theme.textPrimary }]}>To-Do</Text>
        <TouchableOpacity
          style={[styles.editBtn, { backgroundColor: theme.glassDeep, borderColor: theme.glassBorder }]}
          onPress={onOpen}
        >
          <Text style={styles.editIcon}>✅</Text>
        </TouchableOpacity>
      </View>

      {preview.length === 0 ? (
        <Text style={[styles.todoEmpty, { color: theme.textMuted }]}>No tasks yet — tap to add</Text>
      ) : (
        <ScrollView
          style={styles.todoScroll}
          showsVerticalScrollIndicator={false}
          nestedScrollEnabled
        >
          {preview.map((item, i) => (
            <View key={item.id}>
              <TouchableOpacity
                style={styles.todoRow}
                onPress={() => toggleTodo(item.id)}
                activeOpacity={0.6}
                hitSlop={{ top: 4, bottom: 4, left: 0, right: 0 }}
              >
                <View style={[
                  styles.todoCheck,
                  { borderColor: item.completed ? theme.accent : theme.inputBorder },
                  item.completed && { backgroundColor: theme.accent },
                ]}>
                  {item.completed && <Text style={styles.checkmark}>✓</Text>}
                </View>

                <Text
                  style={[
                    styles.todoText,
                    { color: item.completed ? theme.textMuted : theme.textSecondary },
                    item.completed && styles.todoTextDone,
                  ]}
                  numberOfLines={2}
                >
                  {item.text}
                </Text>
              </TouchableOpacity>
              {i < preview.length - 1 && (
                <View style={[styles.todoDivider, { backgroundColor: theme.divider }]} />
              )}
            </View>
          ))}
        </ScrollView>
      )}

      <TouchableOpacity onPress={onOpen} activeOpacity={0.7}>
        <Text style={[styles.seeAll, { color: theme.accent }]}>See full list →</Text>
      </TouchableOpacity>
    </GlassPanel>
  );
};

// ── Floating Bottom Nav ───────────────────────────────────────────────────────
// FIX: Uses useSafeAreaInsets so the pill sits above the system navigation
//      bar on Android gesture-nav and home-indicator on iPhone — hardware
//      back / home / recents buttons are never obscured.
interface NavProps {
  onJournal: () => void;
  onProfile: () => void;
  onTodo: () => void;
}

const BottomNav: React.FC<NavProps> = ({ onJournal, onProfile, onTodo }) => {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();

  // Minimum 12 px breathing room above the system bar; honour the inset when larger.
  const bottomPad = Math.max(insets.bottom, 12);

  const Tab: React.FC<{ icon: string; label: string; active?: boolean; onPress?: () => void }> = ({ icon, label, active, onPress }) => (
    <TouchableOpacity style={styles.navTab} onPress={onPress} activeOpacity={0.7}>
      <View style={[styles.navIconWrap, active && { backgroundColor: theme.accent + "22" }]}>
        <Text style={[styles.navIcon, active && styles.navIconActive]}>{icon}</Text>
      </View>
      <Text style={[styles.navLabel, { color: active ? theme.accent : theme.textMuted }, active && { fontWeight: "800" }]}>
        {label}
      </Text>
    </TouchableOpacity>
  );

  return (
    // pointerEvents="box-none" lets taps pass through the transparent outer
    // container but still hit the pill and its children.
    <View style={[styles.navOuter, { paddingBottom: bottomPad }]} pointerEvents="box-none">
      <View style={[
        styles.navPill,
        {
          backgroundColor: theme.navBg,
          borderColor: theme.glassBorder,
          shadowColor: theme.isDark ? "#000" : theme.accent,
        },
      ]}>
        <Tab icon="🏠" label="Home" active />
        <Tab icon="📓" label="Journal" onPress={onJournal} />

        {/* Centre FAB */}
        <View style={styles.fabWrap}>
          <TouchableOpacity
            style={[styles.fab, { backgroundColor: theme.accent, shadowColor: theme.accent }]}
            onPress={onJournal}
            activeOpacity={0.85}
          >
            <Text style={styles.fabIcon}>＋</Text>
          </TouchableOpacity>
        </View>

        <Tab icon="✅" label="Tasks" onPress={onTodo} />
        <Tab icon="👤" label="Profile" onPress={onProfile} />
      </View>
    </View>
  );
};

// ── Main HomeScreen ───────────────────────────────────────────────────────────
const HomeScreen: React.FC = () => {
  const { journalStore, todos, setTodos, addTodo, saveJournalEntry, addMoodEntry, profile } = useAppContext();
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();

  const [showJournal,  setShowJournal]  = useState(false);
  const [showProfile,  setShowProfile]  = useState(false);
  const [showTodo,     setShowTodo]     = useState(false);
  const [showVoice,    setShowVoice]    = useState(false);
  const [showCalendar, setShowCalendar] = useState(false);

  // ── Hardware back button (Android) ────────────────────────────────────────
  // Because screens are rendered via conditional state (not a navigation stack),
  // Android's back button has nothing to pop and exits the app by default.
  // We intercept it here: if any sub-screen is open, close it; otherwise let
  // the default behaviour run (minimise / exit from the home screen).
  useEffect(() => {
    const onBack = () => {
      if (showCalendar) { setShowCalendar(false); return true; }
      if (showTodo)     { setShowTodo(false);     return true; }
      if (showJournal)  { setShowJournal(false);  return true; }
      if (showProfile)  { setShowProfile(false);  return true; }
      if (showVoice)    { setShowVoice(false);    return true; }
      return false; // let Android handle it (exit/minimise) on the home screen
    };

    const sub = BackHandler.addEventListener("hardwareBackPress", onBack);
    return () => sub.remove();
  }, [showCalendar, showTodo, showJournal, showProfile, showVoice]);

  // —— Notification action handlers ——————————————————————————————
  // ✍️ Write button → open JournalScreen in text mode
  // 🎙️ Voice button → open VoiceRecordScreen
  useEffect(() => {
    const openJournal = () => setShowJournal(true);
    const openVoice   = () => setShowVoice(true);

    appEvents.on("openJournal", openJournal);
    appEvents.on("openVoice",   openVoice);

    return () => {
      appEvents.off("openJournal", openJournal);
      appEvents.off("openVoice",   openVoice);
    };
  }, []);

  const handleVoiceResult = (result: GeminiJournalResult, rawTranscript: string) => {
    const today = new Date();
    const key   = todayKey();

    // ── 1. Time helpers ───────────────────────────────────────────────────────
    const DAY_NAMES_V   = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
    const MONTH_SHORT_V = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
    const h24    = today.getHours();
    const h12    = h24 % 12 === 0 ? 12 : h24 % 12;
    const min    = String(today.getMinutes()).padStart(2, "0");
    const savedAt = `${h12}:${min} ${h24 < 12 ? "AM" : "PM"}`;

    // ── 2. Merge with any existing entry for today ────────────────────────────
    const existingEntry = journalStore[key];
    const combinedRaw  = existingEntry?.rawInput
      ? `${existingEntry.rawInput}\n\n---\n\n${rawTranscript}`
      : rawTranscript;
    const combinedBody = existingEntry?.body
      ? `${existingEntry.body}\n\n---\n\n${result.organizedEntry}`
      : result.organizedEntry;

    // ── 3. Persist journal entry to DB ────────────────────────────────────────
    saveJournalEntry({
      date:        key,
      mood:        result.mood,
      moodEmoji:   result.moodEmoji,
      moodColor:   result.moodColor,
      body:        combinedBody,
      closingNote: result.closingNote,
      savedAt,
      rawInput:    combinedRaw,
    });

    // ── 4. Persist mood entry to DB ───────────────────────────────────────────
    addMoodEntry({
      dateKey: key,
      day:     today.getDate(),
      month:   MONTH_SHORT_V[today.getMonth()],
      dayName: DAY_NAMES_V[today.getDay()],
      emoji:   result.moodEmoji,
      color:   result.moodColor,
      dotColor: result.moodColor,
    });

    // ── 5. Add new todos mentioned in the entry ───────────────────────────────
    if (result.todosToAdd?.length) {
      result.todosToAdd.forEach((text: string, i: number) => {
        addTodo({
          // Use index offset to guarantee unique IDs even when called in the same tick
          id:        `${Date.now() + i}-${Math.random().toString(36).slice(2)}`,
          text,
          completed: false,
        });
      });
    }

    // ── 6. Mark completed todos ───────────────────────────────────────────────
    if (result.todosToComplete?.length) {
      setTodos((prev: any) =>
        prev.map((t: any) =>
          result.todosToComplete.some((r: string) =>
            t.text.toLowerCase().includes(r.toLowerCase())
          )
            ? { ...t, completed: true }
            : t
        )
      );
    }

    // ── 7. Schedule AI-generated reminders (fire-and-forget) ─────────────────
    if (result.reminders?.length) {
      scheduleAIReminders(result.reminders).catch((err) =>
        console.warn("HomeScreen: failed to schedule AI reminders", err)
      );
    }

    // ── 8. Schedule follow-up questions for tomorrow morning ──────────────────
    if (result.followUpQuestions?.length) {
      scheduleFollowUpNotification(result.followUpQuestions).catch((err) =>
        console.warn("HomeScreen: failed to schedule follow-up notification", err)
      );
    }

    setShowVoice(false);
  };

  if (showCalendar) return <CalendarScreen onBack={() => setShowCalendar(false)} />;
  if (showTodo)     return <TodoListScreen onBack={() => setShowTodo(false)} />;
  if (showJournal)  return <JournalScreen  store={journalStore} onStoreChange={() => {}} onBack={() => setShowJournal(false)} onCalendarPress={() => setShowCalendar(true)} />;
  if (showProfile)  return <ProfileScreen  onBack={() => setShowProfile(false)} />;

  const [g0, g1, g2] = theme.wallpaper.gradient;
  const customUri = theme.wallpaper.customUri;

  const background = customUri ? (
    <ImageBackground source={{ uri: customUri }} style={StyleSheet.absoluteFill} resizeMode="cover">
      <View style={[StyleSheet.absoluteFill, { backgroundColor: theme.isDark ? "rgba(0,0,0,0.38)" : "rgba(255,255,255,0.18)" }]} />
    </ImageBackground>
  ) : (
    <LinearGradient colors={[g0, g1, g2]} style={StyleSheet.absoluteFill} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} />
  );

  // FIX: The nav pill height is ~70 px + bottomPad. We give the scroll content
  //      enough bottom room so the last card is never hidden behind the pill.
  const navPillHeight = 70;
  const bottomInset   = Math.max(insets.bottom, 12);
  const scrollBottomPad = navPillHeight + bottomInset + 16;

  return (
    // FIX: Use plain View as root (flex:1) — StatusBar is translucent so the
    //      gradient/wallpaper bleeds edge-to-edge including behind the status bar.
    <View style={styles.root}>
      {background}

      <StatusBar
        barStyle={theme.isDark ? "light-content" : "dark-content"}
        backgroundColor="transparent"
        translucent
      />

      <VoiceRecordScreen
        visible={showVoice}
        onClose={() => setShowVoice(false)}
        onResult={handleVoiceResult}
        existingTodos={() => todos.map((t) => ({ id: t.id, text: t.text }))}
      />

      <ScrollView
        style={styles.scroll}
        // FIX: top padding accounts for status bar height via insets.top so
        //      content starts below the status bar on every device.
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: insets.top + 12,
            paddingBottom: scrollBottomPad,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <TopBar onCalendarPress={() => setShowCalendar(true)} />
        <Greeting userName={profile.fullName} onProfilePress={() => setShowProfile(true)} />

        <GlassPanel style={styles.mainCard}>
          <View style={styles.actionsRow}>
            <ActionBtn
              icon={journalStore[todayKey()]?.moodEmoji || "😊"}
              label={journalStore[todayKey()]?.mood || "Mood"}
              moodColor={journalStore[todayKey()]?.moodColor}
            />
            <ActionBtn icon="🎙️" label="Record" accent onPress={() => setShowVoice(true)} />
          </View>
          <View style={[styles.divider, { backgroundColor: theme.divider }]} />
          <TodayEntry
            journalBody={journalStore[todayKey()]?.body}
            onWritePress={() => setShowJournal(true)}
          />
        </GlassPanel>

        <View style={styles.panelsRow}>
          <MoodHistory />
          <TodoList onOpen={() => setShowTodo(true)} />
        </View>
      </ScrollView>

      {/* Floating nav lives outside ScrollView, absolutely positioned */}
      <BottomNav
        onJournal={() => setShowJournal(true)}
        onProfile={() => setShowProfile(true)}
        onTodo={() => setShowTodo(true)}
      />
    </View>
  );
};

export default HomeScreen;

// ── Styles ────────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  root:   { flex: 1 },
  scroll: { flex: 1 },
  // paddingTop and paddingBottom are set dynamically via insets (see above)
  scrollContent: { paddingHorizontal: 16, gap: 14 },

  // Top bar
  topBar: { flexDirection: "row", justifyContent: "space-between", gap: 10 },
  dateCard: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12, paddingVertical: 10, flex: 1 },
  dateIconBox: { width: 42, height: 42, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  dateIconNum: { fontSize: 14, fontWeight: "900", color: "#7B5EA7", lineHeight: 16 },
  dateIconMon: { fontSize: 8, fontWeight: "800", letterSpacing: 1 },
  dateText: { fontSize: 13, fontWeight: "700" },
  dayText: { fontSize: 11, marginTop: 1 },
  calChevron: { fontSize: 16, marginLeft: "auto" },
  timeCard: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, paddingVertical: 10 },
  clockEmoji: { fontSize: 16 },
  timeText: { fontSize: 14, fontWeight: "700" },

  // Greeting
  greetingRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  greetingLine1: { fontSize: 20, fontWeight: "500" },
  greetingNameRow: { flexDirection: "row", alignItems: "center" },
  greetingName: { fontSize: 23, fontWeight: "900", letterSpacing: -0.5 },
  waveEmoji: { fontSize: 26 },
  avatarBubble: {
    width: 54, height: 54, borderRadius: 27,
    borderWidth: 2, overflow: "hidden",
    alignItems: "center", justifyContent: "center",
    shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.15, shadowRadius: 8, elevation: 4,
  },
  avatarBubbleImg:   { width: 54, height: 54, borderRadius: 27 },
  avatarBubbleEmoji: { fontSize: 26 },

  // Main card
  mainCard: { padding: 18, gap: 14 },

  // Actions
  actionsRow: { flexDirection: "row", justifyContent: "space-around" },
  actionWrap: { alignItems: "center", gap: 8 },
  actionCircle: {
    width: 73, height: 72, borderRadius: 36,
    alignItems: "center", justifyContent: "center",
    shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.35, shadowRadius: 14, elevation: 8,
  },
  actionIcon: { fontSize: 30 },
  actionLabel: { fontSize: 13, fontWeight: "600" },

  // Divider
  divider: { height: 1 },

  // Entry
  entryHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 },
  entryTitle: { fontSize: 17, fontWeight: "800" },
  editBtn: { width: 34, height: 34, borderRadius: 10, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  editIcon: { fontSize: 15 },
  entryPreview: { fontSize: 14, lineHeight: 22 },
  entryPlaceholder: { fontSize: 14, marginBottom: 10 },
  entryLine: { height: 1, borderRadius: 1, marginBottom: 10 },

  // Bottom panels
  panelsRow: { flexDirection: "row", gap: 12 },

  // Shared card header
  cardHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 },
  cardTitle: { fontSize: 15, fontWeight: "800" },
  trendIcon: { fontSize: 16 },

  // Mood
  moodCard: { flex: 1, padding: 14, gap: 8 },
  moodRow: { flexDirection: "row", alignItems: "center", borderRadius: 14, borderWidth: 1, padding: 8, gap: 8 },
  moodEmojiCircle: { width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center" },
  moodEmoji: { fontSize: 20 },
  moodDateWrap: { flex: 1 },
  moodDayName: { fontSize: 13, fontWeight: "700" },
  moodDayNum: { fontSize: 11, marginTop: 1 },
  moodDot: { width: 8, height: 8, borderRadius: 4 },
  aiBadge: { borderRadius: 20, paddingHorizontal: 10, paddingVertical: 5, alignSelf: "center", marginTop: 4 },
  aiBadgeText: { fontSize: 11, fontWeight: "700" },

  // Todo
  todoCard: { flex: 1, padding: 14, gap: 6 },
  todoScroll: { maxHeight: 168 },
  todoRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 6 },
  todoCheck: { width: 22, height: 22, borderRadius: 6, borderWidth: 2, borderColor: "#C8C4E8", alignItems: "center", justifyContent: "center" },
  checkmark: { color: "#fff", fontSize: 12, fontWeight: "900" },
  todoText: { flex: 1, fontSize: 13, fontWeight: "500" },
  todoTextDone: { textDecorationLine: "line-through" },
  todoDivider: { height: 1, marginLeft: 32 },
  todoEmpty: { fontSize: 12, textAlign: "center", paddingVertical: 8 },
  seeAll: { fontSize: 12, fontWeight: "700", textAlign: "center", marginTop: 6 },

  // Floating nav
  // FIX: bottom is 0 so the outer container touches the screen edge; padding is
  //      injected at render-time from useSafeAreaInsets so buttons are never
  //      hidden behind the Android nav bar or iPhone home indicator.
  navOuter: {
    position: "absolute", bottom: 0, left: 0, right: 0,
    alignItems: "center",paddingBottom: 24
  },
  navPill: {
    flexDirection: "row", alignItems: "center",
    borderRadius: 36, borderWidth: 1,
    paddingVertical: 10, paddingHorizontal: 8,
    width: "88%",
    shadowOffset: { width: 0, height: 12 }, shadowOpacity: 0.22, shadowRadius: 24, elevation: 16,
  },
  navTab:      { alignItems: "center", flex: 1, gap: 3 },
  navIconWrap: { width: 36, height: 28, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  navIcon:     { fontSize: 20 },
  navIconActive: { transform: [{ scale: 1.1 }] },
  navLabel:    { fontSize: 10, fontWeight: "500" },
  fabWrap:     { alignItems: "center", justifyContent: "center", width: 64 },
  fab: {
    width: 52, height: 52, borderRadius: 26,
    alignItems: "center", justifyContent: "center",
    marginTop: -7,
    shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.45, shadowRadius: 16, elevation: 14,
  },
  fabIcon: { fontSize: 28, color: "#fff", lineHeight: 30 },
});
