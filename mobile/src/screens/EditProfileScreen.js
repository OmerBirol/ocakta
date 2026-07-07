import { useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "../components/ui";
import GoogleSignInButton from "../components/GoogleSignInButton";
import { COLORS } from "../config";
import { useAuth } from "../context/AuthContext";
import { deleteAccount, updateProfile } from "../api/users";

const BANNER_COLORS = ["#c45c26", "#4a7c59", "#3498db", "#9b59b6", "#e74c3c", "#16a085"];

export default function EditProfileScreen({ navigation }) {
  const { user, token, logout, updateUser } = useAuth();
  const [displayName, setDisplayName] = useState(user?.displayName || "");
  const [username, setUsername] = useState(user?.username || "");
  const [bio, setBio] = useState(user?.bio || "");
  const [avatarEmoji, setAvatarEmoji] = useState(user?.avatarEmoji || "🍳");
  const [bannerColor, setBannerColor] = useState(user?.bannerColor || COLORS.primary);
  const [password, setPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const [deleteError, setDeleteError] = useState("");

  const hasGoogle = user?.hasGoogleAuth;

  async function handleSave() {
    setError("");
    setSaving(true);
    try {
      await updateProfile(
        user.id,
        { displayName, username, bio, avatarEmoji, bannerColor },
        token
      );
      updateUser({ displayName, username, bio, avatarEmoji, bannerColor });
      navigation.goBack();
    } catch (e) {
      setError(e.message || "Profil güncellenemedi");
    } finally {
      setSaving(false);
    }
  }

  function confirmDelete() {
    Alert.alert(
      "Hesabı sil",
      hasGoogle
        ? "Şifreni gir veya Google ile doğrula. Bu işlem geri alınamaz."
        : "Bu işlem geri alınamaz. Devam etmek için şifreni gir.",
      [
        { text: "İptal", style: "cancel" },
        {
          text: "Sil",
          style: "destructive",
          onPress: () => handleDelete({ password: password || undefined }),
        },
      ]
    );
  }

  async function handleDelete({ password: pwd, googleIdToken } = {}) {
    setDeleting(true);
    setDeleteError("");
    try {
      await deleteAccount(user.id, { password: pwd, googleIdToken }, token);
      await logout();
    } catch (e) {
      setDeleteError(e.message || "Hesap silinemedi");
      Alert.alert("Hata", e.message || "Hesap silinemedi");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <SafeAreaView style={styles.container} edges={["bottom"]}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView contentContainerStyle={styles.scroll}>
          <Text style={styles.label}>Görünen ad</Text>
          <TextInput style={styles.input} value={displayName} onChangeText={setDisplayName} />

          <Text style={styles.label}>Kullanıcı adı</Text>
          <TextInput
            style={styles.input}
            value={username}
            onChangeText={setUsername}
            autoCapitalize="none"
          />

          <Text style={styles.label}>Bio</Text>
          <TextInput
            style={[styles.input, styles.bioInput]}
            value={bio}
            onChangeText={setBio}
            multiline
            maxLength={300}
          />

          <Text style={styles.label}>Avatar emoji</Text>
          <TextInput style={styles.input} value={avatarEmoji} onChangeText={setAvatarEmoji} maxLength={4} />

          <Text style={styles.label}>Banner rengi</Text>
          <View style={styles.colorRow}>
            {BANNER_COLORS.map((c) => (
              <Pressable
                key={c}
                onPress={() => setBannerColor(c)}
                style={[
                  styles.colorSwatch,
                  { backgroundColor: c },
                  bannerColor === c && styles.colorSwatchActive,
                ]}
              />
            ))}
          </View>

          {error ? <Text style={styles.error}>{error}</Text> : null}

          <Button title="Kaydet" onPress={handleSave} loading={saving} style={{ marginTop: 8 }} />

          <View style={styles.dangerZone}>
            <Text style={styles.dangerTitle}>Tehlikeli bölge</Text>
            <Text style={styles.label}>Şifre (hesap silmek için)</Text>
            <TextInput
              style={styles.input}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              placeholder={hasGoogle ? "İsteğe bağlı" : "••••••••"}
            />
            {hasGoogle ? (
              <>
                <Text style={styles.dangerHint}>
                  Google ile giriş yaptığın için şifre veya Google ile doğrulayabilirsin.
                </Text>
                <GoogleSignInButton
                  mode="delete"
                  showDivider={false}
                  label="Google ile doğrula ve sil"
                  onToken={(idToken) => handleDelete({ googleIdToken: idToken })}
                  onError={setDeleteError}
                  disabled={deleting}
                />
              </>
            ) : null}
            {deleteError ? <Text style={styles.error}>{deleteError}</Text> : null}
            <Button
              title="Hesabı sil"
              variant="danger"
              onPress={() => {
                if (!password) {
                  Alert.alert("Şifre gerekli", "Hesabı silmek için şifreni yaz.");
                  return;
                }
                confirmDelete();
              }}
              loading={deleting}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  scroll: { padding: 20 },
  label: { fontSize: 13, fontWeight: "600", color: COLORS.muted, marginBottom: 6, marginTop: 12 },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    backgroundColor: COLORS.card,
  },
  bioInput: { minHeight: 80, textAlignVertical: "top" },
  colorRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 4 },
  colorSwatch: { width: 40, height: 40, borderRadius: 20, padding: 0 },
  colorSwatchActive: { borderWidth: 3, borderColor: COLORS.text },
  error: { color: COLORS.danger, marginTop: 10 },
  dangerZone: {
    marginTop: 32,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.danger,
    backgroundColor: "#fff5f5",
  },
  dangerTitle: { fontSize: 16, fontWeight: "700", color: COLORS.danger, marginBottom: 8 },
  dangerHint: { fontSize: 14, color: COLORS.muted, marginBottom: 12, lineHeight: 20 },
});
