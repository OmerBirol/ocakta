import { useRef, useState } from "react";
import {
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { COLORS } from "../config";
import { useAuth } from "../context/AuthContext";
import { sendChatMessage } from "../api/chat";

const SUGGESTIONS = ["Mercimek çorbası", "Tavuklu pilav", "Karnıyarık tarifi"];

// Mesaj metnindeki /recipe.html?id=XXX linklerinden tarif id'lerini çıkarır.
function extractRecipeLinks(text) {
  const out = [];
  const seen = new Set();
  const re = /recipe\.html\?id=([A-Za-z0-9_-]+)/g;
  let m;
  while ((m = re.exec(String(text || ""))) !== null) {
    if (!seen.has(m[1])) {
      seen.add(m[1]);
      out.push(m[1]);
    }
  }
  return out;
}

// Ham /recipe.html linklerini görünümden temizler (tıklanabilir buton zaten var).
function cleanReplyText(text) {
  return String(text || "")
    // "(... /recipe.html?id=xxx ...)" parantezli kısmı kaldır
    .replace(/\([^)]*\/recipe\.html\?id=[A-Za-z0-9_-]+[^)]*\)/g, "")
    // "Link: /recipe.html?id=xxx" satırını kaldır
    .replace(/^\s*link:?\s*\/recipe\.html\?id=[A-Za-z0-9_-]+.*$/gim, "")
    // kalan çıplak linkleri kaldır
    .replace(/\/recipe\.html\?id=[A-Za-z0-9_-]+/g, "")
    // boş parantezleri temizle
    .replace(/\(\s*\)/g, "")
    // 3+ boş satırı 2'ye indir, satır sonu boşluklarını kırp
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export default function ChatbotFab({ navigationRef }) {
  const { token } = useAuth();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([
    { role: "assistant", content: "Merhaba! Ne pişirmek istersin?" },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const listRef = useRef(null);

  function openRecipe(id) {
    if (!id) return;
    setOpen(false);
    setTimeout(() => {
      if (navigationRef?.isReady?.()) {
        navigationRef.navigate("RecipeDetail", { id });
      }
    }, 250);
  }

  async function submit(text) {
    const msg = (text || input).trim();
    if (!msg || loading) return;
    setInput("");
    const history = [...messages, { role: "user", content: msg }];
    setMessages(history);
    setLoading(true);
    try {
      const data = await sendChatMessage(msg, history.slice(-10), token);
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: data.reply || "Yanıt alınamadı.",
          recipes: Array.isArray(data.recipes) ? data.recipes : [],
        },
      ]);
    } catch (e) {
      setMessages((prev) => [...prev, { role: "assistant", content: e.message || "Bağlantı hatası." }]);
    } finally {
      setLoading(false);
      setTimeout(() => listRef.current?.scrollToEnd(), 100);
    }
  }

  return (
    <>
      <Pressable style={styles.fab} onPress={() => setOpen(true)}>
        <Text style={styles.fabEmoji}>🍳</Text>
      </Pressable>

      <Modal visible={open} animationType="slide" onRequestClose={() => setOpen(false)} statusBarTranslucent>
        <SafeAreaProvider>
        <SafeAreaView style={styles.modal} edges={["top", "bottom"]}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Ocakta Asistanı</Text>
            <Pressable onPress={() => setOpen(false)} hitSlop={10}>
              <Ionicons name="close" size={28} color={COLORS.text} />
            </Pressable>
          </View>

          <FlatList
            ref={listRef}
            data={messages}
            keyExtractor={(_, i) => String(i)}
            contentContainerStyle={styles.messages}
            renderItem={({ item }) => {
              const serverLinks = (item.recipes || []).map((r) => ({
                id: r.recipeId,
                title: r.title,
              }));
              const known = new Set(serverLinks.map((l) => l.id));
              const parsedLinks =
                item.role === "assistant"
                  ? extractRecipeLinks(item.content)
                      .filter((id) => !known.has(id))
                      .map((id) => ({ id, title: "Tarifi aç" }))
                  : [];
              const links = [...serverLinks, ...parsedLinks];
              return (
                <View style={styles.msgWrap}>
                  <View
                    style={[
                      styles.bubble,
                      item.role === "user" ? styles.bubbleUser : styles.bubbleBot,
                    ]}
                  >
                    <Text
                      style={[
                        styles.bubbleText,
                        item.role === "user" && styles.bubbleTextUser,
                      ]}
                    >
                      {item.role === "assistant" ? cleanReplyText(item.content) : item.content}
                    </Text>
                  </View>
                  {links.length ? (
                    <View style={styles.recipeLinks}>
                      {links.map((r) => (
                        <Pressable
                          key={r.id}
                          style={styles.recipeLink}
                          onPress={() => openRecipe(r.id)}
                        >
                          <Ionicons name="restaurant-outline" size={16} color={COLORS.primary} />
                          <Text style={styles.recipeLinkText} numberOfLines={1}>
                            {r.title}
                          </Text>
                          <Ionicons name="chevron-forward" size={16} color={COLORS.muted} />
                        </Pressable>
                      ))}
                    </View>
                  ) : null}
                </View>
              );
            }}
            onContentSizeChange={() => listRef.current?.scrollToEnd()}
          />

          <View style={styles.suggestions}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.suggestionsContent}
            >
              {SUGGESTIONS.map((s) => (
                <Pressable key={s} style={styles.chip} onPress={() => submit(s)}>
                  <Text style={styles.chipText}>{s}</Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>

          <View style={styles.inputRow}>
            <TextInput
              style={styles.input}
              value={input}
              onChangeText={setInput}
              placeholder="Tarif sor..."
              maxLength={2000}
              onSubmitEditing={() => submit()}
            />
            <Pressable style={styles.sendBtn} onPress={() => submit()} disabled={loading}>
              <Ionicons name="send" size={20} color="#fff" />
            </Pressable>
          </View>
        </KeyboardAvoidingView>
        </SafeAreaView>
        </SafeAreaProvider>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  fab: {
    position: "absolute",
    right: 20,
    bottom: 90,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
    elevation: 6,
    shadowColor: "#000",
    shadowOpacity: 0.2,
    shadowRadius: 6,
    zIndex: 100,
  },
  fabEmoji: { fontSize: 26 },
  modal: { flex: 1, backgroundColor: COLORS.background },
  flex: { flex: 1 },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  modalTitle: { fontSize: 18, fontWeight: "800", color: COLORS.text },
  messages: { padding: 16, paddingBottom: 8 },
  msgWrap: { marginBottom: 10 },
  bubble: {
    maxWidth: "85%",
    borderRadius: 16,
    padding: 12,
  },
  recipeLinks: { marginTop: 8, gap: 8, alignSelf: "stretch" },
  recipeLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.primary,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  recipeLinkText: { flex: 1, fontSize: 14, fontWeight: "700", color: COLORS.text },
  bubbleUser: {
    alignSelf: "flex-end",
    backgroundColor: COLORS.primary,
  },
  bubbleBot: {
    alignSelf: "flex-start",
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  bubbleText: { fontSize: 15, lineHeight: 22, color: COLORS.text },
  bubbleTextUser: { color: "#fff" },
  suggestions: { marginBottom: 8 },
  suggestionsContent: { paddingHorizontal: 16, alignItems: "center" },
  chip: {
    alignSelf: "center",
    backgroundColor: COLORS.primarySoft,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    marginRight: 8,
  },
  chipText: { color: COLORS.primary, fontSize: 13, fontWeight: "600" },
  inputRow: {
    flexDirection: "row",
    padding: 12,
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  input: {
    flex: 1,
    backgroundColor: COLORS.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 16,
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
  },
});
