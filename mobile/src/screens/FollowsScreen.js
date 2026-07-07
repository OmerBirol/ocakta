import { useCallback, useState } from "react";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { SafeAreaView } from "react-native-safe-area-context";
import UserRow from "../components/UserRow";
import { Loading, ErrorView, EmptyState } from "../components/ui";
import { COLORS } from "../config";
import { useAuth } from "../context/AuthContext";
import { useViewerState } from "../context/ViewerStateContext";
import { fetchUserFollows } from "../api/users";
import { mapUser } from "../api/map";
import { LIST_PERF } from "../utils/listPerf";
import { shouldReload } from "../utils/focusReload";

const TABS = [
  { id: "followers", label: "Takipçiler" },
  { id: "following", label: "Takip edilenler" },
];

export default function FollowsScreen({ route, navigation }) {
  const userId = route.params?.id;
  const initialType = route.params?.type === "following" ? "following" : "followers";
  const { token, user: me } = useAuth();
  const { isFollowing, toggleFollow } = useViewerState();
  const [type, setType] = useState(initialType);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await fetchUserFollows(userId, type, token);
      const list = Array.isArray(data) ? data : data.users || [];
      setUsers(list.map(mapUser).filter(Boolean));
    } catch (e) {
      setError(e.message || "Yüklenemedi");
    } finally {
      setLoading(false);
    }
  }, [userId, type, token]);

  useFocusEffect(
    useCallback(() => {
      if (shouldReload(`follows-${userId}-${type}`, 45000)) load();
    }, [load, userId, type])
  );

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.tabs}>
        {TABS.map((t) => (
          <Pressable
            key={t.id}
            onPress={() => setType(t.id)}
            style={[styles.tab, type === t.id && styles.tabActive]}
          >
            <Text style={[styles.tabText, type === t.id && styles.tabTextActive]}>{t.label}</Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.content}>
        {loading ? (
          <Loading />
        ) : error ? (
          <ErrorView message={error} onRetry={load} />
        ) : (
          <FlatList
            data={users}
            keyExtractor={(item) => String(item.id)}
            contentContainerStyle={styles.list}
            {...LIST_PERF}
            renderItem={({ item }) => (
              <UserRow
                user={item}
                showFollow={item.id !== me?.id}
                following={isFollowing(item.id)}
                onToggleFollow={() => toggleFollow(item.id)}
                onPress={() => navigation.push("UserProfile", { id: item.id })}
              />
            )}
            ListEmptyComponent={
              <EmptyState
                emoji="👥"
                title={type === "followers" ? "Takipçi yok" : "Kimseyi takip etmiyor"}
              />
            }
          />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  tabs: { flexDirection: "row", padding: 16, gap: 10 },
  tab: {
    flex: 1,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  tabActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  tabText: { fontSize: 14, fontWeight: "700", color: COLORS.muted },
  tabTextActive: { color: "#fff" },
  content: { flex: 1 },
  list: { paddingHorizontal: 16 },
});
