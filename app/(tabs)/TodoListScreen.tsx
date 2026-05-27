import React, { useState } from "react";
import {
  Alert,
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
  View,
} from "react-native";

// ── Types ──────────────────────────────────────────────────────────────────────
interface TodoItem {
  id: string;
  text: string;
  subText?: string;
  completed: boolean;
}

// ── Real-time clock (reused from HomeScreen) ───────────────────────────────────
const DAY_NAMES   = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
const MONTH_NAMES = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

const useRealTimeClock = () => {
  const [now, setNow] = React.useState<Date>(new Date());
  React.useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const d = now.getDate().toString().padStart(2, "0");
  const m = (now.getMonth() + 1).toString().padStart(2, "0");
  const y = now.getFullYear();
  const dayName = DAY_NAMES[now.getDay()];
  const h24 = now.getHours();
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  const min = now.getMinutes().toString().padStart(2, "0");
  const ampm = h24 < 12 ? "AM" : "PM";

  return { dateStr: `${d} / ${m} / ${y}`, dayName, timeStr: `${h12}:${min} ${ampm}` };
};

// ── Initial tasks ──────────────────────────────────────────────────────────────
const INITIAL_TODOS: TodoItem[] = [
  { id: "1", text: "Call Galagedara bank", subText: "(Sri Lanka)", completed: true  },
  { id: "2", text: "Plan Parahera transport",                        completed: true  },
  { id: "3", text: "Exercise",                                       completed: false },
  { id: "4", text: "Plan week's goals",                              completed: false },
  { id: "5", text: "Buy local spices",                               completed: false },
  { id: "6", text: "Book safari tour",                               completed: false },
  { id: "7", text: "Email travel agent",                             completed: false },
  { id: "8", text: "Learn basic Sinhalese",                          completed: false },
  { id: "9", text: "Pack travel essentials",                         completed: false },
  { id: "10", text: "Confirm flight details",                        completed: false },
  { id: "11", text: "Review budget for trip",                        completed: false },
  { id: "12", text: "Charge all devices",                            completed: false },
  { id: "13", text: "Back up travel documents",                      completed: false },
];

// ── Props ──────────────────────────────────────────────────────────────────────
interface TodoListScreenProps {
  onBack?: () => void;
}

// ── Main Screen ────────────────────────────────────────────────────────────────
const TodoListScreen: React.FC<TodoListScreenProps> = ({ onBack }) => {
  const { dateStr, dayName, timeStr } = useRealTimeClock();
  const [todos, setTodos] = useState<TodoItem[]>(INITIAL_TODOS);
  const [modalVisible, setModalVisible] = useState<boolean>(false);
  const [newTask, setNewTask] = useState<string>("");
  const [newSubTask, setNewSubTask] = useState<string>("");

  // Toggle completion
  const toggleTodo = (id: string): void => {
    setTodos((prev) =>
      prev.map((t) => (t.id === id ? { ...t, completed: !t.completed } : t))
    );
  };

  // Delete task
  const deleteTodo = (id: string): void => {
    Alert.alert("Delete Task", "Are you sure you want to remove this task?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => setTodos((prev) => prev.filter((t) => t.id !== id)),
      },
    ]);
  };

  // Add task
  const addTodo = (): void => {
    if (!newTask.trim()) return;
    const item: TodoItem = {
      id: Date.now().toString(),
      text: newTask.trim(),
      subText: newSubTask.trim() || undefined,
      completed: false,
    };
    setTodos((prev) => [...prev, item]);
    setNewTask("");
    setNewSubTask("");
    setModalVisible(false);
  };

  const completedCount = todos.filter((t) => t.completed).length;

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="dark-content" backgroundColor="#EEF0FA" />

      {/* ── Header ── */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.iconBtn} onPress={onBack}>
          <Text style={styles.iconBtnText}>←</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>FULL TO-DO LIST</Text>
        <TouchableOpacity style={styles.iconBtn}>
          <Text style={styles.iconBtnText}>☰</Text>
        </TouchableOpacity>
      </View>

      {/* ── Date / Time bar ── */}
      <View style={styles.dateTimeRow}>
        <View style={styles.dateCard}>
          <Text style={styles.dateIcon}>📅</Text>
          <View>
            <Text style={styles.dateText}>{dateStr}</Text>
            <Text style={styles.dayText}>{dayName}</Text>
          </View>
        </View>
        <View style={styles.timeCard}>
          <Text style={styles.weatherIcon}>⛅</Text>
          <Text style={styles.timeText}>{timeStr}</Text>
        </View>
      </View>

      {/* ── Progress bar ── */}
      <View style={styles.progressWrap}>
        <View style={styles.progressBg}>
          <View
            style={[
              styles.progressFill,
              { width: `${todos.length ? (completedCount / todos.length) * 100 : 0}%` },
            ]}
          />
        </View>
        <Text style={styles.progressLabel}>
          {completedCount}/{todos.length} done
        </Text>
      </View>

      {/* ── Task list ── */}
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.listCard}>
          {todos.map((item, index) => (
            <View key={item.id}>
              <TouchableOpacity
                style={styles.todoRow}
                onPress={() => toggleTodo(item.id)}
                onLongPress={() => deleteTodo(item.id)}
                activeOpacity={0.7}
              >
                {/* Checkbox */}
                <View style={[styles.checkbox, item.completed && styles.checkboxDone]}>
                  {item.completed && <Text style={styles.checkmark}>✓</Text>}
                </View>

                {/* Text */}
                <View style={styles.todoTextWrap}>
                  <Text style={[styles.todoText, item.completed && styles.todoTextDone]}>
                    {item.text}
                  </Text>
                  {item.subText ? (
                    <Text style={[styles.todoSubText, item.completed && styles.todoTextDone]}>
                      {item.subText}
                    </Text>
                  ) : null}
                </View>

                {/* Delete button */}
                <TouchableOpacity
                  style={styles.deleteBtn}
                  onPress={() => deleteTodo(item.id)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Text style={styles.deleteBtnText}>✕</Text>
                </TouchableOpacity>
              </TouchableOpacity>

              {/* Divider (skip last) */}
              {index < todos.length - 1 && <View style={styles.divider} />}
            </View>
          ))}

          {/* Empty state */}
          {todos.length === 0 && (
            <View style={styles.emptyState}>
              <Text style={styles.emptyEmoji}>🎉</Text>
              <Text style={styles.emptyText}>All tasks done!</Text>
              <Text style={styles.emptySubText}>Tap + to add a new task</Text>
            </View>
          )}
        </View>
      </ScrollView>

      {/* ── Bottom bar ── */}
      <View style={styles.bottomBar}>
        <TouchableOpacity style={styles.backBtn} onPress={onBack}>
          <Text style={styles.backBtnIcon}>←</Text>
          <Text style={styles.backBtnText}>Back</Text>
        </TouchableOpacity>

        {/* FAB */}
        <TouchableOpacity
          style={styles.fab}
          onPress={() => setModalVisible(true)}
          activeOpacity={0.85}
        >
          <Text style={styles.fabIcon}>＋</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.iconBtn}>
          <Text style={styles.iconBtnText}>📋</Text>
        </TouchableOpacity>
      </View>

      {/* ── Add Task Modal ── */}
      <Modal
        visible={modalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setModalVisible(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Add New Task</Text>

            <TextInput
              style={styles.modalInput}
              placeholder="Task name *"
              placeholderTextColor="#ADADBE"
              value={newTask}
              onChangeText={setNewTask}
              autoFocus
            />
            <TextInput
              style={styles.modalInput}
              placeholder="Note / sub-text (optional)"
              placeholderTextColor="#ADADBE"
              value={newSubTask}
              onChangeText={setNewSubTask}
            />

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => {
                  setModalVisible(false);
                  setNewTask("");
                  setNewSubTask("");
                }}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalAddBtn, !newTask.trim() && styles.modalAddBtnDisabled]}
                onPress={addTodo}
                disabled={!newTask.trim()}
              >
                <Text style={styles.modalAddText}>Add Task</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
};

export default TodoListScreen;

// ── Styles ─────────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#EEF0FA" },

  // Header
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingVertical: 14,
    paddingTop: 50,
  },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#6C63FF",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 2,
  },
  iconBtnText: { fontSize: 18, color: "#6C63FF", fontWeight: "700" },
  headerTitle: {
    fontSize: 20,
    fontWeight: "900",
    color: "#1A1A2E",
    letterSpacing: 1,
  },

  // Date / Time
  dateTimeRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    marginBottom: 12,
    gap: 12,
  },
  dateCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 10,
    flex: 1,
    shadowColor: "#8B8FF8",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 2,
  },
  dateIcon: { fontSize: 26 },
  dateText: { fontSize: 15, fontWeight: "700", color: "#1A1A2E" },
  dayText: { fontSize: 12, color: "#7B5EA7" },
  timeCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 8,
    shadowColor: "#8B8FF8",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 2,
  },
  weatherIcon: { fontSize: 24 },
  timeText: { fontSize: 15, fontWeight: "700", color: "#1A1A2E" },

  // Progress
  progressWrap: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 18,
    marginBottom: 12,
    gap: 10,
  },
  progressBg: {
    flex: 1,
    height: 6,
    backgroundColor: "#DDD8F8",
    borderRadius: 3,
    overflow: "hidden",
  },
  progressFill: {
    height: 6,
    backgroundColor: "#7B5EA7",
    borderRadius: 3,
  },
  progressLabel: { fontSize: 12, color: "#7B5EA7", fontWeight: "700", minWidth: 60, textAlign: "right" },

  // List
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: 18, paddingBottom: 20 },
  listCard: {
    backgroundColor: "#fff",
    borderRadius: 24,
    paddingVertical: 6,
    shadowColor: "#6C63FF",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
  },
  todoRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 18,
    paddingVertical: 14,
    gap: 14,
  },
  checkbox: {
    width: 26,
    height: 26,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: "#C8C4E8",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#fff",
  },
  checkboxDone: {
    backgroundColor: "#4CD964",
    borderColor: "#4CD964",
  },
  checkmark: { color: "#fff", fontSize: 14, fontWeight: "900" },
  todoTextWrap: { flex: 1 },
  todoText: { fontSize: 15, color: "#1A1A2E", fontWeight: "500" },
  todoSubText: { fontSize: 12, color: "#9090A8", marginTop: 2 },
  todoTextDone: {
    textDecorationLine: "line-through",
    color: "#ADADBE",
  },
  deleteBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#FFF0F3",
    alignItems: "center",
    justifyContent: "center",
  },
  deleteBtnText: { fontSize: 11, color: "#FF3B5C", fontWeight: "700" },
  divider: { height: 1, backgroundColor: "#F0F0F8", marginLeft: 58 },

  // Empty
  emptyState: { alignItems: "center", paddingVertical: 40, gap: 8 },
  emptyEmoji: { fontSize: 48 },
  emptyText: { fontSize: 18, fontWeight: "700", color: "#1A1A2E" },
  emptySubText: { fontSize: 14, color: "#9090A8" },

  // Bottom bar
  bottomBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 24,
    paddingVertical: 12,
    paddingBottom: 20,
    backgroundColor: "#fff",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    shadowColor: "#6C63FF",
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 10,
  },
  backBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  backBtnIcon: { fontSize: 20, color: "#1A1A2E" },
  backBtnText: { fontSize: 16, fontWeight: "600", color: "#1A1A2E" },
  fab: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: "#7B5EA7",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
    shadowColor: "#7B5EA7",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 8,
  },
  fabIcon: { fontSize: 30, color: "#fff", fontWeight: "300" },

  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(26,26,46,0.4)",
    justifyContent: "flex-end",
  },
  modalCard: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 28,
    gap: 14,
  },
  modalTitle: { fontSize: 20, fontWeight: "800", color: "#1A1A2E", marginBottom: 4 },
  modalInput: {
    backgroundColor: "#F4F2FC",
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 13,
    fontSize: 15,
    color: "#1A1A2E",
    borderWidth: 1.5,
    borderColor: "#E0DBF8",
  },
  modalActions: { flexDirection: "row", gap: 12, marginTop: 4 },
  modalCancelBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: "#F4F2FC",
    alignItems: "center",
  },
  modalCancelText: { fontSize: 15, fontWeight: "700", color: "#7B5EA7" },
  modalAddBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: "#7B5EA7",
    alignItems: "center",
  },
  modalAddBtnDisabled: { backgroundColor: "#C8C4E8" },
  modalAddText: { fontSize: 15, fontWeight: "700", color: "#fff" },
});
