import { useEffect, useState } from "react";
import {
  Alert,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { Button } from "../components/ui";
import GoogleSignInButton from "../components/GoogleSignInButton";
import { COLORS, getApiOrigin } from "../config";
import { useAuth } from "../context/AuthContext";
import { useNotifications } from "../context/NotificationContext";
import { getSettings, setSetting, DEFAULT_SETTINGS } from "../utils/settings";
import { savePantryIngredients } from "../utils/pantry";
import { clearRecentSearches } from "../utils/recentSearches";

const APP_VERSION = "1.0.0";

function Row({ icon, label, value, onPress, danger, right }) {
  return (
    <Pressable
      style={styles.row}
      onPress={onPress}
      disabled={!onPress}
      android_ripple={onPress ? { color: COLORS.border } : undefined}
    >
      <Ionicons name={icon} size={20} color={danger ? COLORS.danger : COLORS.primary} />
      <View style={{ flex: 1 }}>
        <Text style={[styles.rowLabel, danger && { color: COLORS.danger }]}>{label}</Text>
        {value ? <Text style={styles.rowValue}>{value}</Text> : null}
      </View>
      {right}
      {onPress && !right ? (
        <Ionicons name="chevron-forward" size={18} color={COLORS.muted} />
      ) : null}
    </Pressable>
  );
}

export default function SettingsScreen({ navigation }) {
  const { user, token, logout, linkGoogle, updateUser } = useAuth();
  const { setEnabled } = useNotifications();
  const [prefs, setPrefs] = useState(DEFAULT_SETTINGS);
  const [linkError, setLinkError] = useState("");

  useEffect(() => {
    getSettings(token).then(setPrefs);
  }, [token]);

  async function togglePref(key, value) {
    setPrefs((prev) => ({ ...prev, [key]: value }));
    await setSetting(key, value, token);
    if (key === "notificationsEnabled" && typeof setEnabled === "function") {
      setEnabled(value);
    }
  }

  function confirmClear(title, message, action) {
    Alert.alert(title, message, [
      { text: "Vazgeç", style: "cancel" },
      {
        text: "Temizle",
        style: "destructive",
        onPress: async () => {
          await action();
          Alert.alert("Tamam", "Temizlendi.");
        },
      },
    ]);
  }

  function confirmLogout() {
    Alert.alert("Çıkış yap", "Hesabından çıkmak istediğine emin misin?", [
      { text: "Vazgeç", style: "cancel" },
      { text: "Çıkış yap", style: "destructive", onPress: logout },
    ]);
  }

  return (
    <SafeAreaView style={styles.container} edges={["bottom"]}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.section}>Hesap</Text>
        <View style={styles.card}>
          <Row
            icon="person-circle-outline"
            label={user?.displayName || "Profilim"}
            value={user?.username ? `@${user.username}` : null}
            onPress={() => navigation.navigate("EditProfile")}
          />
          <View style={styles.divider} />
          <Row
            icon="create-outline"
            label="Profili düzenle"
            onPress={() => navigation.navigate("EditProfile")}
          />
          {user?.canLinkGoogle ? (
            <>
              <View style={styles.divider} />
              <GoogleSignInButton
                mode="link"
                showDivider={false}
                onToken={async (idToken) => {
                  setLinkError("");
                  try {
                    const mapped = await linkGoogle(idToken);
                    updateUser(mapped);
                    Alert.alert("Tamam", "Google hesabın bağlandı.");
                  } catch (e) {
                    setLinkError(e.message || "Bağlantı başarısız");
                  }
                }}
                onError={setLinkError}
              />
              {linkError ? <Text style={styles.linkError}>{linkError}</Text> : null}
            </>
          ) : null}
        </View>

        <Text style={styles.section}>Tercihler</Text>
        <View style={styles.card}>
          <Row
            icon="notifications-outline"
            label="Bildirimler"
            right={
              <Switch
                value={prefs.notificationsEnabled}
                onValueChange={(v) => togglePref("notificationsEnabled", v)}
                trackColor={{ true: COLORS.primary }}
              />
            }
          />
          <View style={styles.divider} />
          <Row
            icon="time-outline"
            label="Son aramaları kaydet"
            right={
              <Switch
                value={prefs.saveRecentSearches}
                onValueChange={(v) => togglePref("saveRecentSearches", v)}
                trackColor={{ true: COLORS.primary }}
              />
            }
          />
        </View>

        <Text style={styles.section}>Veriler</Text>
        <View style={styles.card}>
          <Row
            icon="time-outline"
            label="Son aramaları temizle"
            onPress={() =>
              confirmClear(
                "Son aramalar",
                "Tüm arama geçmişin silinsin mi?",
                async () => {
                  await clearRecentSearches("recipes", token);
                  await clearRecentSearches("users", token);
                }
              )
            }
          />
          <View style={styles.divider} />
          <Row
            icon="basket-outline"
            label="Kiler malzemelerini temizle"
            onPress={() =>
              confirmClear(
                "Evde ne var?",
                "Kayıtlı malzemelerin silinsin mi?",
                () => savePantryIngredients([], token)
              )
            }
          />
        </View>

        <Text style={styles.section}>Hakkında</Text>
        <View style={styles.card}>
          <Row icon="information-circle-outline" label="Sürüm" value={APP_VERSION} />
          <View style={styles.divider} />
          <Row icon="server-outline" label="Sunucu" value={getApiOrigin()} />
          <View style={styles.divider} />
          <Row
            icon="document-text-outline"
            label="KVKK aydınlatma metni"
            onPress={() => navigation.navigate("Kvkk")}
          />
        </View>

        <Button
          title="Çıkış yap"
          variant="outline"
          onPress={confirmLogout}
          style={{ marginTop: 24 }}
        />
        <Text style={styles.footer}>Ocakta · {APP_VERSION}</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 20, paddingBottom: 40 },
  section: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.muted,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginTop: 20,
    marginBottom: 8,
    marginLeft: 4,
  },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: "hidden",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  rowLabel: { fontSize: 15, fontWeight: "600", color: COLORS.text },
  rowValue: { fontSize: 13, color: COLORS.muted, marginTop: 2 },
  divider: { height: 1, backgroundColor: COLORS.border, marginLeft: 46 },
  linkGoogleWrap: { paddingHorizontal: 14, paddingVertical: 12 },
  linkGoogleHint: { fontSize: 13, color: COLORS.muted, marginBottom: 8, lineHeight: 18 },
  linkError: { color: COLORS.danger, fontSize: 13, marginBottom: 8 },
  footer: { textAlign: "center", color: COLORS.muted, fontSize: 12, marginTop: 24 },
});
