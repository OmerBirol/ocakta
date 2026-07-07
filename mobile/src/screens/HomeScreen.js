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
import { Image } from "expo-image";
import { useFocusEffect } from "@react-navigation/native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import RecipeCard from "../components/RecipeCard";
import { Button, Loading, ErrorView, EmptyState } from "../components/ui";
import { COLORS, resolveRecipeImage } from "../config";
import { HOME_DISHES, HOME_INGREDIENTS, HOME_QUICK_CATS, TRENDING_KEYWORDS } from "../homeData";
import { useAuth } from "../context/AuthContext";
import { fetchRecipes, fetchDishOfTheDay } from "../api/recipes";
import { fetchFeaturedChefs } from "../api/users";
import { mapRecipeList, mapUser } from "../api/map";
import {
  addPantryIngredient,
  getPantryIngredients,
  removePantryIngredient,
} from "../utils/pantry";
import { shouldReload } from "../utils/focusReload";

function SectionHeader({ title, action, onAction }) {
  return (
    <View style={styles.sectionHead}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {action ? (
        <Pressable onPress={onAction}>
          <Text style={styles.sectionAction}>{action}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function ChefCard({ chef, onPress }) {
  return (
    <Pressable style={styles.chefCard} onPress={onPress}>
      <View style={[styles.chefAvatar, { backgroundColor: chef.bannerColor || COLORS.primary }]}>
        <Text style={styles.chefEmoji}>{chef.avatarEmoji || "🍳"}</Text>
      </View>
      <Text style={styles.chefName} numberOfLines={1}>
        {chef.displayName}
      </Text>
      <Text style={styles.chefMeta}>
        {chef.recipeCount || 0} tarif
        {chef.totalLikes > 0 ? ` · ❤️ ${chef.totalLikes}` : ""}
      </Text>
    </Pressable>
  );
}

function MiniRecipeCard({ recipe, onPress }) {
  const imageUrl = resolveRecipeImage(recipe);
  return (
    <Pressable style={styles.miniCard} onPress={onPress}>
      {imageUrl ? (
        <Image
          source={{ uri: imageUrl }}
          style={styles.miniImage}
          contentFit="cover"
          cachePolicy="memory-disk"
        />
      ) : (
        <View style={[styles.miniImage, styles.miniPlaceholder]}>
          <Text>🍳</Text>
        </View>
      )}
      <Text style={styles.miniTitle} numberOfLines={2}>
        {recipe.title}
      </Text>
      <Text style={styles.miniAuthor} numberOfLines={1}>
        {recipe.author}
      </Text>
    </Pressable>
  );
}

export default function HomeScreen({ navigation }) {
  const { token, user, isLoggedIn } = useAuth();
  const [recipes, setRecipes] = useState([]);
  const [friendsRecipes, setFriendsRecipes] = useState([]);
  const [chefs, setChefs] = useState([]);
  const [dishOfDay, setDishOfDay] = useState(null);
  const [pantry, setPantry] = useState([]);
  const [pantryInput, setPantryInput] = useState("");
  const [searchText, setSearchText] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const goExplore = useCallback(
    (params = {}) => {
      navigation.navigate("Explore", params);
    },
    [navigation]
  );

  const load = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError("");
      try {
        const [popular, following, featured, dish, savedPantry] = await Promise.all([
          fetchRecipes({ page: 1, limit: 12, sort: "popular" }, token),
          isLoggedIn
            ? fetchRecipes({ page: 1, limit: 6, following: "1", sort: "newest" }, token)
            : Promise.resolve({ recipes: [] }),
          fetchFeaturedChefs().catch(() => []),
          fetchDishOfTheDay(token).catch(() => ({ recipe: null })),
          getPantryIngredients(token),
        ]);
        setRecipes(mapRecipeList(popular).recipes);
        setFriendsRecipes(mapRecipeList(following).recipes);
        const chefList = Array.isArray(featured) ? featured : featured.users || [];
        setChefs(chefList.map(mapUser).filter(Boolean));
        setDishOfDay(dish?.recipe ? mapRecipeList({ recipes: [dish.recipe] }).recipes[0] : null);
        setPantry(savedPantry);
      } catch (e) {
        setError(e.message || "Yüklenemedi");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [token, isLoggedIn]
  );

  useFocusEffect(
    useCallback(() => {
      if (shouldReload("home", 60000)) load();
    }, [load])
  );

  async function handleAddPantry() {
    const next = await addPantryIngredient(pantryInput, token);
    setPantry(next);
    setPantryInput("");
  }

  async function handleRemovePantry(item) {
    setPantry(await removePantryIngredient(item, token));
  }

  function searchPantry() {
    if (!pantry.length) return;
    goExplore({ initialTab: "pantry", ingredients: pantry.join(",") });
  }

  function searchRecipes() {
    const q = searchText.trim();
    if (!q) return;
    setSearchFocused(false);
    goExplore({ query: q });
  }

  function searchFriends() {
    const q = searchText.trim();
    if (!q) return;
    setSearchFocused(false);
    goExplore({ searchMode: "users", query: q });
  }

  const listHeader = (
    <View style={styles.headerBlock}>
      <Text style={styles.greeting}>Merhaba {user?.displayName || "aşçı"} 👋</Text>
      <Text style={styles.subtitle}>Bugün ne pişirsek?</Text>

      <View style={styles.searchWrap}>
        <View style={styles.searchBox}>
          <Ionicons name="search" size={18} color={COLORS.muted} />
          <TextInput
            style={styles.searchInput}
            value={searchText}
            onChangeText={setSearchText}
            placeholder="Tarif veya arkadaş ara..."
            returnKeyType="search"
            onSubmitEditing={searchRecipes}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setTimeout(() => setSearchFocused(false), 200)}
          />
        </View>
        {searchFocused && searchText.trim() ? (
          <View style={styles.searchDropdown}>
            <Pressable style={styles.searchOption} onPress={searchRecipes}>
              <Ionicons name="restaurant-outline" size={18} color={COLORS.primary} />
              <Text style={styles.searchOptionText}>Tariflerde ara: “{searchText.trim()}”</Text>
            </Pressable>
            <Pressable style={styles.searchOption} onPress={searchFriends}>
              <Ionicons name="people-outline" size={18} color={COLORS.primary} />
              <Text style={styles.searchOptionText}>Arkadaş bul: “{searchText.trim()}”</Text>
            </Pressable>
          </View>
        ) : null}
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.quickRow}>
        {HOME_QUICK_CATS.map((cat) => (
          <Pressable
            key={cat.label}
            style={styles.quickCard}
            onPress={() =>
              goExplore(cat.category ? { category: cat.category } : { query: cat.query })
            }
          >
            <Text style={styles.quickEmoji}>{cat.emoji}</Text>
            <Text style={styles.quickLabel}>{cat.label}</Text>
          </Pressable>
        ))}
      </ScrollView>

      {dishOfDay ? (
        <Pressable
          style={styles.dishOfDay}
          onPress={() => navigation.navigate("RecipeDetail", { id: dishOfDay.id })}
        >
          <Image source={{ uri: resolveRecipeImage(dishOfDay) }} style={styles.dishOfDayImg} contentFit="cover" />
          <View style={styles.dishOfDayBody}>
            <Text style={styles.dishOfDayBadge}>Günün yemeği</Text>
            <Text style={styles.dishOfDayTitle} numberOfLines={2}>{dishOfDay.title}</Text>
            <Text style={styles.dishOfDayMeta}>
              {dishOfDay.author} · {dishOfDay.likes || 0} beğeni
            </Text>
          </View>
        </Pressable>
      ) : null}

      {isLoggedIn ? (
        <View style={styles.section}>
          <SectionHeader
            title="Arkadaşlarından"
            action="Tümünü gör"
            onAction={() => goExplore({ initialTab: "following" })}
          />
          {friendsRecipes.length === 0 ? (
            <Text style={styles.hint}>Takip ettiklerinin tarifleri burada görünür.</Text>
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {friendsRecipes.map((r) => (
                <MiniRecipeCard
                  key={r.id}
                  recipe={r}
                  onPress={() => navigation.navigate("RecipeDetail", { id: r.id })}
                />
              ))}
            </ScrollView>
          )}
        </View>
      ) : null}

      <View style={styles.pantryBox}>
        <Text style={styles.sectionTitle}>Evde ne var?</Text>
        <Text style={styles.pantrySub}>Malzeme ekle, uygun tarifleri bul.</Text>
        <View style={styles.pantryInputRow}>
          <TextInput
            style={styles.pantryInput}
            value={pantryInput}
            onChangeText={setPantryInput}
            placeholder="tavuk, yumurta, domates…"
            onSubmitEditing={handleAddPantry}
          />
          <Button title="Ekle" variant="outline" onPress={handleAddPantry} style={styles.pantryBtn} />
          <Button
            title="Ara"
            onPress={searchPantry}
            disabled={!pantry.length}
            style={styles.pantryBtn}
          />
        </View>
        {pantry.length > 0 ? (
          <View style={styles.chipWrap}>
            {pantry.map((item) => (
              <Pressable key={item} style={styles.chip} onPress={() => handleRemovePantry(item)}>
                <Text style={styles.chipText}>{item}</Text>
                <Text style={styles.chipX}>×</Text>
              </Pressable>
            ))}
          </View>
        ) : null}
      </View>

      <View style={styles.section}>
        <SectionHeader title="Popüler malzemeler" />
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {HOME_INGREDIENTS.map((item) => (
            <Pressable
              key={item.name}
              style={styles.tile}
              onPress={() => goExplore({ query: item.query })}
            >
              <Text style={styles.tileEmoji}>🥘</Text>
              <Text style={styles.tileLabel}>{item.name}</Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>

      <View style={styles.section}>
        <SectionHeader title="Popüler yemekler" />
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {HOME_DISHES.map((item) => (
            <Pressable
              key={item.name}
              style={styles.tile}
              onPress={() => goExplore({ query: item.query })}
            >
              <Text style={styles.tileEmoji}>🍽️</Text>
              <Text style={styles.tileLabel}>{item.name}</Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>

      <View style={styles.section}>
        <SectionHeader title="Trend kelimeler" />
        <View style={styles.keywordWrap}>
          {TRENDING_KEYWORDS.map((kw) => (
            <Pressable
              key={kw.label}
              style={styles.keyword}
              onPress={() =>
                goExplore(kw.category ? { category: kw.category } : { query: kw.query || kw.label })
              }
            >
              <Text style={styles.keywordText}>{kw.label}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      {chefs.length > 0 ? (
        <View style={styles.section}>
          <SectionHeader title="Öne çıkan şefler" />
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {chefs.map((chef) => (
              <ChefCard
                key={chef.id}
                chef={chef}
                onPress={() => navigation.navigate("UserProfile", { id: chef.id })}
              />
            ))}
          </ScrollView>
        </View>
      ) : null}

      <SectionHeader title="Popüler tarifler" />
    </View>
  );

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      {loading && recipes.length === 0 ? (
        <>
          {listHeader}
          <Loading />
        </>
      ) : error && recipes.length === 0 ? (
        <>
          {listHeader}
          <ErrorView message={error} onRetry={() => load()} />
        </>
      ) : (
        <FlatList
          data={recipes}
          keyExtractor={(item) => String(item.id)}
          ListHeaderComponent={listHeader}
          renderItem={({ item }) => (
            <RecipeCard
              recipe={item}
              onPress={() => navigation.navigate("RecipeDetail", { id: item.id })}
            />
          )}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor={COLORS.primary} />
          }
          ListEmptyComponent={<EmptyState title="Henüz tarif yok" subtitle="İlk tarifi sen ekle!" />}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  headerBlock: { paddingTop: 8 },
  greeting: { fontSize: 24, fontWeight: "800", color: COLORS.text },
  subtitle: { marginTop: 4, marginBottom: 14, color: COLORS.muted, fontSize: 15 },
  searchWrap: { marginBottom: 14, zIndex: 10 },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  searchInput: { flex: 1, fontSize: 16, color: COLORS.text },
  searchDropdown: {
    marginTop: 6,
    backgroundColor: COLORS.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: "hidden",
  },
  searchOption: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  searchOptionText: { flex: 1, fontSize: 14, color: COLORS.text },
  quickRow: { marginBottom: 16 },
  quickCard: {
    width: 110,
    backgroundColor: COLORS.card,
    borderRadius: 14,
    padding: 12,
    marginRight: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
  },
  quickEmoji: { fontSize: 24, marginBottom: 6 },
  quickLabel: { fontSize: 12, fontWeight: "700", color: COLORS.text, textAlign: "center" },
  section: { marginBottom: 18 },
  sectionHead: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  sectionTitle: { fontSize: 18, fontWeight: "800", color: COLORS.text },
  sectionAction: { fontSize: 13, fontWeight: "600", color: COLORS.primary },
  hint: { fontSize: 13, color: COLORS.muted, marginBottom: 8 },
  miniCard: {
    width: 140,
    marginRight: 10,
    backgroundColor: COLORS.card,
    borderRadius: 12,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  miniImage: { width: "100%", height: 90, backgroundColor: "#efe6db" },
  miniPlaceholder: { alignItems: "center", justifyContent: "center" },
  miniTitle: { fontSize: 13, fontWeight: "700", color: COLORS.text, padding: 8, paddingBottom: 2 },
  miniAuthor: { fontSize: 11, color: COLORS.muted, paddingHorizontal: 8, paddingBottom: 8 },
  pantryBox: {
    backgroundColor: COLORS.primarySoft,
    borderRadius: 16,
    padding: 14,
    marginBottom: 18,
  },
  pantrySub: { fontSize: 13, color: COLORS.muted, marginBottom: 10 },
  pantryInputRow: { flexDirection: "row", gap: 6, marginBottom: 8 },
  pantryInput: {
    flex: 1,
    backgroundColor: "#fff",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
  },
  pantryBtn: { paddingHorizontal: 12 },
  quickIngRow: { marginBottom: 8 },
  quickIngChip: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginRight: 6,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  quickIngText: { fontSize: 12, color: COLORS.primary, fontWeight: "600" },
  chipWrap: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.card,
    borderRadius: 16,
    paddingHorizontal: 10,
    paddingVertical: 6,
    gap: 4,
  },
  chipText: { fontSize: 13, color: COLORS.text },
  chipX: { fontSize: 16, color: COLORS.muted },
  tile: {
    width: 88,
    alignItems: "center",
    backgroundColor: COLORS.card,
    borderRadius: 12,
    padding: 10,
    marginRight: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  tileEmoji: { fontSize: 22, marginBottom: 4 },
  tileLabel: { fontSize: 11, fontWeight: "600", color: COLORS.text, textAlign: "center" },
  keywordWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  keyword: {
    backgroundColor: COLORS.card,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  keywordText: { fontSize: 13, color: COLORS.primary, fontWeight: "600" },
  chefCard: {
    width: 100,
    alignItems: "center",
    marginRight: 12,
  },
  chefAvatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 6,
  },
  chefEmoji: { fontSize: 28 },
  chefName: { fontSize: 13, fontWeight: "700", color: COLORS.text, textAlign: "center" },
  chefMeta: { fontSize: 11, color: COLORS.muted, textAlign: "center" },
  dishOfDay: {
    flexDirection: "row",
    backgroundColor: COLORS.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: "hidden",
    marginBottom: 16,
  },
  dishOfDayImg: { width: 110, height: 110 },
  dishOfDayImgPlaceholder: {
    backgroundColor: COLORS.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  dishOfDayEmoji: { fontSize: 32 },
  dishOfDayBody: { flex: 1, padding: 12, justifyContent: "center", gap: 4 },
  dishOfDayBadge: {
    fontSize: 11,
    fontWeight: "800",
    color: COLORS.primary,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  dishOfDayTitle: { fontSize: 17, fontWeight: "800", color: COLORS.text },
  dishOfDayMeta: { fontSize: 12, color: COLORS.muted },
  list: { padding: 20, paddingTop: 0 },
});
