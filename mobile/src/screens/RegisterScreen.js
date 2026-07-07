import { useEffect, useState } from "react";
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
import GoogleSignInButton from "../components/GoogleSignInButton";
import { COLORS } from "../config";
import { useAuth } from "../context/AuthContext";
import { isKvkkRead } from "../utils/kvkk";

export default function RegisterScreen({ navigation }) {
  const { register, completeGoogleAuth } = useAuth();
  const [method, setMethod] = useState("email");
  const [displayName, setDisplayName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [kvkkAccepted, setKvkkAccepted] = useState(false);
  const [kvkkUnlocked, setKvkkUnlocked] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const unsub = navigation.addListener("focus", async () => {
      setKvkkUnlocked(await isKvkkRead());
    });
    return unsub;
  }, [navigation]);

  async function handleRegister() {
    setError("");
    if (!kvkkUnlocked) {
      setError("Önce KVKK metnini oku.");
      return;
    }
    if (!kvkkAccepted) {
      setError("KVKK metnini kabul etmelisin.");
      return;
    }
    setLoading(true);
    try {
      await register({
        registerMethod: method,
        email: method === "email" ? email.trim() : undefined,
        phone: method === "phone" ? phone.trim() : undefined,
        password,
        displayName,
        username,
        kvkkAccepted: true,
      });
    } catch (e) {
      setError(e.message || "Kayıt başarısız");
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll}>
          <Text style={styles.title}>Ocakta'ya katıl</Text>
          <Text style={styles.subtitle}>Tariflerini paylaş, keşfet, pişir</Text>

          <View style={styles.methodTabs}>
            <Pressable
              style={[styles.methodTab, method === "email" && styles.methodTabActive]}
              onPress={() => setMethod("email")}
            >
              <Text style={[styles.methodTabText, method === "email" && styles.methodTabTextActive]}>
                E-posta
              </Text>
            </Pressable>
            <Pressable
              style={[styles.methodTab, method === "phone" && styles.methodTabActive]}
              onPress={() => setMethod("phone")}
            >
              <Text style={[styles.methodTabText, method === "phone" && styles.methodTabTextActive]}>
                Telefon
              </Text>
            </Pressable>
          </View>

          <Field label="Adın" value={displayName} onChangeText={setDisplayName} />
          <Field label="Kullanıcı adı" value={username} onChangeText={setUsername} autoCapitalize="none" />
          {method === "email" ? (
            <Field
              label="E-posta"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
            />
          ) : (
            <Field label="Telefon" value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="05xx xxx xx xx" />
          )}
          <Field label="Şifre" value={password} onChangeText={setPassword} secureTextEntry />

          <View style={[styles.kvkk, !kvkkUnlocked && styles.kvkkLocked]}>
            <Pressable
              style={styles.kvkkRow}
              onPress={() => {
                if (!kvkkUnlocked) {
                  setError("Önce KVKK metnini açıp oku.");
                  return;
                }
                setKvkkAccepted((v) => !v);
              }}
            >
              <View style={[styles.checkbox, kvkkAccepted && styles.checkboxOn]}>
                {kvkkAccepted ? <Text style={styles.checkMark}>✓</Text> : null}
              </View>
              <Text style={styles.kvkkText}>
                <Text style={styles.kvkkLink} onPress={() => navigation.navigate("Kvkk")}>
                  KVKK aydınlatma metnini
                </Text>{" "}
                okudum ve kabul ediyorum.
              </Text>
            </Pressable>
            {!kvkkUnlocked ? (
              <Text style={styles.kvkkHint}>Onay kutusu, metni okuduktan sonra açılır.</Text>
            ) : null}
          </View>

          {error ? <Text style={styles.error}>{error}</Text> : null}

          <Button title="Kayıt ol" onPress={handleRegister} loading={loading} />

          <GoogleSignInButton
            intent="register"
            kvkkAccepted={kvkkAccepted && kvkkUnlocked}
            disabled={loading}
            onSuccess={completeGoogleAuth}
            onError={setError}
          />

          <Button title="Giriş yap" variant="outline" onPress={() => navigation.goBack()} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Field({ label, value, onChangeText, ...rest }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput style={styles.input} value={value} onChangeText={onChangeText} {...rest} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  scroll: { padding: 24 },
  title: { fontSize: 28, fontWeight: "800", color: COLORS.primary },
  subtitle: { color: COLORS.muted, marginBottom: 20, marginTop: 6 },
  methodTabs: { flexDirection: "row", gap: 8, marginBottom: 16 },
  methodTab: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    backgroundColor: COLORS.card,
  },
  methodTabActive: { borderColor: COLORS.primary, backgroundColor: COLORS.primarySoft },
  methodTabText: { fontWeight: "600", color: COLORS.muted },
  methodTabTextActive: { color: COLORS.primary },
  field: { marginBottom: 14 },
  label: { fontSize: 13, fontWeight: "600", color: COLORS.muted, marginBottom: 6 },
  input: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
  },
  kvkk: { marginVertical: 12 },
  kvkkLocked: { opacity: 0.85 },
  kvkkRow: { flexDirection: "row", gap: 10, alignItems: "flex-start" },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
  },
  checkboxOn: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  checkMark: { color: "#fff", fontSize: 14, fontWeight: "700" },
  kvkkText: { flex: 1, fontSize: 13, color: COLORS.muted, lineHeight: 20 },
  kvkkLink: { color: COLORS.primary, fontWeight: "600" },
  kvkkHint: { fontSize: 12, color: COLORS.primary, marginTop: 6 },
  error: { color: COLORS.danger, marginBottom: 12 },
});
