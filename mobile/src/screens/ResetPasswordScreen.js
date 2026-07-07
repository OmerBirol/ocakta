import { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "../components/ui";
import { COLORS } from "../config";
import { resetPassword } from "../api/auth";

export default function ResetPasswordScreen({ navigation, route }) {
  const [token, setToken] = useState(route.params?.token || "");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  async function handleSubmit() {
    setError("");
    if (password.length < 6) {
      setError("Şifre en az 6 karakter olmalı");
      return;
    }
    if (password !== confirm) {
      setError("Şifreler eşleşmiyor");
      return;
    }
    setLoading(true);
    try {
      await resetPassword(token.trim(), password);
      setDone(true);
    } catch (e) {
      setError(e.message || "Şifre sıfırlanamadı");
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView style={styles.container} edges={["bottom"]}>
      <KeyboardAvoidingView
        style={styles.inner}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <Text style={styles.title}>Yeni şifre</Text>
        <Text style={styles.subtitle}>
          E-postadaki bağlantıdan aldığın token'ı yapıştır.
        </Text>

        {done ? (
          <View style={styles.successBox}>
            <Text style={styles.successText}>Şifren güncellendi. Giriş yapabilirsin.</Text>
            <Button
              title="Giriş yap"
              onPress={() => navigation.navigate("Login")}
              style={{ marginTop: 16 }}
            />
          </View>
        ) : (
          <View style={styles.form}>
            <Text style={styles.label}>Token</Text>
            <TextInput
              style={styles.input}
              value={token}
              onChangeText={setToken}
              autoCapitalize="none"
              placeholder="Sıfırlama token'ı"
            />
            <Text style={styles.label}>Yeni şifre</Text>
            <TextInput
              style={styles.input}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              placeholder="••••••••"
            />
            <Text style={styles.label}>Şifre tekrar</Text>
            <TextInput
              style={styles.input}
              value={confirm}
              onChangeText={setConfirm}
              secureTextEntry
              placeholder="••••••••"
            />
            {error ? <Text style={styles.error}>{error}</Text> : null}
            <Button title="Şifreyi güncelle" onPress={handleSubmit} loading={loading} />
          </View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  inner: { flex: 1, padding: 24 },
  title: { fontSize: 24, fontWeight: "800", color: COLORS.text },
  subtitle: { marginTop: 8, fontSize: 15, color: COLORS.muted, lineHeight: 22 },
  form: {
    marginTop: 24,
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  label: { fontSize: 13, fontWeight: "600", color: COLORS.muted, marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 14,
    fontSize: 16,
    backgroundColor: "#fff",
  },
  error: { color: COLORS.danger, marginBottom: 10 },
  successBox: {
    marginTop: 24,
    backgroundColor: COLORS.primarySoft,
    borderRadius: 16,
    padding: 20,
  },
  successText: { fontSize: 15, color: COLORS.text, lineHeight: 22 },
});
