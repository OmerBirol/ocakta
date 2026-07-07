import { useCallback, useState } from "react";
import {
  Alert,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { Loading, ErrorView, EmptyState, Button } from "../components/ui";
import { COLORS } from "../config";
import { useAuth } from "../context/AuthContext";
import {
  addShoppingItem,
  clearAllShopping,
  clearCheckedShopping,
  deleteShoppingItem,
  fetchShoppingList,
  toggleShoppingItem,
} from "../api/me";
import { shouldReload } from "../utils/focusReload";

export default function ShoppingListScreen() {
  const { token } = useAuth();
  const [items, setItems] = useState([]);
  const [newItem, setNewItem] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(
    async (refresh = false) => {
      if (refresh) setRefreshing(true);
      else setLoading(true);
      try {
        const data = await fetchShoppingList(token);
        setItems(data.items || data || []);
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
      if (shouldReload("shopping-list", 45000)) load();
    }, [load])
  );

  async function addItem() {
    const text = newItem.trim();
    if (!text) return;
    await addShoppingItem(text, token);
    setNewItem("");
    load(true);
  }

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.addRow}>
        <TextInput
          style={styles.input}
          placeholder="Malzeme ekle..."
          value={newItem}
          onChangeText={setNewItem}
          onSubmitEditing={addItem}
        />
        <Pressable style={styles.addBtn} onPress={addItem}>
          <Ionicons name="add" size={24} color="#fff" />
        </Pressable>
      </View>

      <View style={styles.clearRow}>
        <Button
          title="Alınanları temizle"
          variant="outline"
          onPress={async () => {
            await clearCheckedShopping(token);
            load(true);
          }}
          style={styles.clearBtnHalf}
        />
        <Button
          title="Tümünü temizle"
          variant="outline"
          onPress={() =>
            Alert.alert("Liste temizlensin mi?", "Tüm malzemeler silinecek.", [
              { text: "Vazgeç", style: "cancel" },
              {
                text: "Temizle",
                style: "destructive",
                onPress: async () => {
                  await clearAllShopping(token);
                  load(true);
                },
              },
            ])
          }
          style={styles.clearBtnHalf}
        />
      </View>

      {loading ? (
        <Loading />
      ) : error ? (
        <ErrorView message={error} onRetry={() => load()} />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => String(item.id || item.item_id)}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} />}
          ListEmptyComponent={<EmptyState title="Liste boş" />}
          renderItem={({ item }) => {
            const id = item.id || item.item_id;
            const checked = Boolean(item.checked || item.is_checked);
            return (
              <View style={styles.item}>
                <Pressable
                  onPress={async () => {
                    await toggleShoppingItem(id, token);
                    load(true);
                  }}
                >
                  <Ionicons
                    name={checked ? "checkbox" : "square-outline"}
                    size={24}
                    color={checked ? COLORS.success : COLORS.muted}
                  />
                </Pressable>
                <View style={styles.itemBody}>
                  <Text style={[styles.itemText, checked && styles.itemChecked]}>
                    {item.content}
                  </Text>
                  {item.recipe_title ? (
                    <Text style={styles.recipeTag}>{item.recipe_title}</Text>
                  ) : null}
                </View>
                <Pressable onPress={async () => { await deleteShoppingItem(id, token); load(true); }}>
                  <Ionicons name="trash-outline" size={20} color={COLORS.danger} />
                </Pressable>
              </View>
            );
          }}
          contentContainerStyle={styles.list}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  addRow: { flexDirection: "row", padding: 20, gap: 10 },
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
  addBtn: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  clearRow: { flexDirection: "row", gap: 8, marginHorizontal: 20, marginBottom: 8 },
  clearBtnHalf: { flex: 1 },
  list: { paddingHorizontal: 20, paddingBottom: 24 },
  item: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: COLORS.card,
    borderRadius: 12,
    padding: 14,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  itemBody: { flex: 1 },
  itemText: { fontSize: 16, color: COLORS.text },
  itemChecked: { textDecorationLine: "line-through", color: COLORS.muted },
  recipeTag: { fontSize: 12, color: COLORS.muted, marginTop: 4 },
});
