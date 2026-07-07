import { useState } from "react";
import {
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
import { COLORS } from "../config";
import { useAuth } from "../context/AuthContext";

export default function VerifyScreen({ navigation, route }) {
  const { pendingVerify, submitVerificationCode, resendCode, user, clearPendingVerify } = useAuth();
  const channel = route.params?.channel || pendingVerify?.channel || "email";
  const canSkip = Boolean(pendingVerify) && !route.params?.canGoBack;
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [devHint, setDevHint] = useState(route.params?.devCode || pendingVerify?.devCode || "");

  const hint =
    channel === "phone"
      ? "Telefonuna gönderilen 6 haneli kodu gir."
      : "E-posta adresine gönderilen 6 haneli kodu gir.";

  async function handleVerify() {
    setError("");
    setLoading(true);
    try {
      await submitVerificationCode(code.trim());
      const redirect = route.params?.redirect;
      if (redirect) {
        navigation.replace(redirect);
      } else {
        navigation.replace("MainTabs");
      }
    } catch (e) {
      setError(e.message || "Doğrulama başarısız");
    } finally {
      setLoading(false);
    }
  }

  async function handleResend() {
    try {
      const result = await resendCode();
      if (result.devCode) setDevHint(result.devCode);
    } catch (e) {
      setError(e.message);
    }
  }

  function handleSkip() {
    clearPendingVerify();
    navigation.replace("MainTabs");
  }

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll}>
          <Text style={styles.title}>Hesabını doğrula</Text>
          <Text style={styles.subtitle}>{hint}</Text>
          {user?.displayName ? (
            <Text style={styles.user}>Merhaba {user.displayName}</Text>
          ) : null}

          <TextInput
            style={styles.codeInput}
            value={code}
            onChangeText={setCode}
            placeholder="000000"
            keyboardType="number-pad"
            maxLength={6}
            textAlign="center"
          />

          {devHint ? <Text style={styles.devHint}>Geliştirme kodu: {devHint}</Text> : null}
          {error ? <Text style={styles.error}>{error}</Text> : null}

          <Button title="Doğrula" onPress={handleVerify} loading={loading} />
          <Button title="Yeni kod gönder" variant="outline" onPress={handleResend} style={{ marginTop: 10 }} />
          {canSkip ? (
            <Pressable onPress={handleSkip} style={styles.skipBtn}>
              <Text style={styles.skipText}>Daha sonra</Text>
            </Pressable>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  scroll: { padding: 24 },
  title: { fontSize: 26, fontWeight: "800", color: COLORS.text },
  subtitle: { color: COLORS.muted, marginTop: 8, marginBottom: 20, lineHeight: 22 },
  user: { color: COLORS.text, marginBottom: 16, fontWeight: "600" },
  codeInput: {
    fontSize: 28,
    letterSpacing: 8,
    fontWeight: "700",
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingVertical: 16,
    marginBottom: 16,
  },
  devHint: { color: COLORS.primary, fontSize: 13, marginBottom: 12 },
  error: { color: COLORS.danger, marginBottom: 12 },
  skipBtn: { marginTop: 16, alignItems: "center", paddingVertical: 8 },
  skipText: { color: COLORS.muted, fontSize: 15, fontWeight: "600" },
});
