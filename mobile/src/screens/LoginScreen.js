import { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { COLORS, getApiBase } from "../config";
import GoogleSignInButton from "../components/GoogleSignInButton";
import { useAuth } from "../context/AuthContext";

export default function LoginScreen({ navigation }) {
  const { login, completeGoogleAuth } = useAuth();
  const [loginValue, setLoginValue] = useState("elif@ocakta.com");
  const [password, setPassword] = useState("ocakta123");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleLogin() {
    setError("");
    setLoading(true);
    try {
      await login(loginValue.trim(), password);
    } catch (e) {
      setError(e.message || "Giris basarisiz");
    } finally {
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <View style={styles.hero}>
        <Text style={styles.logo}>Ocakta</Text>
        <Text style={styles.subtitle}>Evde yemek yapanlarin tarif platformu</Text>
      </View>

      <View style={styles.form}>
        <Text style={styles.label}>E-posta veya telefon</Text>
        <TextInput
          style={styles.input}
          value={loginValue}
          onChangeText={setLoginValue}
          autoCapitalize="none"
          placeholder="ornek@ocakta.com veya 05xx..."
        />

        <Text style={styles.label}>Sifre</Text>
        <TextInput
          style={styles.input}
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          placeholder="••••••••"
        />

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Pressable style={styles.button} onPress={handleLogin} disabled={loading}>
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.buttonText}>Giriş yap</Text>
          )}
        </Pressable>

        <Pressable onPress={() => navigation.navigate("ForgotPassword")}>
          <Text style={styles.link}>Şifremi unuttum</Text>
        </Pressable>

        <Pressable onPress={() => navigation.navigate("Register")}>
          <Text style={styles.linkBold}>Hesabın yok mu? Kayıt ol</Text>
        </Pressable>

        <GoogleSignInButton intent="login" onSuccess={completeGoogleAuth} onError={setError} disabled={loading} />

        <Text style={styles.hint}>Demo: elif@ocakta.com / ocakta123</Text>
        <Text style={styles.apiHint}>API: {getApiBase()}</Text>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
    padding: 24,
    justifyContent: "center",
  },
  hero: {
    alignItems: "center",
    marginBottom: 32,
  },
  logo: {
    fontSize: 32,
    fontWeight: "800",
    color: COLORS.primary,
    marginBottom: 8,
  },
  title: {
    display: "none",
  },
  subtitle: {
    marginTop: 8,
    fontSize: 15,
    color: COLORS.muted,
    textAlign: "center",
  },
  form: {
    backgroundColor: COLORS.card,
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  label: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.muted,
    marginBottom: 6,
  },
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
  button: {
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
    marginTop: 4,
  },
  buttonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "700",
  },
  error: {
    color: "#c0392b",
    marginBottom: 10,
    fontSize: 14,
  },
  hint: {
    marginTop: 14,
    textAlign: "center",
    color: COLORS.muted,
    fontSize: 13,
  },
  apiHint: {
    marginTop: 8,
    textAlign: "center",
    color: COLORS.muted,
    fontSize: 11,
  },
  link: {
    marginTop: 14,
    textAlign: "center",
    color: COLORS.muted,
    fontSize: 14,
  },
  linkBold: {
    marginTop: 10,
    textAlign: "center",
    color: COLORS.primary,
    fontSize: 14,
    fontWeight: "700",
  },
});
