import React, { useEffect, useState } from "react";
import {
  Dimensions,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import JournalScreen from "./JournalScreen";
import ProfileScreen, { UserProfile } from "./ProfileScreen";
import TodoListScreen from "./TodoListScreen";

const { width } = Dimensions.get("window");

// ── Types ──────────────────────────────────────────────────────────────────────
interface MoodEntry {
  day: number;
  month: string;
  dayName: string;
  emoji: string;
  color: string;
  dotColor: string;
}

interface TodoItem {
  id: string;
  text: string;
  completed: boolean;
  starred: boolean;
}

// ── Data ───────────────────────────────────────────────────────────────────────
const MOOD_PRESETS: Pick<MoodEntry, "emoji" | "color" | "dotColor">[] = [
  { emoji: "😊", color: "#4CD964", dotColor: "#4CD964" },
  { emoji: "🙂", color: "#5AC8FA", dotColor: "#8B8FF8" },
  { emoji: "😊", color: "#AF52DE", dotColor: "#AF52DE" },
];

const getPreviousDaysMoodHistory = (): MoodEntry[] => {
  return [1, 2, 3].map((offset, i) => {
    const date = new Date();
    date.setDate(date.getDate() - offset);
    return {
      day:     date.getDate(),
      month:   MONTH_NAMES[date.getMonth()],
      dayName: DAY_NAMES[date.getDay()],
      ...MOOD_PRESETS[i],
    };
  });
};

const INITIAL_TODOS: TodoItem[] = [
  { id: "1", text: "Plan week's goals", completed: true,  starred: false },
  { id: "2", text: "Call family",        completed: false, starred: false },
  { id: "3", text: "Exercise",           completed: false, starred: false },
  { id: "4", text: "",                   completed: false, starred: false },
  { id: "5", text: "",                   completed: false, starred: false },
];

// ── Real-time clock hook ───────────────────────────────────────────────────────
const DAY_NAMES   = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
const MONTH_NAMES = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

interface ClockData {
  day: number;
  month: string;
  year: number;
  dayName: string;
  timeStr: string;
  greeting: string;
}

const useRealTimeClock = (): ClockData => {
  const [now, setNow] = useState<Date>(new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const hours24  = now.getHours();
  const hours12  = hours24 % 12 === 0 ? 12 : hours24 % 12;
  const minutes  = now.getMinutes().toString().padStart(2, "0");
  const ampm     = hours24 < 12 ? "AM" : "PM";

  return {
    day:      now.getDate(),
    month:    MONTH_NAMES[now.getMonth()],
    year:     now.getFullYear(),
    dayName:  DAY_NAMES[now.getDay()],
    timeStr:  `${hours12}:${minutes} ${ampm}`,
    greeting:
      hours24 < 12 ? "Good morning,"  :
      hours24 < 17 ? "Good afternoon," :
                     "Good evening,",
  };
};

// ── TopBar ─────────────────────────────────────────────────────────────────────
const TopBar: React.FC = () => {
  const { day, month, year, dayName, timeStr } = useRealTimeClock();
  return (
    <View style={styles.topBar}>
      <View style={styles.dateCard}>
        <Text style={styles.calendarIcon}>📅</Text>
        <View>
          <Text style={styles.dateText}>{`${day} ${month}, ${year}`}</Text>
          <Text style={styles.dayText}>{dayName}</Text>
        </View>
      </View>
      <View style={styles.timeCard}>
        <Text style={styles.clockIcon}>🕐</Text>
        <Text style={styles.timeText}>{timeStr}</Text>
      </View>
    </View>
  );
};

// ── Greeting ───────────────────────────────────────────────────────────────────
interface GreetingProps { userName: string; }
const Greeting: React.FC<GreetingProps> = ({ userName }) => {
  const { greeting } = useRealTimeClock();
  return (
    <View style={styles.greetingRow}>
      <View>
        <Text style={styles.greetingLine1}>{greeting}</Text>
        <View style={styles.greetingNameRow}>
          <Text style={styles.greetingName}>{userName} </Text>
          <Text style={styles.waveEmoji}>👋</Text>
        </View>
      </View>
      <Text style={styles.sunEmoji}>🌤️</Text>
    </View>
  );
};

// ── ActionButton ───────────────────────────────────────────────────────────────
interface ActionButtonProps {
  icon: string;
  label: string;
  active?: boolean;
  bgColor?: string;
}

const ActionButton: React.FC<ActionButtonProps> = ({
  icon,
  label,
  active = false,
  bgColor = "#E8F8F0",
}) => (
  <TouchableOpacity style={styles.actionButtonWrap} activeOpacity={0.75}>
    <View
      style={[
        styles.actionCircle,
        { backgroundColor: bgColor },
        active && styles.actionCircleActive,
      ]}
    >
      <Text style={styles.actionIcon}>{icon}</Text>
    </View>
    <Text style={[styles.actionLabel, active && styles.actionLabelActive]}>
      {label}
    </Text>
  </TouchableOpacity>
);

// ── TodayEntry ─────────────────────────────────────────────────────────────────
const TodayEntry: React.FC = () => {
  const [text, setText] = useState<string>("");
  return (
    <View style={styles.entryCard}>
      <View style={styles.entryHeader}>
        <Text style={styles.entryTitle}>Today's Entry</Text>
        <TouchableOpacity style={styles.editBtn}>
          <Text style={styles.editIcon}>✏️</Text>
        </TouchableOpacity>
      </View>
      <TextInput
        style={styles.entryInput}
        placeholder="Tap to begin your reflection..."
        placeholderTextColor="#C0C0C8"
        multiline
        value={text}
        onChangeText={setText}
      />
      <View style={styles.entryLines}>
        {[0, 1, 2].map((i) => (
          <View key={i} style={styles.entryLine} />
        ))}
      </View>
    </View>
  );
};

// ── MoodRow ────────────────────────────────────────────────────────────────────
interface MoodRowProps {
  entry: MoodEntry;
}

const MoodRow: React.FC<MoodRowProps> = ({ entry }) => (
  <View style={styles.moodRow}>
    <View style={[styles.moodEmojiCircle, { backgroundColor: entry.color + "33" }]}>
      <Text style={styles.moodEmoji}>{entry.emoji}</Text>
    </View>
    <View style={styles.moodDateWrap}>
      <Text style={styles.moodDayName}>{entry.dayName}</Text>
      <Text style={styles.moodDayNum}>{`${entry.day} ${entry.month}`}</Text>
    </View>
    <View style={[styles.moodDot, { backgroundColor: entry.dotColor }]} />
  </View>
);

// ── MoodHistory ────────────────────────────────────────────────────────────────
const MoodHistory: React.FC = () => {
  const moodHistory: MoodEntry[] = getPreviousDaysMoodHistory();
  return (
    <View style={styles.moodCard}>
      <View style={styles.moodCardHeader}>
        <Text style={styles.moodCardTitle}>Mood History</Text>
        <Text style={styles.trendIcon}>📈</Text>
      </View>
      {moodHistory.map((entry) => (
        <MoodRow key={entry.day} entry={entry} />
      ))}
    </View>
  );
};

// ── TodoRow ────────────────────────────────────────────────────────────────────
interface TodoRowProps {
  item: TodoItem;
  onToggle: (id: string) => void;
  onStar: (id: string) => void;
}

const TodoRow: React.FC<TodoRowProps> = ({ item, onToggle, onStar }) => (
  <View style={styles.todoRow}>
    <TouchableOpacity
      style={[styles.todoCheckbox, item.completed && styles.todoCheckboxDone]}
      onPress={() => onToggle(item.id)}
    >
      {item.completed && <Text style={styles.checkmark}>✓</Text>}
    </TouchableOpacity>
    <Text
      style={[styles.todoText, item.completed && styles.todoTextDone]}
      numberOfLines={1}
    >
      {item.text}
    </Text>
    <TouchableOpacity onPress={() => onStar(item.id)}>
      <Text style={[styles.starIcon, item.starred && styles.starIconActive]}>
        {item.starred ? "⭐" : "☆"}
      </Text>
    </TouchableOpacity>
  </View>
);

// ── TodoList (home preview — tapping navigates to full screen) ────────────────
interface TodoListProps {
  onOpen: () => void;
}

const TodoList: React.FC<TodoListProps> = ({ onOpen }) => {
  const [todos, setTodos] = useState<TodoItem[]>(INITIAL_TODOS);

  const toggle = (id: string): void =>
    setTodos((prev: TodoItem[]) =>
      prev.map((t: TodoItem) => (t.id === id ? { ...t, completed: !t.completed } : t))
    );

  const star = (id: string): void =>
    setTodos((prev: TodoItem[]) =>
      prev.map((t: TodoItem) => (t.id === id ? { ...t, starred: !t.starred } : t))
    );

  return (
    <View style={styles.todoCard}>
      <TouchableOpacity style={styles.todoHeader} onPress={onOpen} activeOpacity={0.8}>
        <Text style={styles.todoTitle}>To-Do List</Text>
        <View style={styles.todoIconBtn}>
          <Text style={styles.todoHeaderIcon}>☑️</Text>
        </View>
      </TouchableOpacity>
      <View style={styles.todoBody}>
        {todos.map((item: TodoItem) => (
          <TodoRow key={item.id} item={item} onToggle={toggle} onStar={star} />
        ))}
        {/* See all button */}
        <TouchableOpacity style={styles.seeAllBtn} onPress={onOpen}>
          <Text style={styles.seeAllText}>See full list →</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

// ── BottomNav ──────────────────────────────────────────────────────────────────
type NavTab = "Home" | "Journal" | "Add" | "Stats" | "Profile";

interface NavTabItem {
  id: NavTab;
  icon: string;
}

interface BottomNavProps {
  onJournal?: () => void;
  onProfile?: () => void;
  onTodo?: () => void;
}

const BottomNav: React.FC<BottomNavProps> = ({ onJournal, onProfile, onTodo }) => {
  const [active, setActive] = useState<NavTab>("Home");

  const tabs: NavTabItem[] = [
    { id: "Home",    icon: "🏠" },
    { id: "Journal", icon: "📓" },
    { id: "Add",     icon: "➕" },
    { id: "Stats",   icon: "📝" },
    { id: "Profile", icon: "👤" },
  ];

  return (
    <View style={styles.bottomNav}>
      {tabs.map((tab: NavTabItem) =>
        tab.id === "Add" ? (
          <TouchableOpacity
            key={tab.id}
            style={styles.addButton}
            onPress={() => setActive(tab.id)}
          >
            <Text style={styles.addButtonIcon}>＋</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            key={tab.id}
            style={styles.navTab}
            onPress={() => {
              setActive(tab.id);
              if (tab.id === "Journal" && onJournal) onJournal();
              if (tab.id === "Stats"   && onTodo)    onTodo();
              if (tab.id === "Profile" && onProfile) onProfile();
            }}
          >
            <Text style={styles.navIcon}>{tab.icon}</Text>
            <Text style={[styles.navLabel, active === tab.id && styles.navLabelActive]}>
              {tab.id === "Stats" ? "Tasks" : tab.id}
            </Text>
          </TouchableOpacity>
        )
      )}
    </View>
  );
};

// ── HomeScreen ─────────────────────────────────────────────────────────────────
const DEFAULT_PROFILE: UserProfile = {
  fullName:    "User's Name",
  email:       "user@example.com",
  homeAddress: "123 Main Street, Colombo, Sri Lanka",
  birthday:    "26/05/2000",
  gender:      "Male",
};

const HomeScreen: React.FC = () => {
  const [showTodo,    setShowTodo]    = useState<boolean>(false);
  const [showJournal, setShowJournal] = useState<boolean>(false);
  const [showProfile, setShowProfile] = useState<boolean>(false);
  const [profile,     setProfile]     = useState<UserProfile>(DEFAULT_PROFILE);

  if (showTodo) {
    return <TodoListScreen onBack={() => setShowTodo(false)} />;
  }

  if (showJournal) {
    return <JournalScreen onBack={() => setShowJournal(false)} />;
  }

  if (showProfile) {
    return (
      <ProfileScreen
        profile={profile}
        onSave={(p) => { setProfile(p); setShowProfile(false); }}
        onBack={() => setShowProfile(false)}
      />
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="dark-content" backgroundColor="#F0F2FF" />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <TopBar />
        <Greeting userName={profile.fullName} />

        <View style={styles.mainCard}>
          <View style={styles.actionsRow}>
            <ActionButton icon="😊" label="Mood"   bgColor="#D6F5E3" />
            <ActionButton icon="💬" label="Talk"   bgColor="#D6EEFF" />
            <ActionButton icon="🎙️" label="Voice"  bgColor="#E5DDFF" />
            <ActionButton icon="🎤" label="Record" bgColor="#FF6B8A" active />
          </View>
          <TodayEntry />
        </View>

        <View style={styles.panelsRow}>
          <MoodHistory />
          <TodoList onOpen={() => setShowTodo(true)} />
        </View>
      </ScrollView>

      <BottomNav onJournal={() => setShowJournal(true)} onProfile={() => setShowProfile(true)} onTodo={() => setShowTodo(true)} />
    </SafeAreaView>
  );
};

export default HomeScreen;

// ── Styles ─────────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#EEF0FA" },
  scroll: { flex: 1 },
  scrollContent: {
    paddingHorizontal: 18,
    paddingTop:50,
    paddingBottom: 24,
    gap: 16,
  },

  // Top bar
  topBar: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  dateCard: {
    flexDirection: "row", alignItems: "center",
    backgroundColor: "#fff", borderRadius: 16,
    paddingHorizontal: 12, paddingVertical: 8, gap: 8,
    shadowColor: "#8B8FF8", shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08, shadowRadius: 6, elevation: 2,
  },
  calendarIcon: { fontSize: 20 },
  dateText: { fontSize: 14, fontWeight: "700", color: "#1A1A2E" },
  dayText: { fontSize: 11, color: "#9090A8" },
  timeCard: {
    flexDirection: "row", alignItems: "center",
    backgroundColor: "#fff", borderRadius: 16,
    paddingHorizontal: 12, paddingVertical: 8, gap: 6,
    shadowColor: "#8B8FF8", shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08, shadowRadius: 6, elevation: 2,
  },
  clockIcon: { fontSize: 16 },
  timeText: { fontSize: 14, fontWeight: "600", color: "#6C63FF" },

  // Greeting
  greetingRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 4 },
  greetingLine1: { fontSize: 26, fontWeight: "800", color: "#1A1A2E", letterSpacing: -0.5 },
  greetingNameRow: { flexDirection: "row", alignItems: "center" },
  greetingName: { fontSize: 26, fontWeight: "800", color: "#7B5EA7" },
  waveEmoji: { fontSize: 22 },
  sunEmoji: { fontSize: 52 },

  // Main card
  mainCard: {
    backgroundColor: "#fff", borderRadius: 24, padding: 16, gap: 14,
    shadowColor: "#6C63FF", shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08, shadowRadius: 12, elevation: 3,
  },

  // Action buttons
  actionsRow: { flexDirection: "row", justifyContent: "space-around" },
  actionButtonWrap: { alignItems: "center", gap: 6 },
  actionCircle: { width: 64, height: 64, borderRadius: 32, alignItems: "center", justifyContent: "center" },
  actionCircleActive: {
    shadowColor: "#FF6B8A", shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4, shadowRadius: 10, elevation: 6,
  },
  actionIcon: { fontSize: 28 },
  actionLabel: { fontSize: 12, color: "#6B6B80", fontWeight: "500" },
  actionLabelActive: { fontWeight: "700", color: "#1A1A2E" },

  // Entry
  entryCard: { gap: 8 },
  entryHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  entryTitle: { fontSize: 17, fontWeight: "700", color: "#1A1A2E" },
  editBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: "#EDE8FF", alignItems: "center", justifyContent: "center" },
  editIcon: { fontSize: 16 },
  entryInput: { fontSize: 14, color: "#4A4A5A", minHeight: 40, textAlignVertical: "top" },
  entryLines: { gap: 10, marginTop: 4 },
  entryLine: { height: 1, backgroundColor: "#ECECF4", borderRadius: 1 },

  // Bottom panels
  panelsRow: { flexDirection: "row", gap: 12, alignItems: "flex-start" },

  // Mood history
  moodCard: {
    flex: 1, backgroundColor: "#fff", borderRadius: 20, padding: 14, gap: 10,
    shadowColor: "#4CD964", shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08, shadowRadius: 8, elevation: 2,
  },
  moodCardHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  moodCardTitle: { fontSize: 15, fontWeight: "700", color: "#1A1A2E" },
  trendIcon: { fontSize: 18 },
  moodRow: {
    flexDirection: "row", alignItems: "center",
    backgroundColor: "#F8F8FC", borderRadius: 14, padding: 8, gap: 8,
  },
  moodEmojiCircle: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  moodEmoji: { fontSize: 22 },
  moodDateWrap: { flex: 1 },
  moodDayName: { fontSize: 13, fontWeight: "700", color: "#1A1A2E" },
  moodDayNum:  { fontSize: 11, color: "#9090A8" },
  moodDot: { width: 8, height: 8, borderRadius: 4 },

  // Todo
  todoCard: {
    flex: 1, borderRadius: 20, overflow: "hidden",
    shadowColor: "#7B5EA7", shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12, shadowRadius: 8, elevation: 3,
  },
  todoHeader: {
    flexDirection: "row", justifyContent: "space-between", alignItems: "center",
    paddingHorizontal: 14, paddingVertical: 12, backgroundColor: "#7B5EA7",
  },
  todoTitle: { fontSize: 15, fontWeight: "700", color: "#fff" },
  todoIconBtn: {
    width: 30, height: 30, borderRadius: 8,
    backgroundColor: "rgba(255,255,255,0.2)", alignItems: "center", justifyContent: "center",
  },
  todoHeaderIcon: { fontSize: 16 },
  todoBody: { backgroundColor: "#fff", paddingHorizontal: 10, paddingVertical: 6, gap: 2 },
  todoRow: { flexDirection: "row", alignItems: "center", paddingVertical: 7, gap: 8 },
  todoCheckbox: { width: 20, height: 20, borderRadius: 5, borderWidth: 2, borderColor: "#D0D0DC", alignItems: "center", justifyContent: "center" },
  todoCheckboxDone: { backgroundColor: "#7B5EA7", borderColor: "#7B5EA7" },
  checkmark: { color: "#fff", fontSize: 12, fontWeight: "700" },
  todoText: { flex: 1, fontSize: 13, color: "#3A3A4A", fontWeight: "500" },
  todoTextDone: { textDecorationLine: "line-through", color: "#ADADBE" },
  starIcon: { fontSize: 16, color: "#D0D0DC" },
  starIconActive: { color: "#FFD700" },

  // Bottom nav
  bottomNav: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-around",
    backgroundColor: "#fff", paddingVertical: 10, paddingBottom: 14,
    borderTopLeftRadius: 24, borderTopRightRadius: 24,
    shadowColor: "#6C63FF", shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.08, shadowRadius: 12, elevation: 10,
  },
  navTab: { alignItems: "center", gap: 2 },
  navIcon: { fontSize: 22 },
  navLabel: { fontSize: 11, color: "#ADADBE", fontWeight: "500" },
  navLabelActive: { color: "#7B5EA7", fontWeight: "700" },
  addButton: {
    width: 56, height: 56, borderRadius: 28, backgroundColor: "#7B5EA7",
    alignItems: "center", justifyContent: "center", marginBottom: 16,
    shadowColor: "#7B5EA7", shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4, shadowRadius: 12, elevation: 8,
  },
  addButtonIcon: { fontSize: 28, color: "#fff", fontWeight: "300" },
  seeAllBtn: { alignItems: "center", paddingVertical: 8 },
  seeAllText: { fontSize: 12, color: "#7B5EA7", fontWeight: "700" },
});
