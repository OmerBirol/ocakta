import { useCallback, useState } from "react";
import {
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { SafeAreaView } from "react-native-safe-area-context";
import RecipeCard from "../components/RecipeCard";
import { Loading, ErrorView, EmptyState } from "../components/ui";
import { LIST_PERF } from "../utils/listPerf";
import { COLLECTION_TABS, COLORS } from "../config";
import { useAuth } from "../context/AuthContext";
import { fetchCollection, fetchCollectionCounts } from "../api/me";
import { mapRecipeList } from "../api/map";
import { shouldReload } from "../utils/focusReload";

export default function CollectionScreen({ navigation }) {
  const { token } = useAuth();
  const [tab, setTab] = useState("all");
  const [query, setQuery] = useState("");
  const [recipes, setRecipes] = useState([]);
  const [counts, setCounts] = useState({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(
    async (refresh = false) => {
      if (refresh) setRefreshing(true);
      else setLoading(true);
      setError("");
      try {
        const data = await fetchCollection(tab, query.trim() || undefined, token);
        setRecipes(mapRecipeList(data).recipes);
      } catch (e) {
        setError(e.message);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [tab, query, token]
  );

  useFocusEffect(
    useCallback(() => {
      if (!shouldReload(`collection-${tab}`, 45000)) return;
      load();
      fetchCollectionCounts(token)
        .then((data) => setCounts(data.counts || data || {}))
        .catch(() => setCounts({}));
    }, [load, tab, token])
  );

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.searchRow}>
        <TextInput
          style={styles.search}
          placeholder="Defterinde ara..."
          value={query}
          onChangeText={setQuery}
          onSubmitEditing={() => load()}
          returnKeyType="search"
        />
      </View>

      <View style={styles.tabsWrap}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabsContent}
        >
          {COLLECTION_TABS.map((t) => (
            <Pressable
              key={t.id}
              onPress={() => setTab(t.id)}
              style={[styles.tab, tab === t.id && styles.tabActive]}
            >
              <Text style={[styles.tabText, tab === t.id && styles.tabTextActive]}>
                {t.label}
                {counts[t.id] != null ? ` (${counts[t.id]})` : ""}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>

      <View style={styles.content}>
        {loading ? (
          <Loading />
        ) : error ? (
          <ErrorView message={error} onRetry={() => load()} />
        ) : (
          <FlatList
            data={recipes}
            keyExtractor={(item) => String(item.id)}
            {...LIST_PERF}
            renderItem={({ item }) => (
              <RecipeCard
                recipe={item}
                onPress={() => navigation.navigate("RecipeDetail", { id: item.id })}
              />
            )}
            contentContainerStyle={styles.list}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} />}
            ListEmptyComponent={<EmptyState title="Bu sekmede tarif yok" />}
          />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  searchRow: { paddingHorizontal: 20, paddingTop: 8 },
  search: {
    backgroundColor: COLORS.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 16,
  },
  tabsWrap: { height: 60, justifyContent: "center" },
  tabsContent: { paddingHorizontal: 20, alignItems: "center" },
  tab: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 18,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginRight: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  tabActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  tabText: { fontSize: 13, color: COLORS.text, fontWeight: "700" },
  tabTextActive: { color: "#fff" },
  content: { flex: 1 },
  list: { padding: 20, paddingTop: 0 },
});
