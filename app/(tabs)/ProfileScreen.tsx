// ProfileScreen.tsx
// UI redesigned with glassmorphism theme.
// Adds: Wallpaper picker (presets + device photo) + Light/Dark toggle.
// All original profile CRUD logic is preserved exactly.

import * as ImagePicker from "expo-image-picker";
import { LinearGradient } from "expo-linear-gradient";
import React, { useState } from "react";
import {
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
import { useTheme, WALLPAPERS } from "./context/ThemeContext";

import type { UserProfile } from "./context/AppContext";
export type { UserProfile };

// ── Age calculator (unchanged) ────────────────────────────────────────────────
const calcAge = (birthday: string): string => {
  if (!birthday) return "—";
  const parts = birthday.split("/");
  if (parts.length !== 3) return "—";
  const [day, month, year] = parts.map(Number);
  if (!day || !month || !year) return "—";
  const today = new Date();
  let age = today.getFullYear() - year;
  const m = today.getMonth() + 1 - month;
  if (m < 0 || (m === 0 && today.getDate() < day)) age--;
  return age >= 0 ? String(age) : "—";
};

// ── Edit Field Modal (same logic, restyled) ───────────────────────────────────
interface EditFieldModalProps {
  visible: boolean;
  label: string;
  value: string;
  placeholder: string;
  onSave: (val: string) => void;
  onClose: () => void;
}

const EditFieldModal: React.FC<EditFieldModalProps> = ({ visible, label, value, placeholder, onSave, onClose }) => {
  const [text, setText] = useState(value);
  const { theme } = useTheme();
  React.useEffect(() => { if (visible) setText(value); }, [visible, value]);

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView style={mStyles.overlay} behavior={Platform.OS === "ios" ? "padding" : "height"}>
        <View style={[mStyles.card, { backgroundColor: theme.cardBg }]}>
          <View style={[mStyles.handle, { backgroundColor: theme.divider }]} />
          <Text style={[mStyles.title, { color: theme.textPrimary }]}>Edit {label}</Text>
          <TextInput
            style={[mStyles.input, { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textPrimary }]}
            value={text}
            onChangeText={setText}
            placeholder={placeholder}
            placeholderTextColor={theme.textMuted}
            autoFocus
          />
          {label === "Birthday" && (
            <Text style={[mStyles.hint, { color: theme.textMuted }]}>Format: DD/MM/YYYY  e.g. 26/05/2000</Text>
          )}
          <View style={mStyles.actions}>
            <TouchableOpacity style={[mStyles.cancelBtn, { backgroundColor: theme.glassDeep }]} onPress={onClose}>
              <Text style={[mStyles.cancelText, { color: theme.accent }]}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[mStyles.saveBtn, { backgroundColor: theme.accent }, !text.trim() && mStyles.saveBtnDisabled]}
              onPress={() => { onSave(text.trim()); onClose(); }}
              disabled={!text.trim()}
            >
              <Text style={mStyles.saveText}>Save</Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const mStyles = StyleSheet.create({
  overlay:    { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "flex-end" },
  card:       { borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, gap: 14 },
  handle:     { width: 40, height: 4, borderRadius: 2, alignSelf: "center" },
  title:      { fontSize: 19, fontWeight: "800" },
  input:      { borderRadius: 14, paddingHorizontal: 16, paddingVertical: 13, fontSize: 15, borderWidth: 1.5 },
  hint:       { fontSize: 12, marginTop: -6 },
  actions:    { flexDirection: "row", gap: 12 },
  cancelBtn:  { flex: 1, paddingVertical: 14, borderRadius: 14, alignItems: "center" },
  cancelText: { fontSize: 15, fontWeight: "700" },
  saveBtn:    { flex: 1, paddingVertical: 14, borderRadius: 14, alignItems: "center" },
  saveBtnDisabled: { opacity: 0.45 },
  saveText:   { fontSize: 15, fontWeight: "700", color: "#fff" },
});

// ── Profile Row (restyled) ────────────────────────────────────────────────────
interface ProfileRowProps {
  icon: string;
  iconBg: string;
  label: string;
  value: string;
  onPress: () => void;
  readonly?: boolean;
}

const ProfileRow: React.FC<ProfileRowProps> = ({ icon, iconBg, label, value, onPress, readonly }) => {
  const { theme } = useTheme();
  return (
    <TouchableOpacity style={pStyles.row} onPress={onPress} activeOpacity={readonly ? 1 : 0.7}>
      <View style={[pStyles.rowIcon, { backgroundColor: iconBg }]}>
        <Text style={pStyles.rowIconText}>{icon}</Text>
      </View>
      <View style={pStyles.rowMeta}>
        <Text style={[pStyles.rowLabel, { color: theme.textPrimary }]}>{label}</Text>
        <Text style={[pStyles.rowValue, { color: theme.textMuted }]} numberOfLines={1}>{value || "—"}</Text>
      </View>
      {!readonly && <Text style={[pStyles.chevron, { color: theme.textMuted }]}>›</Text>}
    </TouchableOpacity>
  );
};

const pStyles = StyleSheet.create({
  row:         { flexDirection: "row", alignItems: "center", paddingVertical: 13, gap: 14 },
  rowIcon:     { width: 44, height: 44, borderRadius: 13, alignItems: "center", justifyContent: "center" },
  rowIconText: { fontSize: 20 },
  rowMeta:     { flex: 1 },
  rowLabel:    { fontSize: 14, fontWeight: "700" },
  rowValue:    { fontSize: 12, marginTop: 2 },
  chevron:     { fontSize: 22, fontWeight: "700" },
});

// ── Theme Picker ──────────────────────────────────────────────────────────────
const ThemePicker: React.FC = () => {
  const { theme, themePreset, themePresets, setThemePreset } = useTheme();
  return (
    <View style={tpStyles.wrap}>
      <Text style={[tpStyles.title, { color: theme.textPrimary }]}>Theme</Text>
      <View style={tpStyles.grid}>
        {themePresets.map((p) => {
          const isSelected = p.id === themePreset.id;
          const [g0, g1, g2] = p.wallpaperGradient;
          return (
            <TouchableOpacity
              key={p.id}
              onPress={() => setThemePreset(p.id)}
              activeOpacity={0.8}
              style={tpStyles.item}
            >
              <LinearGradient
                colors={[g0, g1, g2]}
                style={[
                  tpStyles.swatch,
                  { borderColor: isSelected ? theme.accent : "rgba(0,0,0,0.06)" },
                  isSelected && { borderWidth: 3 },
                ]}
                start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
              >
                <Text style={tpStyles.emoji}>{p.emoji}</Text>
              </LinearGradient>
              {isSelected && (
                <View style={[tpStyles.check, { backgroundColor: theme.accent }]}>
                  <Text style={tpStyles.checkmark}>✓</Text>
                </View>
              )}
              <Text style={[tpStyles.label, { color: theme.textSecondary }]}>{p.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
};

const tpStyles = StyleSheet.create({
  wrap:   { gap: 12},
  title:  { fontSize: 15, fontWeight: "800" },
  grid:   { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  item:   { alignItems: "center", gap: 5, position: "relative" },
  swatch: {
    width: 56, height: 56, borderRadius: 16, borderWidth: 1.5,
    alignItems: "center", justifyContent: "center",
  },
  emoji:  { fontSize: 22 },
  check: {
    position: "absolute", top: -6, right: -6,
    width: 22, height: 22, borderRadius: 11,
    alignItems: "center", justifyContent: "center",
  },
  checkmark: { color: "#fff", fontSize: 11, fontWeight: "900" },
  label:     { fontSize: 11, fontWeight: "600" },
});

// ── Wallpaper Picker ──────────────────────────────────────────────────────────
const WallpaperPicker: React.FC = () => {
  const { theme, wallpaper: current, setWallpaper, setCustomWallpaper } = useTheme();

  const pickFromDevice = async () => {
    // Ask permission
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("Permission needed", "Allow photo library access to set a custom wallpaper.");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      quality: 0.85,
    });
    if (!result.canceled && result.assets[0]?.uri) {
      setCustomWallpaper(result.assets[0].uri);
    }
  };

  return (
    <View style={wpStyles.wrap}>
      <Text style={[wpStyles.title, { color: theme.textPrimary }]}>Wallpaper</Text>

      {/* Preset swatches */}
      <View style={wpStyles.grid}>
        {WALLPAPERS.map((w) => {
          const isSelected = w.id === current.id && !current.customUri;
          return (
            <TouchableOpacity key={w.id} onPress={() => setWallpaper(w)} activeOpacity={0.8} style={wpStyles.item}>
              <LinearGradient
                colors={w.gradient}
                style={[wpStyles.swatch, isSelected && { borderColor: theme.accent, borderWidth: 3 }]}
                start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
              />
              {isSelected && (
                <View style={[wpStyles.check, { backgroundColor: theme.accent }]}>
                  <Text style={wpStyles.checkmark}>✓</Text>
                </View>
              )}
              <Text style={[wpStyles.label, { color: theme.textSecondary }]}>{w.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Device photo option */}
      <TouchableOpacity
        style={[wpStyles.deviceBtn, { backgroundColor: theme.glassDeep, borderColor: theme.glassBorder }]}
        onPress={pickFromDevice}
        activeOpacity={0.8}
      >
        {current.customUri ? (
          <>
            <Image source={{ uri: current.customUri }} style={wpStyles.deviceThumb} />
            <View style={wpStyles.deviceBtnText}>
              <Text style={[wpStyles.deviceBtnLabel, { color: theme.textPrimary }]}>Custom Photo</Text>
              <Text style={[wpStyles.deviceBtnSub, { color: theme.textMuted }]}>Tap to change</Text>
            </View>
            <View style={[wpStyles.activeDot, { backgroundColor: theme.accent }]} />
          </>
        ) : (
          <>
            <View style={[wpStyles.deviceIconCircle, { backgroundColor: theme.accent + "22" }]}>
              <Text style={wpStyles.deviceIcon}>🖼️</Text>
            </View>
            <View style={wpStyles.deviceBtnText}>
              <Text style={[wpStyles.deviceBtnLabel, { color: theme.textPrimary }]}>Pick from Photos</Text>
              <Text style={[wpStyles.deviceBtnSub, { color: theme.textMuted }]}>Use your own image</Text>
            </View>
            <Text style={[wpStyles.deviceArrow, { color: theme.textMuted }]}>›</Text>
          </>
        )}
      </TouchableOpacity>
    </View>
  );
};

const wpStyles = StyleSheet.create({
  wrap:      { gap: 12 },
  title:     { fontSize: 15, fontWeight: "800" },
  grid:      { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  item:      { alignItems: "center", gap: 5, position: "relative" },
  swatch:    { width: 56, height: 56, borderRadius: 16 },
  check: {
    position: "absolute", top: -6, right: -6,
    width: 22, height: 22, borderRadius: 11,
    alignItems: "center", justifyContent: "center",
  },
  checkmark: { color: "#fff", fontSize: 11, fontWeight: "900" },
  label:     { fontSize: 11, fontWeight: "600" },
  // Device photo picker row
  deviceBtn: {
    flexDirection: "row", alignItems: "center", gap: 12,
    borderRadius: 16, borderWidth: 1, padding: 12, marginTop: 4,
  },
  deviceIconCircle: { width: 44, height: 44, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  deviceIcon: { fontSize: 22 },
  deviceThumb: { width: 44, height: 44, borderRadius: 12 },
  deviceBtnText: { flex: 1 },
  deviceBtnLabel: { fontSize: 14, fontWeight: "700" },
  deviceBtnSub:   { fontSize: 12, marginTop: 1 },
  deviceArrow:    { fontSize: 20, fontWeight: "700" },
  activeDot:      { width: 10, height: 10, borderRadius: 5 },
});

// ── Main Screen ───────────────────────────────────────────────────────────────
interface ProfileScreenProps { onBack?: () => void; }

const ProfileScreen: React.FC<ProfileScreenProps> = ({ onBack }) => {
  const { profile, saveProfile } = useAppContext();
  const { theme, isDark, toggleDark, profilePicUri, setProfilePicUri } = useTheme();

  const [local, setLocal]   = useState<UserProfile>(profile);
  React.useEffect(() => { setLocal(profile); }, [profile.fullName]);
  const [editField, setEditField] = useState<keyof UserProfile | null>(null);
  const [dirty, setDirty]   = useState(false);

  const update = (key: keyof UserProfile, val: string) => {
    setLocal((p) => ({ ...p, [key]: val }));
    setDirty(true);
  };

  const handleSave = () => {
    saveProfile(local);
    setDirty(false);
    Alert.alert("Saved", "Your profile has been updated ✅");
  };

  // ── Pick profile picture from device ─────────────────────────────────────
  const pickProfilePicture = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("Permission needed", "Allow photo library access to set a profile picture.");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],   // force square crop
      quality: 0.9,
    });
    if (!result.canceled && result.assets[0]?.uri) {
      setProfilePicUri(result.assets[0].uri);
    }
  };

  const age = calcAge(local.birthday);

  const editingMeta: Record<keyof UserProfile, { label: string; placeholder: string }> = {
    fullName:    { label: "Full Name",     placeholder: "Your full name" },
    email:       { label: "Email Address", placeholder: "user@example.com" },
    homeAddress: { label: "Home Address",  placeholder: "Street, City, Country" },
    birthday:    { label: "Birthday",      placeholder: "DD/MM/YYYY" },
    gender:      { label: "Gender",        placeholder: "e.g. Male / Female / Other" },
  };

  const currentField = editField ? editingMeta[editField] : null;
  const [g0, g1, g2] = theme.wallpaper.gradient;
  const customUri = theme.wallpaper.customUri;

  const background = customUri ? (
    <>
      <Image source={{ uri: customUri }} style={[StyleSheet.absoluteFill, { width: "100%", height: "100%" }]} resizeMode="cover" />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: isDark ? "rgba(0,0,0,0.40)" : "rgba(255,255,255,0.18)" }]} />
    </>
  ) : (
    <LinearGradient colors={[g0, g1, g2]} style={StyleSheet.absoluteFill} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} />
  );

  return (
    <View style={{ flex: 1 }}>
      {background}

      <SafeAreaView style={styles.safe}>
        <StatusBar barStyle={isDark ? "light-content" : "dark-content"} backgroundColor="transparent" translucent />

        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            style={[styles.iconBtn, { backgroundColor: theme.glass, borderColor: theme.glassBorder }]}
            onPress={onBack}
          >
            <Text style={[styles.iconBtnText, { color: theme.accent }]}>←</Text>
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: theme.textPrimary }]}>My Profile</Text>
          {/* Dark mode toggle */}
          <TouchableOpacity
            style={[styles.iconBtn, { backgroundColor: theme.glass, borderColor: theme.glassBorder }]}
            onPress={toggleDark}
          >
            <Text style={styles.iconBtnText}>{isDark ? "☀️" : "🌙"}</Text>
          </TouchableOpacity>
        </View>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Avatar */}
          <View style={styles.avatarWrap}>
            <TouchableOpacity onPress={pickProfilePicture} activeOpacity={0.85}>
              <View style={[styles.avatarCircle, { backgroundColor: theme.accent }]}>
                {profilePicUri ? (
                  <Image source={{ uri: profilePicUri }} style={styles.avatarImage} />
                ) : (
                  <Text style={styles.avatarEmoji}>👤</Text>
                )}
              </View>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.cameraBtn, { backgroundColor: theme.cardBg, borderColor: theme.glassBorder }]}
              onPress={pickProfilePicture}
            >
              <Text style={styles.cameraBtnIcon}>📷</Text>
            </TouchableOpacity>
          </View>

          <Text style={[styles.hiName, { color: theme.textPrimary }]}>Hi, {local.fullName || "User"}</Text>
          <Text style={[styles.hiSub, { color: theme.textMuted }]}>Update your personal information</Text>

          {/* Profile fields card */}
          <View style={[styles.card, { backgroundColor: theme.cardBg, borderColor: theme.glassBorder }]}>
            <ProfileRow icon="👤" iconBg="#EDE8FF" label="Full Name"     value={local.fullName}    onPress={() => setEditField("fullName")} />
            <View style={[styles.divider, { backgroundColor: theme.divider }]} />
            <ProfileRow icon="✉️" iconBg="#D6EEFF" label="Email Address" value={local.email}       onPress={() => setEditField("email")} />
            <View style={[styles.divider, { backgroundColor: theme.divider }]} />
            <ProfileRow icon="🏠" iconBg="#D6F5E3" label="Home Address"  value={local.homeAddress} onPress={() => setEditField("homeAddress")} />
            <View style={[styles.divider, { backgroundColor: theme.divider }]} />
            <ProfileRow icon="📅" iconBg="#FFE8E8" label="Birthday"      value={local.birthday}    onPress={() => setEditField("birthday")} />
            <View style={[styles.divider, { backgroundColor: theme.divider }]} />
            <ProfileRow icon="🎂" iconBg="#FFF3D6" label="Age"           value={age}               onPress={() => {}} readonly />
            <View style={[styles.divider, { backgroundColor: theme.divider }]} />
            <ProfileRow icon="⚧️" iconBg="#EDE8FF" label="Gender"        value={local.gender}      onPress={() => setEditField("gender")} />

            <TouchableOpacity
              style={[styles.saveBtn, { backgroundColor: dirty ? theme.accent : theme.accent + "55" }]}
              onPress={handleSave}
              activeOpacity={0.85}
            >
              <Text style={styles.saveBtnIcon}>💾</Text>
              <Text style={styles.saveBtnText}>Save Changes</Text>
            </TouchableOpacity>
          </View>

          {/* Appearance card */}
          <View style={[styles.card, { backgroundColor: theme.cardBg, borderColor: theme.glassBorder }]}>
            {/* Theme presets */}
            <ThemePicker />

            <View style={[styles.divider, { backgroundColor: theme.divider, marginVertical: 14 }]} />

            {/* Wallpaper picker */}
            <WallpaperPicker />
          </View>
        </ScrollView>

        {/* Edit modal */}
        {editField && currentField && (
          <EditFieldModal
            visible={!!editField}
            label={currentField.label}
            value={local[editField]}
            placeholder={currentField.placeholder}
            onSave={(val) => update(editField, val)}
            onClose={() => setEditField(null)}
          />
        )}
      </SafeAreaView>
    </View>
  );
};

export default ProfileScreen;

// ── Styles ────────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  safe: { flex: 1 },

  header: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: 18, paddingVertical: 14, paddingTop: 22,
  },
  iconBtn: {
    width: 44, height: 44, borderRadius: 14, borderWidth: 1,
    alignItems: "center", justifyContent: "center",
  },
  iconBtnText: { fontSize: 18, fontWeight: "700" },
  headerTitle: { fontSize: 20, fontWeight: "900" },

  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: 18, paddingBottom: 40, alignItems: "center", gap: 16 },

  avatarWrap:   { position: "relative", marginTop: 4 },
  avatarCircle: {
    width: 106, height: 106, borderRadius: 53,
    alignItems: "center", justifyContent: "center",
    borderWidth: 4, borderColor: "rgba(255,255,255,0.7)",
    shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.35, shadowRadius: 16, elevation: 10,
    overflow: "hidden",
  },
  avatarImage: { width: 106, height: 106, borderRadius: 53 },
  avatarEmoji: { fontSize: 50 },
  cameraBtn: {
    position: "absolute", bottom: 0, right: -4,
    width: 34, height: 34, borderRadius: 17,
    borderWidth: 2, alignItems: "center", justifyContent: "center",
    shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 4, elevation: 4,
  },
  cameraBtnIcon: { fontSize: 16 },

  hiName: { fontSize: 22, fontWeight: "900", textAlign: "center" },
  hiSub:  { fontSize: 13, textAlign: "center", marginTop: 2 },

  card: {
    width: "100%", borderRadius: 22, padding: 18,
    borderWidth: 1, gap: 2,
    shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.08, shadowRadius: 12, elevation: 0,
  },
  divider: { height: 1, marginVertical: 2 },

  saveBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: 10, marginTop: 16, borderRadius: 16, paddingVertical: 15,
  },
  saveBtnIcon: { fontSize: 18 },
  saveBtnText: { fontSize: 15, fontWeight: "800", color: "#fff", letterSpacing: 0.3 },
});
