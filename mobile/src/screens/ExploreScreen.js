import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  FlatList,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import RecipeCard from "../components/RecipeCard";
import UserRow from "../components/UserRow";
import { Loading, ErrorView, EmptyState, Button } from "../components/ui";
import { CATEGORY_LIST, COLORS, SORT_OPTIONS } from "../config";
import { useAuth } from "../context/AuthContext";
import { useViewerState } from "../context/ViewerStateContext";
import { fetchRecipes } from "../api/recipes";
import { searchUsers } from "../api/users";
import { mapRecipeList, mapUser } from "../api/map";
import {
  getRecentSearches,
  addRecentSearch,
  removeRecentSearch,
  clearRecentSearches,
} from "../utils/recentSearches";
import { getSettings } from "../utils/settings";
import { LIST_PERF } from "../utils/listPerf";
import { shouldReload } from "../utils/focusReload";

const TABS = [
  { id: "all", label: "Tümü" },
  { id: "following", label: "Takip" },
  { id: "pantry", label: "Evde ne var?" },
];

const SEARCH_MODES = [
  { id: "recipes", label: "Tarifler", icon: "restaurant-outline" },
  { id: "users", label: "Kullanıcılar", icon: "people-outline" },
];

const PAGE_SIZE = 12;

export default function ExploreScreen({ navigation, route }) {
  const { token, user: me } = useAuth();
  const { isFollowing, toggleFollow } = useViewerState();
  const appliedParamsRef = useRef(null);
  const loadDebounceRef = useRef(null);
  const [searchMode, setSearchMode] = useState("recipes");
  const [users, setUsers] = useState([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [usersError, setUsersError] = useState("");
  const [recipes, setRecipes] = useState([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");

  const [query, setQuery] = useState("");
  const [searchText, setSearchText] = useState("");
  const [activeTab, setActiveTab] = useState("all");
  const [category, setCategory] = useState("all");
  const [sort, setSort] = useState("newest");
  const [pantryText, setPantryText] = useState("");
  const [recentSearches, setRecentSearches] = useState([]);
  const [saveRecents, setSaveRecents] = useState(true);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [filters, setFilters] = useState({
    maxTime: "",
    minTime: "",
    maxBudget: "",
    maxCalories: "",
  });
  const [draftFilters, setDraftFilters] = useState(filters);

  useEffect(() => {
    const p = route.params;
    if (!p || appliedParamsRef.current === p) return;
    appliedParamsRef.current = p;

    if (p.searchMode) setSearchMode(p.searchMode);
    if (p.initialTab) setActiveTab(p.initialTab);
    if (p.category) setCategory(p.category);
    if (p.query !== undefined) {
      setSearchText(p.query);
      setQuery(p.query);
    }
    if (p.ingredients !== undefined) {
      setPantryText(p.ingredients);
      setActiveTab("pantry");
    }
  }, [route.params]);

  const apiParams = useMemo(() => {
    const params = { limit: PAGE_SIZE, sort };
    if (activeTab === "following") params.following = "1";
    if (activeTab === "pantry") {
      params.mode = "pantry";
      if (pantryText.trim()) params.ingredients = pantryText.trim();
    }
    if (category !== "all" && activeTab !== "following") params.category = category;
    if (query.trim()) params.q = query.trim();
    if (filters.maxTime) params.maxTime = filters.maxTime;
    if (filters.minTime) params.minTime = filters.minTime;
    if (filters.maxBudget) params.maxBudget = filters.maxBudget;
    if (filters.maxCalories) params.maxCalories = filters.maxCalories;
    return params;
  }, [activeTab, category, sort, query, pantryText, filters]);

  const loadPage = useCallback(
    async (pageNum, { replace = false, refresh = false } = {}) => {
      if (refresh) setRefreshing(true);
      else if (pageNum === 1) setLoading(true);
      else setLoadingMore(true);
      setError("");
      try {
        const data = await fetchRecipes({ ...apiParams, page: pageNum }, token);
        const mapped = mapRecipeList(data);
        setRecipes((prev) => (replace ? mapped.recipes : [...prev, ...mapped.recipes]));
        const totalPages = mapped.pagination?.totalPages || 1;
        setHasMore(pageNum < totalPages);
        setPage(pageNum);
      } catch (e) {
        setError(e.message || "Tarifler yuklenemedi");
      } finally {
        setLoading(false);
        setRefreshing(false);
        setLoadingMore(false);
      }
    },
    [apiParams, token]
  );

  useEffect(() => {
    if (searchMode !== "recipes") return;
    if (loadDebounceRef.current) clearTimeout(loadDebounceRef.current);
    loadDebounceRef.current = setTimeout(() => {
      loadPage(1, { replace: true });
    }, 300);
    return () => {
      if (loadDebounceRef.current) clearTimeout(loadDebounceRef.current);
    };
  }, [apiParams, token, searchMode, loadPage]);

  const loadUsers = useCallback(
    async (term) => {
      const q = (term ?? searchText).trim();
      setUsersError("");
      setUsersLoading(true);
      try {
        const data = await searchUsers(q, token);
        const list = Array.isArray(data) ? data : data.users || [];
        setUsers(list.map(mapUser).filter((u) => u && u.id !== me?.id));
      } catch (e) {
        setUsersError(e.message || "Kullanıcılar yüklenemedi");
      } finally {
        setUsersLoading(false);
      }
    },
    [searchText, token, me]
  );

  useEffect(() => {
    if (searchMode === "users") loadUsers(query);
  }, [searchMode]);

  useEffect(() => {
    let active = true;
    getRecentSearches(searchMode, token).then((list) => {
      if (active) setRecentSearches(list);
    });
    return () => {
      active = false;
    };
  }, [searchMode, token]);

  useFocusEffect(
    useCallback(() => {
      getSettings(token).then((s) => setSaveRecents(s.saveRecentSearches !== false));
    }, [token])
  );

  async function applySearch() {
    const term = searchText.trim();
    setQuery(term);
    if (searchMode === "users") loadUsers(term);
    else loadPage(1, { replace: true });
    if (term && saveRecents) {
      const next = await addRecentSearch(searchMode, term, token);
      setRecentSearches(next);
    }
  }

  function runRecentSearch(term) {
    setSearchText(term);
    setQuery(term);
    if (searchMode === "users") loadUsers(term);
    else loadPage(1, { replace: true });
    if (saveRecents) addRecentSearch(searchMode, term, token).then(setRecentSearches);
  }

  async function deleteRecent(term) {
    const next = await removeRecentSearch(searchMode, term, token);
    setRecentSearches(next);
  }

  async function clearRecents() {
    await clearRecentSearches(searchMode, token);
    setRecentSearches([]);
  }

  function clearSearch() {
    setSearchText("");
    setQuery("");
    if (searchMode === "users") loadUsers("");
    else loadPage(1, { replace: true });
  }

  function changeTab(tabId) {
    setActiveTab(tabId);
    if (tabId === "following") setCategory("all");
  }

  const hasActiveFilters = Object.values(filters).some((v) => String(v).trim());

  const listHeader = (
    <View style={styles.headerBlock}>
      <Text style={styles.title}>Keşfet</Text>

      <View style={styles.modeRow}>
        {SEARCH_MODES.map((m) => (
          <Pressable
            key={m.id}
            onPress={() => setSearchMode(m.id)}
            style={[styles.modeChip, searchMode === m.id && styles.modeChipActive]}
          >
            <Ionicons
              name={m.icon}
              size={16}
              color={searchMode === m.id ? "#fff" : COLORS.muted}
            />
            <Text style={[styles.modeChipText, searchMode === m.id && styles.modeChipTextActive]}>
              {m.label}
            </Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.searchRow}>
        <Ionicons name="search" size={18} color={COLORS.muted} />
        <TextInput
          style={styles.searchInput}
          value={searchText}
          onChangeText={setSearchText}
          placeholder={searchMode === "users" ? "İsim veya kullanıcı adı ara..." : "Tarif veya malzeme ara..."}
          returnKeyType="search"
          onSubmitEditing={applySearch}
        />
        {searchText ? (
          <Pressable onPress={clearSearch}>
            <Ionicons name="close-circle" size={20} color={COLORS.muted} />
          </Pressable>
        ) : null}
      </View>

      {saveRecents && !searchText.trim() && recentSearches.length > 0 ? (
        <View style={styles.recentBlock}>
          <View style={styles.recentHeader}>
            <Text style={styles.recentTitle}>Son aramalar</Text>
            <Pressable onPress={clearRecents}>
              <Text style={styles.recentClear}>Temizle</Text>
            </Pressable>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {recentSearches.map((term) => (
              <View key={term} style={styles.recentChip}>
                <Ionicons name="time-outline" size={14} color={COLORS.muted} />
                <Pressable onPress={() => runRecentSearch(term)}>
                  <Text style={styles.recentChipText}>{term}</Text>
                </Pressable>
                <Pressable onPress={() => deleteRecent(term)} hitSlop={6}>
                  <Ionicons name="close" size={14} color={COLORS.muted} />
                </Pressable>
              </View>
            ))}
          </ScrollView>
        </View>
      ) : null}

      {searchMode === "users" ? null : (
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabRow}>
        {TABS.map((tab) => (
          <Pressable
            key={tab.id}
            onPress={() => changeTab(tab.id)}
            style={[styles.tabChip, activeTab === tab.id && styles.tabChipActive]}
          >
            <Text style={[styles.tabChipText, activeTab === tab.id && styles.tabChipTextActive]}>
              {tab.label}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
      )}

      {searchMode === "recipes" && activeTab === "pantry" ? (
        <View style={styles.pantryBox}>
          <Text style={styles.pantryLabel}>Elimdeki malzemeler (virgülle)</Text>
          <TextInput
            style={styles.pantryInput}
            value={pantryText}
            onChangeText={setPantryText}
            placeholder="tavuk, patates, soğan"
            onSubmitEditing={() => loadPage(1, { replace: true })}
          />
          <Button title="Malzemeyle ara" onPress={() => loadPage(1, { replace: true })} />
        </View>
      ) : null}

      {searchMode === "recipes" && activeTab !== "following" ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.catRow}>
          {CATEGORY_LIST.map((cat) => (
            <Pressable
              key={cat.id}
              onPress={() => setCategory(cat.id)}
              style={[
                styles.catChip,
                category === cat.id && { backgroundColor: cat.color },
              ]}
            >
              <Text style={[styles.catChipText, category === cat.id && styles.catChipTextActive]}>
                {cat.emoji} {cat.label}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      ) : null}

      {searchMode === "users" ? null : (
      <View style={styles.toolbar}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {SORT_OPTIONS.map((opt) => (
            <Pressable
              key={opt.id}
              onPress={() => setSort(opt.id)}
              style={[styles.sortChip, sort === opt.id && styles.sortChipActive]}
            >
              <Text style={[styles.sortChipText, sort === opt.id && styles.sortChipTextActive]}>
                {opt.label}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
        <Pressable style={styles.filterBtn} onPress={() => { setDraftFilters(filters); setFiltersOpen(true); }}>
          <Ionicons name="options-outline" size={20} color={COLORS.primary} />
          {hasActiveFilters ? <View style={styles.filterDot} /> : null}
        </Pressable>
      </View>
      )}
    </View>
  );

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      {listHeader}
      {searchMode === "users" ? (
        <FlatList
          data={users}
          keyExtractor={(item) => String(item.id)}
          keyboardShouldPersistTaps="handled"
          {...LIST_PERF}
          renderItem={({ item }) => (
            <UserRow
              user={item}
              following={isFollowing(item.id)}
              onToggleFollow={() => toggleFollow(item.id)}
              onPress={() => navigation.navigate("UserProfile", { id: item.id })}
            />
          )}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            usersLoading ? (
              <Loading />
            ) : usersError ? (
              <ErrorView message={usersError} onRetry={() => loadUsers(query)} />
            ) : (
              <EmptyState
                emoji="👤"
                title={query ? "Kullanıcı bulunamadı" : "Kullanıcı ara"}
                subtitle={query ? "Farklı bir isim dene." : "İsim veya kullanıcı adıyla ara."}
              />
            )
          }
        />
      ) : loading && recipes.length === 0 ? (
        <Loading />
      ) : error && recipes.length === 0 ? (
        <ErrorView message={error} onRetry={() => loadPage(1, { replace: true })} />
      ) : (
        <FlatList
          data={recipes}
          keyExtractor={(item) => String(item.id)}
          keyboardShouldPersistTaps="handled"
          {...LIST_PERF}
          renderItem={({ item }) => (
            <RecipeCard
              recipe={item}
              onPress={() => navigation.navigate("RecipeDetail", { id: item.id })}
            />
          )}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadPage(1, { replace: true, refresh: true })}
              tintColor={COLORS.primary}
            />
          }
          onEndReached={() => {
            if (!loadingMore && hasMore && !loading) loadPage(page + 1);
          }}
          onEndReachedThreshold={0.4}
          ListFooterComponent={
            loadingMore ? <Text style={styles.footer}>Yükleniyor...</Text> : null
          }
          ListEmptyComponent={
            <EmptyState
              emoji="🔍"
              title="Sonuç bulunamadı"
              subtitle="Farklı bir arama veya filtre dene."
            />
          }
        />
      )}

      <Modal visible={filtersOpen} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Gelişmiş filtreler</Text>
            {[
              { key: "maxTime", label: "Max süre (dk)" },
              { key: "minTime", label: "Min süre (dk)" },
              { key: "maxBudget", label: "Max bütçe (₺)" },
              { key: "maxCalories", label: "Max kalori" },
            ].map((f) => (
              <View key={f.key} style={styles.filterField}>
                <Text style={styles.filterLabel}>{f.label}</Text>
                <TextInput
                  style={styles.filterInput}
                  keyboardType="numeric"
                  value={draftFilters[f.key]}
                  onChangeText={(v) => setDraftFilters((prev) => ({ ...prev, [f.key]: v }))}
                />
              </View>
            ))}
            <View style={styles.modalActions}>
              <Button
                title="Sıfırla"
                variant="outline"
                onPress={() => {
                  const empty = { maxTime: "", minTime: "", maxBudget: "", maxCalories: "" };
                  setDraftFilters(empty);
                  setFilters(empty);
                  setFiltersOpen(false);
                  loadPage(1, { replace: true });
                }}
                style={{ flex: 1 }}
              />
              <Button
                title="Uygula"
                onPress={() => {
                  setFilters(draftFilters);
                  setFiltersOpen(false);
                  loadPage(1, { replace: true });
                }}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  list: { paddingHorizontal: 20, paddingBottom: 24 },
  headerBlock: { paddingTop: 8, paddingBottom: 8, paddingHorizontal: 20 },
  title: { fontSize: 26, fontWeight: "800", color: COLORS.text, marginBottom: 12 },
  modeRow: { flexDirection: "row", gap: 8, marginBottom: 12 },
  modeChip: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  modeChipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  modeChipText: { fontSize: 14, fontWeight: "700", color: COLORS.muted },
  modeChipTextActive: { color: "#fff" },
  searchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    marginBottom: 12,
  },
  searchInput: { flex: 1, paddingVertical: 12, fontSize: 16 },
  recentBlock: { marginBottom: 12 },
  recentHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  recentTitle: { fontSize: 13, fontWeight: "700", color: COLORS.muted },
  recentClear: { fontSize: 13, fontWeight: "600", color: COLORS.primary },
  recentChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 18,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginRight: 8,
  },
  recentChipText: { fontSize: 13, color: COLORS.text, fontWeight: "600" },
  tabRow: { marginBottom: 10 },
  tabChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginRight: 8,
  },
  tabChipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  tabChipText: { color: COLORS.text, fontWeight: "600", fontSize: 13 },
  tabChipTextActive: { color: "#fff" },
  pantryBox: {
    backgroundColor: COLORS.primarySoft,
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
  },
  pantryLabel: { fontSize: 13, fontWeight: "600", color: COLORS.text, marginBottom: 6 },
  pantryInput: {
    backgroundColor: "#fff",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 10,
    fontSize: 15,
  },
  catRow: { marginBottom: 10 },
  catChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginRight: 8,
  },
  catChipText: { fontSize: 13, color: COLORS.text },
  catChipTextActive: { color: "#fff", fontWeight: "700" },
  toolbar: { flexDirection: "row", alignItems: "center", marginBottom: 8 },
  sortChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: COLORS.card,
    marginRight: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  sortChipActive: { backgroundColor: COLORS.primarySoft, borderColor: COLORS.primary },
  sortChipText: { fontSize: 12, color: COLORS.muted },
  sortChipTextActive: { color: COLORS.primary, fontWeight: "700" },
  filterBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 4,
  },
  filterDot: {
    position: "absolute",
    top: 6,
    right: 6,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.primary,
  },
  footer: { textAlign: "center", color: COLORS.muted, padding: 16 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
    justifyContent: "flex-end",
  },
  modalCard: {
    backgroundColor: COLORS.card,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    paddingBottom: 32,
  },
  modalTitle: { fontSize: 18, fontWeight: "800", color: COLORS.text, marginBottom: 16 },
  filterField: { marginBottom: 12 },
  filterLabel: { fontSize: 13, color: COLORS.muted, marginBottom: 4 },
  filterInput: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    backgroundColor: "#fff",
  },
  modalActions: { flexDirection: "row", gap: 10, marginTop: 8 },
});
