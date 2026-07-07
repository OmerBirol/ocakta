import { useState } from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "../components/ui";
import { COLORS } from "../config";
import { useAuth } from "../context/AuthContext";
import { updateProfile } from "../api/users";

export default function WelcomeScreen({ navigation }) {
  const { user, token, updateUser, clearPendingWelcome } = useAuth();
  const [username, setUsername] = useState(user?.username || "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function finish(skipUsername) {
    clearPendingWelcome?.();
    navigation.reset({ index: 0, routes: [{ name: "MainTabs" }] });
  }

  async function handleStart() {
    setError("");
    setLoading(true);
    try {
      if (username.trim() && username.trim() !== user?.username) {
        await updateProfile(user.id, { username: username.trim() }, token);
        updateUser({ username: username.trim() });
      }
      await finish();
    } catch (e) {
      setError(e.message || "Kullanıcı adı güncellenemedi");
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.card}>
        <Text style={styles.brand}>Ocakta</Text>
        <Text style={styles.title}>Hoş geldin, {user?.displayName || "şef"}!</Text>
        <Text style={styles.subtitle}>
          Hesabın hazır. İstersen kullanıcı adını düzenleyebilirsin.
        </Text>

        <Text style={styles.label}>Kullanıcı adı</Text>
        <TextInput style={styles.input} value={username} onChangeText={setUsername} autoCapitalize="none" />

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Button title="Ocakta'ya başla" onPress={handleStart} loading={loading} />
        <Button title="Şimdilik geç" variant="outline" onPress={() => finish(true)} style={{ marginTop: 10 }} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background, padding: 24, justifyContent: "center" },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 20,
    padding: 24,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  brand: { fontSize: 22, fontWeight: "800", color: COLORS.primary, marginBottom: 12 },
  title: { fontSize: 24, fontWeight: "800", color: COLORS.text, marginBottom: 8 },
  subtitle: { color: COLORS.muted, lineHeight: 22, marginBottom: 20 },
  label: { fontSize: 13, fontWeight: "600", color: COLORS.muted, marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    marginBottom: 12,
    backgroundColor: "#fff",
  },
  error: { color: COLORS.danger, marginBottom: 10 },
});
