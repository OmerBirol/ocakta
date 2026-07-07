import { useCallback, useState } from "react";
import { FlatList, Pressable, RefreshControl, StyleSheet, Text } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Loading, ErrorView, EmptyState } from "../components/ui";
import { COLORS } from "../config";
import { useAuth } from "../context/AuthContext";
import { fetchActivity } from "../api/me";
import { LIST_PERF } from "../utils/listPerf";
import { shouldReload } from "../utils/focusReload";

function activityMessage(item) {
  const name = item.actor_name || item.actorName || "Birisi";
  const title = item.recipe_title || item.recipeTitle || "tarif";
  switch (item.type) {
    case "recipe":
      return `${name} yeni tarif paylaştı: ${title}`;
    case "like":
      return `${name} "${title}" tarifini beğendi`;
    case "made_it":
      return `${name} "${title}" tarifini yaptı`;
    case "follow":
      return `${name} seni takip etmeye başladı`;
    default:
      return item.message || "Yeni aktivite";
  }
}

export default function ActivityScreen({ navigation }) {
  const { token } = useAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(
    async (refresh = false) => {
      if (refresh) setRefreshing(true);
      else setLoading(true);
      try {
        const data = await fetchActivity(token);
        setItems(data.activities || data.items || []);
      } catch (e) {
        setError(e.message);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [token]
  );

  useFocusEffect(
    useCallback(() => {
      if (shouldReload("activity", 45000)) load();
    }, [load])
  );

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      {loading ? (
        <Loading />
      ) : error ? (
        <ErrorView message={error} onRetry={() => load()} />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item, i) => String(item.id || i)}
          {...LIST_PERF}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} />}
          ListEmptyComponent={<EmptyState emoji="📣" title="Henüz aktivite yok" subtitle="Takip ettiklerin hareket edince burada görünür." />}
          renderItem={({ item }) => (
            <Pressable
              style={styles.item}
              onPress={() => {
                const recipeId = item.recipe_id || item.recipeId;
                if (recipeId) navigation.navigate("RecipeDetail", { id: recipeId });
              }}
            >
              <Text style={styles.text}>{activityMessage(item)}</Text>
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
    backgroundColor: COLORS.card,
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  text: { fontSize: 15, color: COLORS.text, lineHeight: 22 },
});
