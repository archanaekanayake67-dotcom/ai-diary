// context/ThemeContext.tsx
// Provides wallpaper, theme presets (light/dark/amoled/white/etc.), and glass-style
// tokens to the entire app. Drop this alongside AppContext and wrap your root
// with <ThemeProvider>.
//
// FIX: Theme preset, wallpaper, and profile picture now persist across restarts
//      via AsyncStorage. Keys: @theme_preset_id, @wallpaper_override, @profile_pic_uri

import AsyncStorage from "@react-native-async-storage/async-storage";
import React, {
  createContext,
  ReactNode,
  useContext,
  useEffect,
  useState,
} from "react";

// ── Storage keys ──────────────────────────────────────────────────────────────
const STORAGE_THEME_KEY    = "@theme_preset_id";
const STORAGE_WALLPAPER_KEY = "@wallpaper_override";
const STORAGE_PIC_KEY      = "@profile_pic_uri";

// ── Wallpaper options ─────────────────────────────────────────────────────────
export interface WallpaperOption {
  id: string;
  label: string;
  gradient: [string, string, string];
  glassTint: string;
  accent: string;
  /** Set when the user picks an image from their device */
  customUri?: string;
}

export const WALLPAPERS: WallpaperOption[] = [
  { id: "aurora",   label: "Aurora",   gradient: ["#b8d4f0","#d0c4e8","#e8d0d8"], glassTint: "rgba(255,255,255,0.22)", accent: "#7B5EA7" },
  { id: "midnight", label: "Midnight", gradient: ["#1a1a3e","#2d1b4e","#1a2a4e"], glassTint: "rgba(255,255,255,0.10)", accent: "#A78BFA" },
  { id: "sunrise",  label: "Sunrise",  gradient: ["#fde8c8","#f8c8d4","#e8d8f0"], glassTint: "rgba(255,255,255,0.28)", accent: "#E06080" },
  { id: "forest",   label: "Forest",   gradient: ["#c8e8d0","#b8d8c8","#d0e8d8"], glassTint: "rgba(255,255,255,0.22)", accent: "#38A169" },
  { id: "ocean",    label: "Ocean",    gradient: ["#b8d8f0","#c8e0f8","#d0e8ff"], glassTint: "rgba(255,255,255,0.24)", accent: "#3B82F6" },
  { id: "sand",     label: "Sand",     gradient: ["#f0e8d0","#e8dcc0","#f4edd8"], glassTint: "rgba(255,255,255,0.30)", accent: "#D4952A" },
];

// ── Theme tokens ──────────────────────────────────────────────────────────────
export interface ThemeTokens {
  isDark: boolean;
  accent: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  glass: string;
  glassBorder: string;
  glassDeep: string;
  cardBg: string;
  navBg: string;
  inputBg: string;
  inputBorder: string;
  divider: string;
  wallpaper: WallpaperOption;
}

// ── Theme presets ─────────────────────────────────────────────────────────────
export interface ThemePreset {
  id: string;
  label: string;
  emoji: string;
  isDark: boolean;
  accent: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  glass: string;
  glassBorder: string;
  glassDeep: string;
  cardBg: string;
  navBg: string;
  inputBg: string;
  inputBorder: string;
  divider: string;
  wallpaperGradient: [string, string, string];
  wallpaperGlassTint: string;
}

export const THEME_PRESETS: ThemePreset[] = [
  // ── Light (default glass look) ──────────────────────────────────────────
  {
    id: "light", label: "Light", emoji: "☀️", isDark: false,
    accent: "#7B5EA7",
    textPrimary: "#1A1A2E", textSecondary: "#4A4A6A", textMuted: "#9090A8",
    glass: "rgba(255,255,255,0.22)", glassBorder: "rgba(255,255,255,0.50)",
    glassDeep: "rgba(255,255,255,0.20)", cardBg: "rgba(255,255,255,0.84)",
    navBg: "rgba(255,255,255,0.78)", inputBg: "rgba(255,255,255,0.72)",
    inputBorder: "rgba(200,200,230,0.60)", divider: "rgba(0,0,0,0.06)",
    wallpaperGradient: ["#b8d4f0","#d0c4e8","#e8d0d8"],
    wallpaperGlassTint: "rgba(255,255,255,0.22)",
  },
  // ── Dark (glass, frosted dark) ──────────────────────────────────────────
  {
    id: "dark", label: "Dark", emoji: "🌙", isDark: true,
    accent: "#A78BFA",
    textPrimary: "#F0F0F8", textSecondary: "#B8B8D0", textMuted: "#808098",
    glass: "rgba(30,30,55,0.60)", glassBorder: "rgba(255,255,255,0.12)",
    glassDeep: "rgba(20,20,45,0.65)", cardBg: "rgba(25,25,50,0.85)",
    navBg: "rgba(15,15,35,0.88)", inputBg: "rgba(40,40,70,0.70)",
    inputBorder: "rgba(255,255,255,0.14)", divider: "rgba(255,255,255,0.08)",
    wallpaperGradient: ["#1a1a3e","#2d1b4e","#1a2a4e"],
    wallpaperGlassTint: "rgba(255,255,255,0.10)",
  },
  // ── Pure Black (AMOLED) ──────────────────────────────────────────────────
  {
    id: "black", label: "Black", emoji: "⚫", isDark: true,
    accent: "#9D7BFF",
    textPrimary: "#FFFFFF", textSecondary: "#B0B0B8", textMuted: "#6E6E78",
    glass: "rgba(255,255,255,0.05)", glassBorder: "rgba(255,255,255,0.10)",
    glassDeep: "rgba(255,255,255,0.08)", cardBg: "rgba(18,18,18,0.95)",
    navBg: "rgba(0,0,0,0.92)", inputBg: "rgba(255,255,255,0.06)",
    inputBorder: "rgba(255,255,255,0.12)", divider: "rgba(255,255,255,0.08)",
    wallpaperGradient: ["#000000","#0A0A0A","#000000"],
    wallpaperGlassTint: "rgba(255,255,255,0.05)",
  },
  // ── Pure White ───────────────────────────────────────────────────────────
  {
    id: "white", label: "White", emoji: "⚪", isDark: false,
    accent: "#6C63FF",
    textPrimary: "#0F0F14", textSecondary: "#55555F", textMuted: "#A0A0AA",
    glass: "rgba(0,0,0,0.03)", glassBorder: "rgba(0,0,0,0.07)",
    glassDeep: "rgba(0,0,0,0.045)", cardBg: "rgba(255,255,255,0.97)",
    navBg: "rgba(255,255,255,0.95)", inputBg: "rgba(0,0,0,0.035)",
    inputBorder: "rgba(0,0,0,0.10)", divider: "rgba(0,0,0,0.06)",
    wallpaperGradient: ["#FFFFFF","#FAFAFA","#FFFFFF"],
    wallpaperGlassTint: "rgba(0,0,0,0.03)",
  },
  // ── Midnight Blue ────────────────────────────────────────────────────────
  {
    id: "navy", label: "Midnight Blue", emoji: "🌌", isDark: true,
    accent: "#5EA0FF",
    textPrimary: "#EAF0FF", textSecondary: "#A8B8E0", textMuted: "#6E80AC",
    glass: "rgba(20,30,60,0.55)", glassBorder: "rgba(120,160,255,0.14)",
    glassDeep: "rgba(15,22,48,0.65)", cardBg: "rgba(12,20,45,0.90)",
    navBg: "rgba(8,14,35,0.92)", inputBg: "rgba(40,60,110,0.55)",
    inputBorder: "rgba(120,160,255,0.18)", divider: "rgba(120,160,255,0.10)",
    wallpaperGradient: ["#0A1128","#16213E","#0F3460"],
    wallpaperGlassTint: "rgba(120,160,255,0.08)",
  },
  // ── Rose ─────────────────────────────────────────────────────────────────
  {
    id: "rose", label: "Rose", emoji: "🌸", isDark: false,
    accent: "#E0507A",
    textPrimary: "#2E1A22", textSecondary: "#6E4A56", textMuted: "#B89098",
    glass: "rgba(255,255,255,0.30)", glassBorder: "rgba(255,255,255,0.55)",
    glassDeep: "rgba(255,255,255,0.22)", cardBg: "rgba(255,250,251,0.90)",
    navBg: "rgba(255,250,251,0.88)", inputBg: "rgba(255,255,255,0.75)",
    inputBorder: "rgba(224,80,122,0.20)", divider: "rgba(224,80,122,0.08)",
    wallpaperGradient: ["#FFE3EC","#FFD0DD","#FFE8E0"],
    wallpaperGlassTint: "rgba(255,255,255,0.30)",
  },
  // ── Mint ─────────────────────────────────────────────────────────────────
  {
    id: "mint", label: "Mint", emoji: "🌿", isDark: false,
    accent: "#2FAE7E",
    textPrimary: "#102822", textSecondary: "#3F6E5E", textMuted: "#9CC3B6",
    glass: "rgba(255,255,255,0.30)", glassBorder: "rgba(255,255,255,0.55)",
    glassDeep: "rgba(255,255,255,0.22)", cardBg: "rgba(250,255,253,0.90)",
    navBg: "rgba(250,255,253,0.88)", inputBg: "rgba(255,255,255,0.75)",
    inputBorder: "rgba(47,174,126,0.20)", divider: "rgba(47,174,126,0.08)",
    wallpaperGradient: ["#D4F5E5","#C2EBDA","#E0F7EC"],
    wallpaperGlassTint: "rgba(255,255,255,0.30)",
  },
  // ── Sunset (warm dark) ───────────────────────────────────────────────────
  {
    id: "sunset", label: "Sunset", emoji: "🌅", isDark: true,
    accent: "#FF8A5B",
    textPrimary: "#FFF3EC", textSecondary: "#E8C0AC", textMuted: "#9C7866",
    glass: "rgba(60,30,30,0.50)", glassBorder: "rgba(255,160,120,0.14)",
    glassDeep: "rgba(45,22,22,0.60)", cardBg: "rgba(40,20,22,0.88)",
    navBg: "rgba(30,14,16,0.92)", inputBg: "rgba(90,50,45,0.55)",
    inputBorder: "rgba(255,160,120,0.18)", divider: "rgba(255,160,120,0.10)",
    wallpaperGradient: ["#3A1C1C","#5C2A2A","#7A3B2E"],
    wallpaperGlassTint: "rgba(255,160,120,0.08)",
  },
];

function buildTokens(preset: ThemePreset, wallpaper: WallpaperOption): ThemeTokens {
  return {
    isDark: preset.isDark,
    accent: preset.accent,
    textPrimary: preset.textPrimary,
    textSecondary: preset.textSecondary,
    textMuted: preset.textMuted,
    glass: wallpaper.customUri ? (preset.isDark ? "rgba(0,0,0,0.35)" : "rgba(255,255,255,0.30)") : preset.glass,
    glassBorder: preset.glassBorder,
    glassDeep: preset.glassDeep,
    cardBg: preset.cardBg,
    navBg: preset.navBg,
    inputBg: preset.inputBg,
    inputBorder: preset.inputBorder,
    divider: preset.divider,
    wallpaper,
  };
}

// ── Context ───────────────────────────────────────────────────────────────────
interface ThemeContextType {
  theme: ThemeTokens;
  isDark: boolean;

  themePreset: ThemePreset;
  themePresets: ThemePreset[];
  setThemePreset: (id: string) => void;

  wallpaper: WallpaperOption;
  setWallpaper: (w: WallpaperOption) => void;
  setCustomWallpaper: (uri: string) => void;

  toggleDark: () => void;

  profilePicUri: string | null;
  setProfilePicUri: (uri: string) => void;

  /** True until AsyncStorage has been read — avoids a flash of wrong theme */
  themeReady: boolean;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const ThemeProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [presetId,          setPresetIdState]     = useState<string>("light");
  const [profilePicUri,     setProfilePicUriState] = useState<string | null>(null);
  const [wallpaperOverride, setWallpaperOverride]  = useState<WallpaperOption | null>(null);
  const [themeReady,        setThemeReady]         = useState(false);

  // ── Load persisted values on mount ──────────────────────────────────────────
  useEffect(() => {
    const load = async () => {
      try {
        const [storedTheme, storedWallpaper, storedPic] = await Promise.all([
          AsyncStorage.getItem(STORAGE_THEME_KEY),
          AsyncStorage.getItem(STORAGE_WALLPAPER_KEY),
          AsyncStorage.getItem(STORAGE_PIC_KEY),
        ]);

        if (storedTheme) setPresetIdState(storedTheme);
        if (storedWallpaper) setWallpaperOverride(JSON.parse(storedWallpaper));
        if (storedPic) setProfilePicUriState(storedPic);
      } catch (e) {
        console.warn("ThemeContext: failed to load from AsyncStorage", e);
      } finally {
        setThemeReady(true);
      }
    };
    load();
  }, []);

  const themePreset = THEME_PRESETS.find((p) => p.id === presetId) ?? THEME_PRESETS[0];

  const wallpaper: WallpaperOption = wallpaperOverride ?? {
    id: themePreset.id,
    label: themePreset.label,
    gradient: themePreset.wallpaperGradient,
    glassTint: themePreset.wallpaperGlassTint,
    accent: themePreset.accent,
  };

  const theme = buildTokens(themePreset, wallpaper);

  // ── Setters with persistence ─────────────────────────────────────────────────
  const setThemePreset = (id: string) => {
    setPresetIdState(id);
    AsyncStorage.setItem(STORAGE_THEME_KEY, id).catch(() => {});
    // Reset wallpaper override so new preset's backdrop shows,
    // unless the user has a custom photo (keep that across theme changes).
    setWallpaperOverride((prev) => {
      if (prev?.customUri) return prev; // keep custom photo
      AsyncStorage.removeItem(STORAGE_WALLPAPER_KEY).catch(() => {});
      return null;
    });
  };

  const setWallpaper = (w: WallpaperOption) => {
    setWallpaperOverride(w);
    AsyncStorage.setItem(STORAGE_WALLPAPER_KEY, JSON.stringify(w)).catch(() => {});
  };

  const setCustomWallpaper = (uri: string) => {
    setWallpaperOverride((prev) => {
      const next: WallpaperOption = {
        ...(prev ?? {
          id: "custom",
          label: "Custom",
          gradient: themePreset.wallpaperGradient,
          glassTint: themePreset.wallpaperGlassTint,
          accent: themePreset.accent,
        }),
        id: "custom",
        label: "Custom",
        customUri: uri,
      };
      AsyncStorage.setItem(STORAGE_WALLPAPER_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  };

  const setProfilePicUri = (uri: string) => {
    setProfilePicUriState(uri);
    AsyncStorage.setItem(STORAGE_PIC_KEY, uri).catch(() => {});
  };

  const toggleDark = () => {
    setThemePreset(themePreset.isDark ? "light" : "dark");
  };

  return (
    <ThemeContext.Provider value={{
      theme, isDark: themePreset.isDark,
      themePreset, themePresets: THEME_PRESETS, setThemePreset,
      wallpaper, setWallpaper, setCustomWallpaper,
      toggleDark,
      profilePicUri, setProfilePicUri,
      themeReady,
    }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = (): ThemeContextType => {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be inside ThemeProvider");
  return ctx;
};
