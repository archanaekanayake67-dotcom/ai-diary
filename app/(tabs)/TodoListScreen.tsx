// TodoListScreen.tsx
// UI redesigned with glassmorphism / frosted-glass theme.
// All original logic (add, toggle, delete, modal) is unchanged.

import { LinearGradient } from "expo-linear-gradient";
import React, { useState } from "react";
import {
  Alert,
  Image,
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
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAppContext } from "./context/AppContext";
import { useTheme } from "./context/ThemeContext";

// ── Real-time clock (unchanged) ───────────────────────────────────────────────
const DAY_NAMES = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];

const useRealTimeClock = () => {
  const [now, setNow] = React.useState<Date>(new Date());
  React.useEffect(() => { const t = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(t); }, []);
  const d = now.getDate().toString().padStart(2,"0");
  const m = (now.getMonth()+1).toString().padStart(2,"0");
  const y = now.getFullYear();
  const dayName = DAY_NAMES[now.getDay()];
  const h24 = now.getHours(); const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  const min = now.getMinutes().toString().padStart(2,"0");
  const ampm = h24 < 12 ? "AM" : "PM";
  return { dateStr: `${d} / ${m} / ${y}`, dayName, timeStr: `${h12}:${min} ${ampm}` };
};

interface TodoListScreenProps { onBack?: () => void; }

const TodoListScreen: React.FC<TodoListScreenProps> = ({ onBack }) => {
  const { dateStr, dayName, timeStr } = useRealTimeClock();
  const { todos, addTodo, toggleTodo, deleteTodo } = useAppContext();
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();

  const [modalVisible, setModalVisible] = useState(false);
  const [newTask, setNewTask]           = useState("");
  const [newSubTask, setNewSubTask]     = useState("");

  const confirmDeleteTodo = (id: string) => {
    Alert.alert("Delete Task", "Are you sure you want to remove this task?", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => deleteTodo(id) },
    ]);
  };

  const handleAddTodo = () => {
    if (!newTask.trim()) return;
    addTodo({ id: Date.now().toString(), text: newTask.trim(), subText: newSubTask.trim() || undefined, completed: false });
    setNewTask(""); setNewSubTask(""); setModalVisible(false);
  };

  const allSelected = todos.length > 0 && todos.every(t => t.completed);

  const handleSelectAll = () => {
    const shouldSelectAll = !allSelected;
    todos.forEach(t => { if (t.completed !== shouldSelectAll) toggleTodo(t.id); });
  };

  const handleDeleteCompleted = () => {
    const completedTasks = todos.filter(t => t.completed);
    if (completedTasks.length === 0) return;
    Alert.alert(
      "Delete Completed",
      `Remove ${completedTasks.length} completed task${completedTasks.length > 1 ? "s" : ""}?`,
      [
        { text: "Cancel", style: "cancel" },
        { text: "Delete", style: "destructive", onPress: () => completedTasks.forEach(t => deleteTodo(t.id)) },
      ]
    );
  };

  const completedCount = todos.filter(t => t.completed).length;
  const progress = todos.length ? (completedCount / todos.length) * 100 : 0;
  const [g0, g1, g2] = theme.wallpaper.gradient;
  const customUri = theme.wallpaper.customUri;

  return (
    <View style={{ flex: 1 }}>
      {customUri ? (
        <>
          <Image source={{ uri: customUri }} style={StyleSheet.absoluteFill} resizeMode="cover" />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: theme.isDark ? "rgba(0,0,0,0.40)" : "rgba(255,255,255,0.18)" }]} />
        </>
      ) : (
        <LinearGradient colors={[g0, g1, g2]} style={StyleSheet.absoluteFill} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} />
      )}

      <SafeAreaView style={styles.safe}>
        <StatusBar barStyle={theme.isDark ? "light-content" : "dark-content"} backgroundColor="transparent" translucent />

        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity style={[styles.iconBtn, { backgroundColor: theme.glass, borderColor: theme.glassBorder }]} onPress={onBack}>
            <Text style={[styles.iconBtnText, { color: theme.accent }]}>←</Text>
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: theme.textPrimary }]}>My Tasks</Text>
          <TouchableOpacity
            style={[styles.iconBtn, {
              backgroundColor: allSelected ? theme.accent : theme.glass,
              borderColor: allSelected ? theme.accent : theme.glassBorder,
            }]}
            onPress={handleSelectAll}
            activeOpacity={0.75}
          >
            <Text style={[styles.iconBtnText, { color: allSelected ? "#fff" : theme.accent }]}>✅</Text>
          </TouchableOpacity>
        </View>

        {/* Date / Time */}
        <View style={styles.dateTimeRow}>
          <View style={[styles.dateCard, { backgroundColor: theme.glass, borderColor: theme.glassBorder }]}>
            <Text style={styles.dateIcon}>📅</Text>
            <View>
              <Text style={[styles.dateText, { color: theme.textPrimary }]}>{dateStr}</Text>
              <Text style={[styles.dayText, { color: theme.accent }]}>{dayName}</Text>
            </View>
          </View>
          <View style={[styles.timeCard, { backgroundColor: theme.glass, borderColor: theme.glassBorder }]}>
            <Text style={styles.weatherIcon}>⛅</Text>
            <Text style={[styles.timeText, { color: theme.textPrimary }]}>{timeStr}</Text>
          </View>
        </View>

        {/* Progress */}
        <View style={styles.progressWrap}>
          <View style={[styles.progressBg, { backgroundColor: theme.glassDeep }]}>
            <LinearGradient
              colors={[theme.accent, theme.accent + "99"]}
              style={[styles.progressFill, { width: `${progress}%` }]}
              start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
            />
          </View>
          <Text style={[styles.progressLabel, { color: theme.accent }]}>{completedCount}/{todos.length} done</Text>
        </View>

        {/* Task list */}
        <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          <View style={[styles.listCard, { backgroundColor: theme.cardBg, borderColor: theme.glassBorder }]}>
            {todos.map((item, index) => (
              <View key={item.id}>
                <TouchableOpacity
                  style={styles.todoRow}
                  onPress={() => toggleTodo(item.id)}
                  onLongPress={() => confirmDeleteTodo(item.id)}
                  activeOpacity={0.7}
                >
                  <View style={[styles.checkbox, { borderColor: theme.inputBorder },
                    item.completed && { backgroundColor: theme.accent, borderColor: theme.accent }]}>
                    {item.completed && <Text style={styles.checkmark}>✓</Text>}
                  </View>
                  <View style={styles.todoTextWrap}>
                    <Text style={[styles.todoText, { color: theme.textPrimary }, item.completed && styles.todoTextDone]}>{item.text}</Text>
                    {item.subText && <Text style={[styles.todoSubText, { color: theme.textMuted }, item.completed && styles.todoTextDone]}>{item.subText}</Text>}
                  </View>
                  <TouchableOpacity
                    style={[styles.deleteBtn, { backgroundColor: theme.glassDeep }]}
                    onPress={() => confirmDeleteTodo(item.id)}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Text style={styles.deleteBtnText}>✕</Text>
                  </TouchableOpacity>
                </TouchableOpacity>
                {index < todos.length - 1 && <View style={[styles.divider, { backgroundColor: theme.divider }]} />}
              </View>
            ))}

            {todos.length === 0 && (
              <View style={styles.emptyState}>
                <Text style={styles.emptyEmoji}>🎉</Text>
                <Text style={[styles.emptyText, { color: theme.textPrimary }]}>All clear!</Text>
                <Text style={[styles.emptySubText, { color: theme.textMuted }]}>Tap + to add a new task</Text>
              </View>
            )}
          </View>

          {/* Spacer so content doesn't hide under the floating bar */}
          <View style={{ height: 110 }} />
        </ScrollView>

        {/* ── Floating bottom bar ── */}
        <View style={[styles.floatBarOuter, { paddingBottom: Math.max(insets.bottom, 12) }]} pointerEvents="box-none">
          <View style={[
            styles.floatBar,
            { backgroundColor: theme.navBg, borderColor: theme.glassBorder,
              shadowColor: theme.isDark ? "#000" : theme.accent },
          ]}>
            {/* Back button */}
            <TouchableOpacity style={styles.floatBackBtn} onPress={onBack} activeOpacity={0.7}>
              <View style={[styles.floatBackCircle, { backgroundColor: theme.glassDeep }]}>
                <Text style={[styles.floatBackIcon, { color: theme.textPrimary }]}>←</Text>
              </View>
              <Text style={[styles.floatBackText, { color: theme.textSecondary }]}>Back</Text>
            </TouchableOpacity>

            {/* Centre FAB — floats above the pill */}
            <View style={styles.floatFabWrap}>
              <TouchableOpacity
                style={[styles.floatFab, { backgroundColor: theme.accent, shadowColor: theme.accent }]}
                onPress={() => setModalVisible(true)}
                activeOpacity={0.85}
              >
                <Text style={styles.floatFabIcon}>＋</Text>
              </TouchableOpacity>
            </View>

            {/* Delete selected OR count badge */}
            <View style={styles.floatBadgeWrap}>
              {completedCount > 0 ? (
                <TouchableOpacity
                  style={[styles.deleteSelectedBtn, { backgroundColor: "#FF3B5C" }]}
                  onPress={handleDeleteCompleted}
                  activeOpacity={0.8}
                >
                  <Text style={styles.deleteSelectedIcon}>🗑</Text>
                  <Text style={styles.deleteSelectedText}>Delete ({completedCount})</Text>
                </TouchableOpacity>
              ) : (
                <>
                  <View style={[styles.floatBadge, { backgroundColor: theme.glassDeep }]}>
                    <Text style={[styles.floatBadgeNum, { color: theme.accent }]}>{completedCount}</Text>
                    <Text style={[styles.floatBadgeSep, { color: theme.textMuted }]}>/</Text>
                    <Text style={[styles.floatBadgeTotal, { color: theme.textMuted }]}>{todos.length}</Text>
                  </View>
                  <Text style={[styles.floatBadgeLabel, { color: theme.textMuted }]}>done</Text>
                </>
              )}
            </View>
          </View>
        </View>

        {/* Add Task Modal */}
        <Modal visible={modalVisible} transparent animationType="slide" onRequestClose={() => setModalVisible(false)}>
          <KeyboardAvoidingView style={styles.modalOverlay} behavior={Platform.OS === "ios" ? "padding" : "height"}>
            <View style={[styles.modalCard, { backgroundColor: theme.cardBg }]}>
              <View style={[styles.handle, { backgroundColor: theme.divider }]} />
              <Text style={[styles.modalTitle, { color: theme.textPrimary }]}>Add New Task</Text>
              <TextInput
                style={[styles.modalInput, { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textPrimary }]}
                placeholder="Task name *"
                placeholderTextColor={theme.textMuted}
                value={newTask}
                onChangeText={setNewTask}
                autoFocus
              />
              <TextInput
                style={[styles.modalInput, { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textPrimary }]}
                placeholder="Note / sub-text (optional)"
                placeholderTextColor={theme.textMuted}
                value={newSubTask}
                onChangeText={setNewSubTask}
              />
              <View style={styles.modalActions}>
                <TouchableOpacity
                  style={[styles.modalCancelBtn, { backgroundColor: theme.glassDeep }]}
                  onPress={() => { setModalVisible(false); setNewTask(""); setNewSubTask(""); }}
                >
                  <Text style={[styles.modalCancelText, { color: theme.accent }]}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.modalAddBtn, { backgroundColor: theme.accent }, !newTask.trim() && { opacity: 0.45 }]}
                  onPress={handleAddTodo}
                  disabled={!newTask.trim()}
                >
                  <Text style={styles.modalAddText}>Add Task</Text>
                </TouchableOpacity>
              </View>
            </View>
          </KeyboardAvoidingView>
        </Modal>
      </SafeAreaView>
    </View>
  );
};

export default TodoListScreen;

// ── Styles ────────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  safe: { flex: 1 },

  header: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: 18, paddingVertical: 14, paddingTop: 52,
  },
  iconBtn: { width: 44, height: 44, borderRadius: 14, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  iconBtnText: { fontSize: 18, fontWeight: "700" },
  headerTitle: { fontSize: 20, fontWeight: "900", letterSpacing: 0.5 },

  dateTimeRow: { flexDirection: "row", paddingHorizontal: 18, marginBottom: 12, gap: 12 },
  dateCard: { flexDirection: "row", alignItems: "center", borderRadius: 16, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 10, gap: 10, flex: 1 },
  dateIcon: { fontSize: 24 },
  dateText: { fontSize: 14, fontWeight: "700" },
  dayText:  { fontSize: 12 },
  timeCard: { flexDirection: "row", alignItems: "center", borderRadius: 16, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 10, gap: 8 },
  weatherIcon: { fontSize: 22 },
  timeText: { fontSize: 14, fontWeight: "700" },

  progressWrap:  { flexDirection: "row", alignItems: "center", paddingHorizontal: 18, marginBottom: 12, gap: 10 },
  progressBg:    { flex: 1, height: 8, borderRadius: 4, overflow: "hidden" },
  progressFill:  { height: 8, borderRadius: 4 },
  progressLabel: { fontSize: 12, fontWeight: "700", minWidth: 60, textAlign: "right" },

  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: 18, paddingBottom: 20 },

  listCard: { borderRadius: 22, paddingVertical: 6, borderWidth: 1, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.08, shadowRadius: 12, elevation: 0 },

  todoRow: { flexDirection: "row", alignItems: "center", paddingHorizontal: 18, paddingVertical: 14, gap: 14 },
  checkbox: { width: 24, height: 24, borderRadius: 7, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  checkmark: { color: "#fff", fontSize: 13, fontWeight: "900" },
  todoTextWrap: { flex: 1 },
  todoText: { fontSize: 15, fontWeight: "500" },
  todoSubText: { fontSize: 12, marginTop: 2 },
  todoTextDone: { textDecorationLine: "line-through", opacity: 0.5 },
  deleteBtn: { width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  deleteBtnText: { fontSize: 11, color: "#FF3B5C", fontWeight: "700" },
  divider: { height: 1, marginLeft: 56 },

  emptyState: { alignItems: "center", paddingVertical: 40, gap: 8 },
  emptyEmoji: { fontSize: 48 },
  emptyText: { fontSize: 18, fontWeight: "700" },
  emptySubText: { fontSize: 14 },

  // Floating bottom bar
  floatBarOuter: {
    position: "absolute", bottom: 0, left: 0, right: 0,
    alignItems: "center",
    // paddingBottom is set dynamically from useSafeAreaInsets (matches index.tsx)
  },
  floatBar: {
    flexDirection: "row", alignItems: "center",
    width: "88%", borderRadius: 36, borderWidth: 1,
    paddingVertical: 10, paddingHorizontal: 8,
    shadowOffset: { width: 0, height: 12 }, shadowOpacity: 0.22, shadowRadius: 24, elevation: 16,
  },
  floatBackBtn:    { flexDirection: "row", alignItems: "center", gap: 8, flex: 1 },
  floatBackCircle: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  floatBackIcon:   { fontSize: 18, fontWeight: "700" },
  floatBackText:   { fontSize: 14, fontWeight: "600" },
  floatFabWrap:    { alignItems: "center", justifyContent: "center", width: 64 },
  floatFab: {
    width: 52, height: 52, borderRadius: 26,
    alignItems: "center", justifyContent: "center",
    marginTop: -7,
    shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.45, shadowRadius: 16, elevation: 14,
  },
  floatFabIcon: { fontSize: 28, color: "#fff", lineHeight: 30 },
  floatBadgeWrap:  { flex: 1, alignItems: "flex-end" },
  floatBadge:      { flexDirection: "row", alignItems: "baseline", gap: 2, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 4 },
  floatBadgeNum:   { fontSize: 16, fontWeight: "800" },
  floatBadgeSep:   { fontSize: 13 },
  floatBadgeTotal: { fontSize: 14, fontWeight: "500" },
  floatBadgeLabel: { fontSize: 10, fontWeight: "600", marginTop: 2 },
  deleteSelectedBtn: { flexDirection: "row", alignItems: "center", gap: 5, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 8 },
  deleteSelectedIcon: { fontSize: 14 },
  deleteSelectedText: { fontSize: 13, fontWeight: "700", color: "#fff" },

  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "flex-end" },
  modalCard: { borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 28, gap: 14 },
  handle: { width: 40, height: 4, borderRadius: 2, alignSelf: "center" },
  modalTitle: { fontSize: 20, fontWeight: "800", marginBottom: 4 },
  modalInput: { borderRadius: 14, paddingHorizontal: 16, paddingVertical: 13, fontSize: 15, borderWidth: 1.5 },
  modalActions: { flexDirection: "row", gap: 12, marginTop: 4 },
  modalCancelBtn: { flex: 1, paddingVertical: 14, borderRadius: 14, alignItems: "center" },
  modalCancelText: { fontSize: 15, fontWeight: "700" },
  modalAddBtn: { flex: 1, paddingVertical: 14, borderRadius: 14, alignItems: "center" },
  modalAddText: { fontSize: 15, fontWeight: "700", color: "#fff" },
});
