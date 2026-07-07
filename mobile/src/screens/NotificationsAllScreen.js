import { useCallback, useState } from "react";
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Loading, ErrorView, EmptyState, Button } from "../components/ui";
import { COLORS } from "../config";
import { useAuth } from "../context/AuthContext";
import { useNotifications } from "../context/NotificationContext";
import { LIST_PERF } from "../utils/listPerf";
import { fetchNotifications, markNotificationRead } from "../api/me";
import { shouldReload } from "../utils/focusReload";

function formatTime(iso) {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("tr-TR", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function typeLabel(type) {
  if (type === "like") return "BG";
  if (type === "follow") return "TK";
  if (type === "made_it") return "PI";
  return "BD";
}

const PAGE_SIZE = 8;

export default function NotificationsAllScreen({ navigation }) {
  const { token } = useAuth();
  const { setUnreadCount } = useNotifications();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(
    async (refresh = false) => {
      if (refresh) setRefreshing(true);
      else setLoading(true);
      setError("");
      try {
        const data = await fetchNotifications(token, PAGE_SIZE, 0);
        setItems(data.notifications || []);
        setHasMore(Boolean(data.hasMore));
        if (data.unread != null) setUnreadCount(Number(data.unread) || 0);
      } catch (e) {
        setError(e.message);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [token, setUnreadCount]
  );

  async function loadMore() {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    try {
      const data = await fetchNotifications(token, PAGE_SIZE, items.length);
      const next = data.notifications || [];
      setItems((prev) => [...prev, ...next]);
      setHasMore(Boolean(data.hasMore) && next.length > 0);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoadingMore(false);
    }
  }

  useFocusEffect(
    useCallback(() => {
      if (shouldReload("notifications-all", 30000)) load();
      else setLoading(false);
    }, [load])
  );

  async function openItem(item) {
    if (!item.read && item.id) {
      try {
        await markNotificationRead(item.id, token);
        setItems((prev) =>
          prev.map((n) => (n.id === item.id ? { ...n, read: true } : n))
        );
        setUnreadCount((n) => Math.max(0, n - 1));
      } catch {
        // ignore
      }
    }
    const recipeId = item.recipe?.id;
    const actorId = item.actor?.id;
    if (recipeId) navigation.navigate("RecipeDetail", { id: recipeId });
    else if (actorId) navigation.navigate("UserProfile", { id: actorId });
  }

  return (
    <SafeAreaView style={styles.container} edges={["bottom"]}>
      {loading ? (
        <Loading />
      ) : error ? (
        <ErrorView message={error} onRetry={() => load()} />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => String(item.id)}
          {...LIST_PERF}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} />}
          ListEmptyComponent={<EmptyState title="Bildirim yok" />}
          ListFooterComponent={
            hasMore ? (
              <Button
                title={loadingMore ? "Yükleniyor…" : "Eski bildirimleri yükle"}
                variant="outline"
                onPress={loadMore}
                loading={loadingMore}
                style={{ marginTop: 8 }}
              />
            ) : null
          }
          renderItem={({ item }) => (
            <Pressable
              style={[styles.item, !item.read && styles.itemUnread]}
              onPress={() => openItem(item)}
            >
              <View style={styles.typeBadge}>
                <Text style={styles.typeBadgeText}>{typeLabel(item.type)}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.text}>{item.message}</Text>
                <Text style={styles.time}>{formatTime(item.createdAt)}</Text>
              </View>
              {!item.read ? (
                <Pressable
                  style={styles.markReadBtn}
                  onPress={async () => {
                    try {
                      await markNotificationRead(item.id, token);
                      setItems((prev) =>
                        prev.map((n) => (n.id === item.id ? { ...n, read: true } : n))
                      );
                      setUnreadCount((n) => Math.max(0, n - 1));
                    } catch {
                      // ignore
                    }
                  }}
                >
                  <Text style={styles.markReadText}>Okundu</Text>
                </Pressable>
              ) : null}
            </Pressable>
          )}
          contentContainerStyle={styles.list}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  list: { padding: 20 },
  item: {
    flexDirection: "row",
    gap: 10,
    backgroundColor: COLORS.card,
    borderRadius: 12,
    padding: 14,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
  },
  itemUnread: { borderColor: COLORS.primary, backgroundColor: COLORS.primarySoft },
  typeBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  typeBadgeText: { fontSize: 10, fontWeight: "800", color: COLORS.primary },
  text: { color: COLORS.text, fontSize: 15, lineHeight: 22 },
  time: { color: COLORS.muted, fontSize: 12, marginTop: 4 },
  markReadBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  markReadText: { fontSize: 12, fontWeight: "600", color: COLORS.primary },
});
