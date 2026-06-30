// CalendarScreen.tsx
// A full-featured calendar screen that:
//  - Uses the same wallpaper (gradient or custom photo) and theme tokens as every other screen
//  - Highlights days that have a journal entry (dot indicator)
//  - Highlights today with an accent ring
//  - Tapping any past/today day opens that day's JournalScreen
//  - Month navigation with ‹ / › arrows
//  - Weekly mood strip showing the emoji for each logged day

import { LinearGradient } from "expo-linear-gradient";
import React, { useMemo, useState } from "react";
import {
  Image,
  Modal,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAppContext } from "./context/AppContext";
import { useTheme } from "./context/ThemeContext";
import JournalScreen from "./JournalScreen";

// ── Helpers ───────────────────────────────────────────────────────────────────
const DAY_NAMES_SHORT  = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTH_NAMES_LONG = [
  "January","February","March","April","May","June",
  "July","August","September","October","November","December",
];
const MONTH_NAMES_SHORT = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

const toKey = (y: number, m: number, d: number) =>
  `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

const today = () => new Date();
const todayKey = () => {
  const t = today();
  return toKey(t.getFullYear(), t.getMonth(), t.getDate());
};

// Returns array of {date, key} for a given month grid (always 6 rows × 7 cols)
function buildGrid(year: number, month: number) {
  const firstDay = new Date(year, month, 1).getDay(); // 0=Sun
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const daysInPrev  = new Date(year, month, 0).getDate();

  const cells: { day: number; month: number; year: number; key: string; isCurrentMonth: boolean }[] = [];

  // Pad from previous month
  for (let i = firstDay - 1; i >= 0; i--) {
    const d = daysInPrev - i;
    const m = month === 0 ? 11 : month - 1;
    const y = month === 0 ? year - 1 : year;
    cells.push({ day: d, month: m, year: y, key: toKey(y, m, d), isCurrentMonth: false });
  }

  // Current month
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({ day: d, month, year, key: toKey(year, month, d), isCurrentMonth: true });
  }

  // Pad to complete 6 rows
  const remaining = 42 - cells.length;
  const nextMonth = month === 11 ? 0 : month + 1;
  const nextYear  = month === 11 ? year + 1 : year;
  for (let d = 1; d <= remaining; d++) {
    cells.push({ day: d, month: nextMonth, year: nextYear, key: toKey(nextYear, nextMonth, d), isCurrentMonth: false });
  }

  return cells;
}

// ── Background helper ─────────────────────────────────────────────────────────
const AppBackground: React.FC<{ isDark: boolean; wallpaper: any }> = ({ isDark, wallpaper }) => {
  if (wallpaper.customUri) {
    return (
      <>
        <Image source={{ uri: wallpaper.customUri }} style={StyleSheet.absoluteFill} resizeMode="cover" />
        <View style={[StyleSheet.absoluteFill, {
          backgroundColor: isDark ? "rgba(0,0,0,0.42)" : "rgba(255,255,255,0.18)",
        }]} />
      </>
    );
  }
  const [g0, g1, g2] = wallpaper.gradient;
  return (
    <LinearGradient colors={[g0, g1, g2]} style={StyleSheet.absoluteFill} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} />
  );
};

// ── Mood mini-strip (last 7 days) ─────────────────────────────────────────────
const MoodStrip: React.FC = () => {
  const { journalStore } = useAppContext();
  const { theme } = useTheme();

  const days = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(); d.setDate(d.getDate() - (6 - i));
      const key = toKey(d.getFullYear(), d.getMonth(), d.getDate());
      const entry = journalStore[key];
      return {
        key,
        dayLabel: DAY_NAMES_SHORT[d.getDay()],
        dayNum: d.getDate(),
        emoji: entry?.moodEmoji ?? null,
        color: entry?.moodColor ?? null,
        hasEntry: !!entry,
      };
    });
  }, [journalStore]);

  return (
    <View style={[strip.card, { backgroundColor: theme.glass, borderColor: theme.glassBorder }]}>
      <Text style={[strip.title, { color: theme.textPrimary }]}>This Week</Text>
      <View style={strip.row}>
        {days.map((d) => (
          <View key={d.key} style={strip.cell}>
            <Text style={[strip.dayName, { color: theme.textMuted }]}>{d.dayLabel}</Text>
            <View style={[
              strip.circle,
              { backgroundColor: d.hasEntry ? (d.color + "28") : theme.glassDeep,
                borderColor: d.key === todayKey() ? theme.accent : "transparent",
                borderWidth: d.key === todayKey() ? 2 : 0 },
            ]}>
              {d.emoji
                ? <Text style={strip.emoji}>{d.emoji}</Text>
                : <View style={[strip.dot, { backgroundColor: theme.divider }]} />
              }
            </View>
            <Text style={[strip.dayNum, { color: d.key === todayKey() ? theme.accent : theme.textMuted }]}>
              {d.dayNum}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
};

const strip = StyleSheet.create({
  card:    { borderRadius: 22, borderWidth: 1, padding: 16, gap: 10 },
  title:   { fontSize: 14, fontWeight: "800" },
  row:     { flexDirection: "row", justifyContent: "space-between" },
  cell:    { alignItems: "center", gap: 4, flex: 1 },
  dayName: { fontSize: 10, fontWeight: "600" },
  circle:  { width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center" },
  emoji:   { fontSize: 18 },
  dot:     { width: 6, height: 6, borderRadius: 3 },
  dayNum:  { fontSize: 10, fontWeight: "700" },
});

// ── Legend ────────────────────────────────────────────────────────────────────
const Legend: React.FC = () => {
  const { theme } = useTheme();
  const items = [
    { color: theme.accent, label: "Today" },
    { color: "#4CD964",    label: "Has entry" },
    { color: theme.textMuted, label: "No entry" },
  ];
  return (
    <View style={leg.row}>
      {items.map(({ color, label }) => (
        <View key={label} style={leg.item}>
          <View style={[leg.dot, { backgroundColor: color }]} />
          <Text style={[leg.label, { color: theme.textMuted }]}>{label}</Text>
        </View>
      ))}
    </View>
  );
};

const leg = StyleSheet.create({
  row:   { flexDirection: "row", justifyContent: "center", gap: 20, marginTop: 4 },
  item:  { flexDirection: "row", alignItems: "center", gap: 5 },
  dot:   { width: 8, height: 8, borderRadius: 4 },
  label: { fontSize: 11 },
});

// ── Main CalendarScreen ───────────────────────────────────────────────────────
interface CalendarScreenProps {
  onBack: () => void;
}

const CalendarScreen: React.FC<CalendarScreenProps> = ({ onBack }) => {
  const { journalStore } = useAppContext();
  const { theme, isDark, wallpaper } = useTheme();

  const now = today();
  const [viewYear,  setViewYear]  = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth());

  // When set, show JournalScreen for this date key
  const [journalDateKey, setJournalDateKey] = useState<string | null>(null);

  // Month/Year picker modal
  const [pickerOpen, setPickerOpen] = useState(false);

  const grid = useMemo(() => buildGrid(viewYear, viewMonth), [viewYear, viewMonth]);
  const tk   = todayKey();

  // ── Navigate months ────────────────────────────────────────────────────────
  const prevMonth = () => {
    if (viewMonth === 0) { setViewMonth(11); setViewYear((y) => y - 1); }
    else setViewMonth((m) => m - 1);
  };
  const nextMonth = () => {
    // Don't navigate past current month
    if (viewYear === now.getFullYear() && viewMonth === now.getMonth()) return;
    if (viewMonth === 11) { setViewMonth(0); setViewYear((y) => y + 1); }
    else setViewMonth((m) => m + 1);
  };
  const isAtCurrentMonth = viewYear === now.getFullYear() && viewMonth === now.getMonth();

  // ── Open journal for a day ─────────────────────────────────────────────────
  const openDay = (key: string, isFuture: boolean) => {
    if (isFuture) return; // Can't open future days
    setJournalDateKey(key);
  };

  // ── If showing journal for a selected day ─────────────────────────────────
  if (journalDateKey) {
    // Build a fake "initialDate" store so JournalScreen opens on the right day.
    // We pass the full store — JournalScreen reads by date key internally.
    return (
      <JournalScreen
        store={journalStore}
        onStoreChange={() => {}}
        onBack={() => setJournalDateKey(null)}
        initialDateKey={journalDateKey}
        onCalendarPress={() => setJournalDateKey(null)}
      />
    );
  }

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <View style={s.root}>
      <AppBackground isDark={isDark} wallpaper={wallpaper} />

      <SafeAreaView style={s.safe}>
        <StatusBar barStyle={isDark ? "light-content" : "dark-content"} backgroundColor="transparent" translucent />

        {/* Header */}
        <View style={s.header}>
          <TouchableOpacity
            style={[s.iconBtn, { backgroundColor: theme.glass, borderColor: theme.glassBorder }]}
            onPress={onBack}
          >
            <Text style={[s.iconBtnText, { color: theme.accent }]}>←</Text>
          </TouchableOpacity>
          <Text style={[s.headerTitle, { color: theme.textPrimary }]}>Calendar</Text>
          <TouchableOpacity
            style={[s.iconBtn, { backgroundColor: theme.glass, borderColor: theme.glassBorder }]}
            onPress={() => { setViewYear(now.getFullYear()); setViewMonth(now.getMonth()); }}
          >
            <Text style={[s.todayBtnText, { color: theme.accent }]}>Today</Text>
          </TouchableOpacity>
        </View>

        <ScrollView
          style={s.scroll}
          contentContainerStyle={s.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* ── Month navigator ── */}
          <View style={[s.monthNav, { backgroundColor: theme.glass, borderColor: theme.glassBorder }]}>
            <TouchableOpacity style={s.monthArrow} onPress={prevMonth}>
              <Text style={[s.monthArrowText, { color: theme.accent }]}>‹</Text>
            </TouchableOpacity>

            <TouchableOpacity style={s.monthCenter} onPress={() => setPickerOpen(true)} activeOpacity={0.7}>
              <Text style={[s.monthLabel, { color: theme.textPrimary }]}>
                {MONTH_NAMES_LONG[viewMonth]}
              </Text>
              <Text style={[s.yearLabel, { color: theme.accent }]}>{viewYear} ▾</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[s.monthArrow, isAtCurrentMonth && s.monthArrowDisabled]}
              onPress={nextMonth}
              disabled={isAtCurrentMonth}
            >
              <Text style={[s.monthArrowText, { color: theme.accent }, isAtCurrentMonth && { opacity: 0.25 }]}>›</Text>
            </TouchableOpacity>
          </View>

          {/* ── Day-of-week header ── */}
          <View style={[s.dowRow, { backgroundColor: theme.glass, borderColor: theme.glassBorder }]}>
            {DAY_NAMES_SHORT.map((d) => (
              <Text key={d} style={[s.dowText, { color: theme.accent }]}>{d}</Text>
            ))}
          </View>

          {/* ── Calendar grid ── */}
          <View style={[s.gridCard, { backgroundColor: theme.glass, borderColor: theme.glassBorder }]}>
            {Array.from({ length: 6 }, (_, row) => (
              <View key={row} style={s.gridRow}>
                {grid.slice(row * 7, row * 7 + 7).map((cell) => {
                  const isToday   = cell.key === tk;
                  const isFuture  = cell.key > tk;
                  const hasEntry  = !!journalStore[cell.key];
                  const entry     = journalStore[cell.key];
                  const isCurrent = cell.isCurrentMonth;

                  return (
                    <TouchableOpacity
                      key={cell.key}
                      style={s.cell}
                      onPress={() => isCurrent && openDay(cell.key, isFuture)}
                      activeOpacity={isFuture || !isCurrent ? 1 : 0.7}
                      disabled={!isCurrent || isFuture}
                    >
                      {/* Highlight ring for today */}
                      <View style={[
                        s.dayCircle,
                        isToday && { backgroundColor: theme.accent },
                        !isToday && hasEntry && { backgroundColor: theme.accent + "20" },
                      ]}>
                        <Text style={[
                          s.dayNum,
                          { color: isToday ? "#fff" : isCurrent ? theme.textPrimary : theme.textMuted },
                          isFuture && isCurrent && { opacity: 0.35 },
                          !isCurrent && { opacity: 0.22 },
                        ]}>
                          {cell.day}
                        </Text>

                        {/* Mood emoji overlay for days with entries */}
                        {hasEntry && !isToday && entry?.moodEmoji && (
                          <Text style={s.cellMoodEmoji}>{entry.moodEmoji}</Text>
                        )}
                      </View>

                      {/* Entry dot */}
                      {hasEntry && isCurrent && (
                        <View style={[s.entryDot, { backgroundColor: isToday ? "#fff" : (entry?.moodColor ?? theme.accent) }]} />
                      )}
                    </TouchableOpacity>
                  );
                })}
              </View>
            ))}
          </View>

          <Legend />

          {/* ── This-week mood strip ── */}
          <MoodStrip />

          {/* ── Monthly summary ── */}
          <MonthSummary year={viewYear} month={viewMonth} />

          <View style={{ height: 32 }} />
        </ScrollView>

        {/* ── Month / Year picker modal ── */}
        <MonthYearPicker
          visible={pickerOpen}
          year={viewYear}
          month={viewMonth}
          maxYear={now.getFullYear()}
          maxMonth={now.getMonth()}
          onSelect={(y, m) => { setViewYear(y); setViewMonth(m); setPickerOpen(false); }}
          onClose={() => setPickerOpen(false)}
        />
      </SafeAreaView>
    </View>
  );
};

// ── Month / Year Picker Modal ─────────────────────────────────────────────────
interface MonthYearPickerProps {
  visible: boolean;
  year: number;
  month: number;
  maxYear: number;
  maxMonth: number;
  onSelect: (year: number, month: number) => void;
  onClose: () => void;
}

const MIN_YEAR = 2000;

const MonthYearPicker: React.FC<MonthYearPickerProps> = ({ visible, year, month, maxYear, maxMonth, onSelect, onClose }) => {
  const { theme } = useTheme();
  const [tempYear, setTempYear] = useState(year);

  // Reset temp year whenever the modal opens
  React.useEffect(() => { if (visible) setTempYear(year); }, [visible, year]);

  const years = useMemo(() => {
    const arr: number[] = [];
    for (let y = maxYear; y >= MIN_YEAR; y--) arr.push(y);
    return arr;
  }, [maxYear]);

  const isMonthDisabled = (m: number) => tempYear === maxYear && m > maxMonth;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <TouchableOpacity style={myp.overlay} activeOpacity={1} onPress={onClose}>
        <TouchableOpacity activeOpacity={1} style={[myp.card, { backgroundColor: theme.cardBg }]}>
          <View style={[myp.handle, { backgroundColor: theme.divider }]} />
          <Text style={[myp.title, { color: theme.textPrimary }]}>Jump to month</Text>

          {/* Year selector */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={myp.yearRow}
          >
            {years.map((y) => {
              const selected = y === tempYear;
              return (
                <TouchableOpacity
                  key={y}
                  onPress={() => setTempYear(y)}
                  style={[
                    myp.yearChip,
                    { backgroundColor: selected ? theme.accent : theme.glassDeep },
                  ]}
                  activeOpacity={0.8}
                >
                  <Text style={[myp.yearChipText, { color: selected ? "#fff" : theme.textSecondary }]}>{y}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* Month grid */}
          <View style={myp.monthGrid}>
            {MONTH_NAMES_SHORT.map((m, i) => {
              const selected = i === month && tempYear === year;
              const disabled = isMonthDisabled(i);
              return (
                <TouchableOpacity
                  key={m}
                  onPress={() => !disabled && onSelect(tempYear, i)}
                  disabled={disabled}
                  activeOpacity={0.8}
                  style={[
                    myp.monthCell,
                    { backgroundColor: selected ? theme.accent : theme.glassDeep },
                    disabled && { opacity: 0.3 },
                  ]}
                >
                  <Text style={[myp.monthCellText, { color: selected ? "#fff" : theme.textPrimary }]}>{m}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </TouchableOpacity>
      </TouchableOpacity>
    </Modal>
  );
};

const myp = StyleSheet.create({
  overlay:  { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "flex-end" },
  card:     { borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 22, paddingBottom: 36, gap: 16 },
  handle:   { width: 40, height: 4, borderRadius: 2, alignSelf: "center" },
  title:    { fontSize: 17, fontWeight: "800", textAlign: "center" },
  yearRow:  { gap: 10, paddingHorizontal: 2 },
  yearChip: { borderRadius: 14, paddingHorizontal: 16, paddingVertical: 10 },
  yearChipText: { fontSize: 14, fontWeight: "700" },
  monthGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  monthCell: { width: "30.5%", borderRadius: 14, paddingVertical: 14, alignItems: "center" },
  monthCellText: { fontSize: 14, fontWeight: "700" },
});

// ── Monthly Summary Card ──────────────────────────────────────────────────────
const MonthSummary: React.FC<{ year: number; month: number }> = ({ year, month }) => {
  const { journalStore } = useAppContext();
  const { theme } = useTheme();

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const tk = todayKey();

  const entries = useMemo(() => {
    const result: { key: string; day: number; emoji: string; color: string; body: string }[] = [];
    for (let d = 1; d <= daysInMonth; d++) {
      const key = toKey(year, month, d);
      if (key > tk) continue; // skip future
      const e = journalStore[key];
      if (e) result.push({ key, day: d, emoji: e.moodEmoji ?? "📝", color: e.moodColor ?? "#888", body: e.body ?? "" });
    }
    return result.reverse(); // most recent first
  }, [journalStore, year, month, daysInMonth]);

  const totalDays  = Math.min(daysInMonth, new Date(year, month + 1, 0).getDate());
  const writtenDays = entries.length;
  const pct = totalDays > 0 ? Math.round((writtenDays / totalDays) * 100) : 0;

  return (
    <View style={[ms.card, { backgroundColor: theme.glass, borderColor: theme.glassBorder }]}>
      {/* Summary header */}
      <View style={ms.headerRow}>
        <Text style={[ms.title, { color: theme.textPrimary }]}>
          {MONTH_NAMES_SHORT[month]} Entries
        </Text>
        <View style={[ms.badge, { backgroundColor: theme.accent + "22" }]}>
          <Text style={[ms.badgeText, { color: theme.accent }]}>{writtenDays} / {totalDays} days</Text>
        </View>
      </View>

      {/* Progress bar */}
      <View style={[ms.progressBg, { backgroundColor: theme.glassDeep }]}>
        <LinearGradient
          colors={[theme.accent, theme.accent + "88"]}
          style={[ms.progressFill, { width: `${pct}%` }]}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
        />
      </View>
      <Text style={[ms.pctText, { color: theme.textMuted }]}>{pct}% consistency this month</Text>

      {/* Entry list */}
      {entries.length === 0 ? (
        <View style={ms.empty}>
          <Text style={ms.emptyEmoji}>📖</Text>
          <Text style={[ms.emptyText, { color: theme.textMuted }]}>No entries for this month yet</Text>
        </View>
      ) : (
        entries.slice(0, 5).map((e, i) => (
          <View key={e.key}>
            <View style={ms.entryRow}>
              <View style={[ms.emojiCircle, { backgroundColor: e.color + "25" }]}>
                <Text style={ms.entryEmoji}>{e.emoji}</Text>
              </View>
              <View style={ms.entryMeta}>
                <Text style={[ms.entryDay, { color: theme.textPrimary }]}>
                  {MONTH_NAMES_SHORT[month]} {e.day}, {year}
                </Text>
                <Text style={[ms.entrySnippet, { color: theme.textMuted }]} numberOfLines={1}>
                  {e.body.slice(0, 60)}{e.body.length > 60 ? "…" : ""}
                </Text>
              </View>
            </View>
            {i < Math.min(entries.length, 5) - 1 && (
              <View style={[ms.divider, { backgroundColor: theme.divider }]} />
            )}
          </View>
        ))
      )}
    </View>
  );
};

const ms = StyleSheet.create({
  card:        { borderRadius: 22, borderWidth: 1, padding: 16, gap: 12 },
  headerRow:   { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  title:       { fontSize: 15, fontWeight: "800" },
  badge:       { borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4 },
  badgeText:   { fontSize: 12, fontWeight: "700" },
  progressBg:  { height: 8, borderRadius: 4, overflow: "hidden" },
  progressFill:{ height: 8, borderRadius: 4 },
  pctText:     { fontSize: 11, textAlign: "center", marginTop: -4 },
  empty:       { alignItems: "center", paddingVertical: 20, gap: 6 },
  emptyEmoji:  { fontSize: 32 },
  emptyText:   { fontSize: 13 },
  entryRow:    { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 6 },
  emojiCircle: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  entryEmoji:  { fontSize: 20 },
  entryMeta:   { flex: 1 },
  entryDay:    { fontSize: 13, fontWeight: "700" },
  entrySnippet:{ fontSize: 12, marginTop: 2 },
  divider:     { height: 1 },
});

export default CalendarScreen;

// ── Styles ────────────────────────────────────────────────────────────────────
const s = StyleSheet.create({
  root: { flex: 1 },
  safe: { flex: 1 },

  header: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: 18, paddingVertical: 14, paddingTop: 22,
  },
  iconBtn: {
    height: 44, minWidth: 44, borderRadius: 14, borderWidth: 1,
    paddingHorizontal: 10, alignItems: "center", justifyContent: "center",
  },
  iconBtnText:  { fontSize: 18, fontWeight: "700" },
  todayBtnText: { fontSize: 13, fontWeight: "800" },
  headerTitle:  { fontSize: 22, fontWeight: "900" },

  scroll:        { flex: 1 },
  scrollContent: { paddingHorizontal: 16, paddingTop: 4, gap: 12, paddingBottom: 20 },

  // Month navigator
  monthNav: {
    flexDirection: "row", alignItems: "center", borderRadius: 22, borderWidth: 1,
    paddingVertical: 14, paddingHorizontal: 8,
  },
  monthArrow:         { width: 44, alignItems: "center", justifyContent: "center" },
  monthArrowDisabled: { opacity: 0.3 },
  monthArrowText:     { fontSize: 32, fontWeight: "300", lineHeight: 36 },
  monthCenter:        { flex: 1, alignItems: "center" },
  monthLabel:         { fontSize: 22, fontWeight: "800", letterSpacing: -0.3 },
  yearLabel:          { fontSize: 14, fontWeight: "700", marginTop: 2 },

  // Day-of-week header
  dowRow: {
    flexDirection: "row", borderRadius: 14, borderWidth: 1,
    paddingVertical: 10, paddingHorizontal: 4,
  },
  dowText: { flex: 1, textAlign: "center", fontSize: 12, fontWeight: "800" },

  // Grid
  gridCard: { borderRadius: 22, borderWidth: 1, paddingVertical: 8, paddingHorizontal: 4 },
  gridRow:  { flexDirection: "row" },
  cell:     { flex: 1, alignItems: "center", paddingVertical: 4, gap: 2 },

  dayCircle: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  dayNum:    { fontSize: 14, fontWeight: "600" },
  cellMoodEmoji: { position: "absolute", fontSize: 10, bottom: 0, right: 0 },
  entryDot: { width: 5, height: 5, borderRadius: 2.5 },
});
