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
import {
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "../api/me";
import { openNotification } from "../utils/notificationNav";
import { shouldReload } from "../utils/focusReload";

function formatTime(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  const diff = Date.now() - d.getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins || 1} dk önce`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} sa önce`;
  return d.toLocaleDateString("tr-TR");
}

function typeLabel(type) {
  if (type === "like") return "BG";
  if (type === "follow") return "TK";
  if (type === "made_it") return "PI";
  return "BD";
}

const PAGE_SIZE = 8;

export default function NotificationsScreen({ navigation }) {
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
        const batch = data.notifications || [];
        setHasMore(Boolean(data.hasMore) || batch.length >= PAGE_SIZE);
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
      setHasMore(next.length > 0 && (Boolean(data.hasMore) || next.length >= PAGE_SIZE));
    } catch (e) {
      setError(e.message);
    } finally {
      setLoadingMore(false);
    }
  }

  useFocusEffect(
    useCallback(() => {
      if (shouldReload("notifications", 30000)) load();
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
    openNotification(navigation, item);
  }

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.header}>
        <Text style={styles.title}>Bildirimler</Text>
        <Button
          title="Tümünü oku"
          variant="outline"
          onPress={async () => {
            await markAllNotificationsRead(token);
            setUnreadCount(0);
            load(true);
          }}
        />
      </View>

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
                title={loadingMore ? "Yükleniyor…" : "Eski bildirimleri gör"}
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
              <View style={styles.itemBody}>
                <Text style={styles.itemText}>{item.message || item.body}</Text>
                <Text style={styles.itemTime}>{formatTime(item.created_at || item.createdAt)}</Text>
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
  header: {
    paddingHorizontal: 20,
    paddingTop: 8,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  title: { fontSize: 24, fontWeight: "800", color: COLORS.text },
  list: { padding: 20 },
  item: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    backgroundColor: COLORS.card,
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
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
  itemBody: { flex: 1 },
  itemText: { color: COLORS.text, fontSize: 15, lineHeight: 22 },
  itemTime: { color: COLORS.muted, fontSize: 12, marginTop: 6 },
  markReadBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignSelf: "center",
  },
  markReadText: { fontSize: 12, fontWeight: "600", color: COLORS.primary },
});
