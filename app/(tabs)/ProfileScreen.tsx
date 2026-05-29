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
export interface UserProfile {
  fullName: string;
  email: string;
  homeAddress: string;
  birthday: string; // DD/MM/YYYY
  gender: string;
}

// ── Age calculator ─────────────────────────────────────────────────────────────
const calcAge = (birthday: string): string => {
  // Accepts DD/MM/YYYY or DD May YYYY style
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

// ── Field editor modal ─────────────────────────────────────────────────────────
interface EditFieldModalProps {
  visible: boolean;
  label: string;
  value: string;
  placeholder: string;
  onSave: (val: string) => void;
  onClose: () => void;
}

const EditFieldModal: React.FC<EditFieldModalProps> = ({
  visible, label, value, placeholder, onSave, onClose,
}) => {
  const [text, setText] = useState(value);
  React.useEffect(() => { if (visible) setText(value); }, [visible, value]);

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={mStyles.overlay}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <View style={mStyles.card}>
          <View style={mStyles.handle} />
          <Text style={mStyles.title}>Edit {label}</Text>
          <TextInput
            style={mStyles.input}
            value={text}
            onChangeText={setText}
            placeholder={placeholder}
            placeholderTextColor="#ADADBE"
            autoFocus
          />
          {label === "Birthday" && (
            <Text style={mStyles.hint}>Format: DD/MM/YYYY  e.g. 26/05/2000</Text>
          )}
          <View style={mStyles.actions}>
            <TouchableOpacity style={mStyles.cancelBtn} onPress={onClose}>
              <Text style={mStyles.cancelText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[mStyles.saveBtn, !text.trim() && mStyles.saveBtnDisabled]}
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
  overlay:    { flex: 1, backgroundColor: "rgba(26,26,46,0.45)", justifyContent: "flex-end" },
  card:       { backgroundColor: "#fff", borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, gap: 14 },
  handle:     { width: 40, height: 4, borderRadius: 2, backgroundColor: "#E0DBF8", alignSelf: "center" },
  title:      { fontSize: 19, fontWeight: "800", color: "#1A1A2E" },
  input:      { backgroundColor: "#F4F2FC", borderRadius: 14, paddingHorizontal: 16, paddingVertical: 13, fontSize: 15, color: "#1A1A2E", borderWidth: 1.5, borderColor: "#E0DBF8" },
  hint:       { fontSize: 12, color: "#9090A8", marginTop: -6 },
  actions:    { flexDirection: "row", gap: 12 },
  cancelBtn:  { flex: 1, paddingVertical: 14, borderRadius: 14, backgroundColor: "#F4F2FC", alignItems: "center" },
  cancelText: { fontSize: 15, fontWeight: "700", color: "#7B5EA7" },
  saveBtn:    { flex: 1, paddingVertical: 14, borderRadius: 14, backgroundColor: "#7B5EA7", alignItems: "center" },
  saveBtnDisabled: { backgroundColor: "#C8C4E8" },
  saveText:   { fontSize: 15, fontWeight: "700", color: "#fff" },
});

// ── Profile row ────────────────────────────────────────────────────────────────
interface ProfileRowProps {
  icon: string;
  iconBg: string;
  label: string;
  value: string;
  onPress: () => void;
  readonly?: boolean;
}

const ProfileRow: React.FC<ProfileRowProps> = ({ icon, iconBg, label, value, onPress, readonly }) => (
  <TouchableOpacity
    style={pStyles.row}
    onPress={onPress}
    activeOpacity={readonly ? 1 : 0.7}
  >
    <View style={[pStyles.rowIcon, { backgroundColor: iconBg }]}>
      <Text style={pStyles.rowIconText}>{icon}</Text>
    </View>
    <View style={pStyles.rowMeta}>
      <Text style={pStyles.rowLabel}>{label}</Text>
      <Text style={pStyles.rowValue} numberOfLines={1}>{value || "—"}</Text>
    </View>
    {!readonly && <Text style={pStyles.chevron}>›</Text>}
  </TouchableOpacity>
);

const pStyles = StyleSheet.create({
  row:          { flexDirection: "row", alignItems: "center", paddingVertical: 14, gap: 14 },
  rowIcon:      { width: 46, height: 46, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  rowIconText:  { fontSize: 22 },
  rowMeta:      { flex: 1 },
  rowLabel:     { fontSize: 15, fontWeight: "700", color: "#1A1A2E" },
  rowValue:     { fontSize: 13, color: "#9090A8", marginTop: 2 },
  chevron:      { fontSize: 22, color: "#ADADBE", fontWeight: "700" },
});

// ── Props ──────────────────────────────────────────────────────────────────────
interface ProfileScreenProps {
  profile: UserProfile;
  onSave: (p: UserProfile) => void;
  onBack?: () => void;
}

// ── Main Screen ────────────────────────────────────────────────────────────────
const ProfileScreen: React.FC<ProfileScreenProps> = ({ profile, onSave, onBack }) => {
  const [local, setLocal]       = useState<UserProfile>(profile);
  const [editField, setEditField] = useState<keyof UserProfile | null>(null);
  const [dirty, setDirty]       = useState(false);

  const update = (key: keyof UserProfile, val: string) => {
    setLocal((p) => ({ ...p, [key]: val }));
    setDirty(true);
  };

  const handleSave = () => {
    onSave(local);
    setDirty(false);
    Alert.alert("Saved", "Your profile has been updated ✅");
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

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="dark-content" backgroundColor="#EEF0FA" />

      {/* ── Header ── */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.iconBtn} onPress={onBack}>
          <Text style={styles.iconBtnText}>←</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>My Profile</Text>
        <View style={styles.iconBtn} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Avatar ── */}
        <View style={styles.avatarWrap}>
          <View style={styles.avatarCircle}>
            <Text style={styles.avatarEmoji}>👤</Text>
          </View>
          <TouchableOpacity style={styles.cameraBtn}>
            <Text style={styles.cameraBtnIcon}>📷</Text>
          </TouchableOpacity>
        </View>

        {/* ── Name & subtitle ── */}
        <Text style={styles.hiName}>Hi, {local.fullName || "User's Name"}</Text>
        <Text style={styles.hiSub}>Update your personal information</Text>

        {/* ── Fields card ── */}
        <View style={styles.card}>

          <ProfileRow
            icon="👤" iconBg="#EDE8FF"
            label="Full Name" value={local.fullName}
            onPress={() => setEditField("fullName")}
          />
          <View style={styles.divider} />

          <ProfileRow
            icon="✉️" iconBg="#D6EEFF"
            label="Email Address" value={local.email}
            onPress={() => setEditField("email")}
          />
          <View style={styles.divider} />

          <ProfileRow
            icon="🏠" iconBg="#D6F5E3"
            label="Home Address" value={local.homeAddress}
            onPress={() => setEditField("homeAddress")}
          />
          <View style={styles.divider} />

          <ProfileRow
            icon="📅" iconBg="#FFE8E8"
            label="Birthday" value={local.birthday}
            onPress={() => setEditField("birthday")}
          />
          <View style={styles.divider} />

          {/* Age — read-only, auto calculated */}
          <ProfileRow
            icon="🎂" iconBg="#FFF3D6"
            label="Age" value={age}
            onPress={() => {}}
            readonly
          />
          <View style={styles.divider} />

          <ProfileRow
            icon="⚧️" iconBg="#EDE8FF"
            label="Gender" value={local.gender}
            onPress={() => setEditField("gender")}
          />

          {/* ── Save button ── */}
          <TouchableOpacity
            style={[styles.saveBtn, !dirty && styles.saveBtnMuted]}
            onPress={handleSave}
            activeOpacity={0.85}
          >
            <Text style={styles.saveBtnIcon}>💾</Text>
            <Text style={styles.saveBtnText}>Save Changes</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* ── Edit modal ── */}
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
  );
};

export default ProfileScreen;

// ── Styles ─────────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#EEF0FA" },

  header: {
    flexDirection: "row", alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18, paddingVertical: 14, paddingTop:50,
  },
  iconBtn: {
    width: 44, height: 44, borderRadius: 14,
    backgroundColor: "#fff", alignItems: "center", justifyContent: "center",
    shadowColor: "#6C63FF", shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08, shadowRadius: 6, elevation: 2,
  },
  iconBtnText: { fontSize: 18, color: "#6C63FF", fontWeight: "700" },
  headerTitle: { fontSize: 22, fontWeight: "800", color: "#1A1A2E" },

  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: 18, paddingBottom: 32, alignItems: "center" },

  // Avatar
  avatarWrap:   { position: "relative", marginBottom: 16, marginTop: 8 },
  avatarCircle: {
    width: 110, height: 110, borderRadius: 55,
    backgroundColor: "#7B5EA7",
    alignItems: "center", justifyContent: "center",
    borderWidth: 4, borderColor: "#fff",
    shadowColor: "#7B5EA7", shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3, shadowRadius: 14, elevation: 8,
  },
  avatarEmoji: { fontSize: 52 },
  cameraBtn: {
    position: "absolute", bottom: 0, right: -4,
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: "#fff", alignItems: "center", justifyContent: "center",
    borderWidth: 2, borderColor: "#EEF0FA",
    shadowColor: "#000", shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1, shadowRadius: 4, elevation: 4,
  },
  cameraBtnIcon: { fontSize: 18 },

  // Name
  hiName: { fontSize: 24, fontWeight: "800", color: "#1A1A2E", textAlign: "center" },
  hiSub:  { fontSize: 14, color: "#9090A8", marginTop: 4, marginBottom: 20, textAlign: "center" },

  // Card
  card: {
    width: "100%", backgroundColor: "#fff", borderRadius: 24, padding: 18,
    shadowColor: "#6C63FF", shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08, shadowRadius: 12, elevation: 3,
  },
  divider: { height: 1, backgroundColor: "#F0F0F8", marginVertical: 2 },

  // Save button
  saveBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: 10, marginTop: 20, borderRadius: 18, paddingVertical: 16,
    backgroundColor: "#7B5EA7",
    shadowColor: "#FF6B8A", shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25, shadowRadius: 10, elevation: 5,
  },
  saveBtnMuted: { backgroundColor: "#C8C4E8", shadowOpacity: 0 },
  saveBtnIcon: { fontSize: 20 },
  saveBtnText: { fontSize: 16, fontWeight: "800", color: "#fff", letterSpacing: 0.5 },
});
