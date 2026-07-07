import { useEffect, useState } from "react";
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from "react-native";
import * as Google from "expo-auth-session/providers/google";
import * as WebBrowser from "expo-web-browser";
import { COLORS } from "../config";
import { fetchGoogleConfig, googleAuth } from "../api/auth";
import { translateAuthError } from "../utils/authErrors";

WebBrowser.maybeCompleteAuthSession();

const GOOGLE_LOGO =
  "https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg";

export default function GoogleSignInButton({
  intent = "login",
  mode = "auth",
  kvkkAccepted,
  onSuccess,
  onToken,
  onError,
  disabled,
  showDivider = true,
  label,
}) {
  const [config, setConfig] = useState(null);
  const [loading, setLoading] = useState(false);
  const clientId = process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID || config?.clientId;

  const [request, response, promptAsync] = Google.useIdTokenAuthRequest({
    clientId,
    iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID || clientId,
    androidClientId: process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID || clientId,
  });

  useEffect(() => {
    fetchGoogleConfig()
      .then((data) => setConfig(data))
      .catch(() => setConfig({ enabled: false }));
  }, []);

  useEffect(() => {
    if (!response) return;
    if (response.type === "cancel" || response.type === "dismiss") {
      onError?.(translateAuthError("access_denied", "access_denied"));
      return;
    }
    if (response.type === "error") {
      const code = response.params?.error || response.error?.code;
      onError?.(translateAuthError(response.error?.message, code));
      return;
    }
    if (response.type !== "success") return;

    const idToken = response.params?.id_token || response.authentication?.idToken;
    if (!idToken) {
      onError?.("Google kimlik bilgisi alınamadı.");
      return;
    }

    (async () => {
      setLoading(true);
      try {
        if (mode === "link" || mode === "delete") {
          await onToken?.(idToken);
        } else {
          const data = await googleAuth({
            idToken,
            intent,
            kvkkAccepted: intent === "register" ? Boolean(kvkkAccepted) : undefined,
          });
          await onSuccess?.(data);
        }
      } catch (e) {
        onError?.(translateAuthError(e.message));
      } finally {
        setLoading(false);
      }
    })();
  }, [response]);

  const enabled = Boolean(config?.enabled && clientId);
  if (!enabled) return null;

  const buttonLabel =
    label ||
    (mode === "link"
      ? "Google hesabını bağla"
      : mode === "delete"
        ? "Google ile doğrula"
        : "Google ile devam et");

  async function handlePress() {
    if (disabled || loading) return;
    if (intent === "register" && mode === "auth" && !kvkkAccepted) {
      onError?.("KVKK metnini kabul etmelisin.");
      return;
    }
    if (!request) {
      onError?.("Google oturumu hazırlanıyor, tekrar dene.");
      return;
    }
    setLoading(true);
    try {
      await promptAsync();
    } catch (e) {
      onError?.(translateAuthError(e.message));
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={styles.wrap}>
      {showDivider ? (
        <View style={styles.dividerRow}>
          <View style={styles.dividerLine} />
          <Text style={styles.dividerText}>veya</Text>
          <View style={styles.dividerLine} />
        </View>
      ) : null}
      <Pressable
        style={[styles.button, (disabled || loading) && styles.buttonDisabled]}
        onPress={handlePress}
        disabled={disabled || loading || !request}
      >
        {loading ? (
          <ActivityIndicator color={COLORS.text} />
        ) : (
          <View style={styles.buttonInner}>
            <Image source={{ uri: GOOGLE_LOGO }} style={styles.logo} />
            <Text style={styles.buttonText}>{buttonLabel}</Text>
          </View>
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginTop: 16 },
  dividerRow: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 14 },
  dividerLine: { flex: 1, height: 1, backgroundColor: COLORS.border },
  dividerText: { color: COLORS.muted, fontSize: 13 },
  button: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: "center",
    backgroundColor: COLORS.card,
  },
  buttonDisabled: { opacity: 0.6 },
  buttonInner: { flexDirection: "row", alignItems: "center", gap: 10 },
  logo: { width: 20, height: 20 },
  buttonText: { fontSize: 15, fontWeight: "600", color: COLORS.text },
});
