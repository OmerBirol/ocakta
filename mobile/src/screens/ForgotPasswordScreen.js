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
import { forgotPassword } from "../api/auth";

export default function ForgotPasswordScreen({ navigation }) {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  async function handleSubmit() {
    setError("");
    setLoading(true);
    try {
      await forgotPassword(email.trim());
      setSent(true);
    } catch (e) {
      setError(e.message || "İstek gönderilemedi");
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
        <Text style={styles.title}>Şifremi unuttum</Text>
        <Text style={styles.subtitle}>
          E-posta adresine sıfırlama bağlantısı gönderilir.
        </Text>

        {sent ? (
          <View style={styles.successBox}>
            <Text style={styles.successText}>
              Talebin alındı. E-postanı kontrol et; bağlantıdaki token ile şifreni sıfırlayabilirsin.
            </Text>
            <Button
              title="Token ile sıfırla"
              onPress={() => navigation.navigate("ResetPassword")}
              style={{ marginTop: 16 }}
            />
          </View>
        ) : (
          <View style={styles.form}>
            <Text style={styles.label}>E-posta</Text>
            <TextInput
              style={styles.input}
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              placeholder="ornek@ocakta.com"
            />
            {error ? <Text style={styles.error}>{error}</Text> : null}
            <Button title="Gönder" onPress={handleSubmit} loading={loading} />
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
