// context/AppContext.tsx
//
// All state is now backed by SQLite via database.ts.
// Components call the same hooks as before — nothing else needs to change
// except TodoListScreen and JournalScreen (see their updated files).

import React, {
  createContext,
  ReactNode,
  useContext,
  useEffect,
  useState,
} from "react";
import {
  deleteJournalEntry as dbDeleteJournalEntry,
  deleteTodo as dbDeleteTodo,
  getAllJournalEntries,
  getMoodHistory,
  getTodos,
  getUserProfile,
  initDatabase,
  insertTodo,
  JournalEntry,
  MoodEntry,
  saveUserProfile,
  TodoItem,
  updateTodoCompleted,
  upsertJournalEntry,
  upsertMoodEntry,
  UserProfile,
} from "../services/database";

// Re-export types so the rest of the app can import from one place
export type { JournalEntry, MoodEntry, TodoItem, UserProfile };
export type JournalStore = Record<string, JournalEntry>;

// ── Context type ───────────────────────────────────────────────────────────────
interface AppContextType {
  // Todos
  todos: TodoItem[];
  setTodos: React.Dispatch<React.SetStateAction<TodoItem[]>>;
  addTodo: (item: TodoItem) => void;
  toggleTodo: (id: string) => void;
  deleteTodo: (id: string) => void;

  // Journal
  journalStore: JournalStore;
  saveJournalEntry: (entry: JournalEntry) => void;
  deleteJournalEntry: (dateKey: string) => void;

  // Mood history
  moodHistory: MoodEntry[];
  setMoodHistory: React.Dispatch<React.SetStateAction<MoodEntry[]>>;
  addMoodEntry: (entry: MoodEntry) => void;

  // Profile
  profile: UserProfile;
  saveProfile: (p: UserProfile) => void;

  // Loading flag — true until DB is initialised and data is loaded
  dbReady: boolean;
}

// ── Context ────────────────────────────────────────────────────────────────────
const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [todos,        setTodosState]   = useState<TodoItem[]>([]);
  const [journalStore, setJournalStore] = useState<JournalStore>({});
  const [moodHistory,  setMoodHistory]  = useState<MoodEntry[]>([]);
  const [profile,      setProfile]      = useState<UserProfile>({ fullName: "", email: "", homeAddress: "", birthday: "", gender: "" });
  const [dbReady,      setDbReady]      = useState(false);

  // ── Bootstrap: init DB then load all data ────────────────────────────────────
  useEffect(() => {
    try {
      initDatabase();

      // Load todos
      setTodosState(getTodos());

      // Load journal (convert array → keyed store)
      const entries = getAllJournalEntries();
      const store: JournalStore = {};
      entries.forEach((e) => { store[e.date] = e; });
      setJournalStore(store);

      // Load mood history (last 7 days)
      setMoodHistory(getMoodHistory(7));

      // Load user profile
      setProfile(getUserProfile());
    } catch (e) {
      console.error("DB init error:", e);
    } finally {
      setDbReady(true);
    }
  }, []);

  // ── Todos ─────────────────────────────────────────────────────────────────────
  // setTodos is kept for compatibility with AI result handlers that do
  // setTodos(prev => [...]) — we intercept each item and persist it.
  const setTodos: React.Dispatch<React.SetStateAction<TodoItem[]>> = (action) => {
    setTodosState((prev) => {
      const next = typeof action === "function" ? action(prev) : action;

      // Diff: find added / removed items and sync to DB
      const prevIds = new Set(prev.map((t) => t.id));
      const nextIds = new Set(next.map((t) => t.id));

      // Inserted or updated
      next.forEach((item) => {
        const old = prev.find((p) => p.id === item.id);
        if (!old || old.completed !== item.completed || old.text !== item.text) {
          insertTodo(item);
        }
      });

      // Deleted
      prev.forEach((item) => {
        if (!nextIds.has(item.id)) dbDeleteTodo(item.id);
      });

      return next;
    });
  };

  const addTodo = (item: TodoItem) => {
    insertTodo(item);
    setTodosState((prev) => [...prev, item]);
  };

  const toggleTodo = (id: string) => {
    setTodosState((prev) => {
      const next = prev.map((t) =>
        t.id === id ? { ...t, completed: !t.completed } : t
      );
      const updated = next.find((t) => t.id === id);
      if (updated) updateTodoCompleted(id, updated.completed);
      return next;
    });
  };

  const deleteTodo = (id: string) => {
    dbDeleteTodo(id);
    setTodosState((prev) => prev.filter((t) => t.id !== id));
  };

  // ── Journal ───────────────────────────────────────────────────────────────────
  const saveJournalEntry = (entry: JournalEntry) => {
    upsertJournalEntry(entry);
    setJournalStore((prev) => ({ ...prev, [entry.date]: entry }));
  };

  const deleteJournalEntry = (dateKey: string) => {
    dbDeleteJournalEntry(dateKey);
    setJournalStore((prev) => {
      const next = { ...prev };
      delete next[dateKey];
      return next;
    });
  };

  // ── Mood history ──────────────────────────────────────────────────────────────
  const addMoodEntry = (entry: MoodEntry) => {
    upsertMoodEntry(entry);
    setMoodHistory((prev) => {
      const filtered = prev.filter((e) => e.dateKey !== entry.dateKey);
      return [entry, ...filtered].slice(0, 7);
    });
  };

  const saveProfile = (p: UserProfile) => {
    saveUserProfile(p);
    setProfile(p);
  };

  return (
    <AppContext.Provider
      value={{
        todos, setTodos, addTodo, toggleTodo, deleteTodo,
        journalStore, saveJournalEntry, deleteJournalEntry,
        moodHistory, setMoodHistory, addMoodEntry,
        profile, saveProfile,
        dbReady,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useAppContext = (): AppContextType => {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useAppContext must be inside AppProvider");
  return ctx;
};
