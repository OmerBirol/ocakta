import { useCallback, useEffect, useRef, useState } from "react";
import { useFocusEffect } from "@react-navigation/native";
import {
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { Button } from "../components/ui";
import { CATEGORY_LIST, COLORS, resolveMediaUrl } from "../config";
import { useAuth } from "../context/AuthContext";
import {
  deleteRecipe,
  estimateNutrition,
  fetchRecipe,
  saveRecipe,
  uploadImage,
} from "../api/recipes";
import { mapRecipe } from "../api/map";
import { shouldReload } from "../utils/focusReload";

const EDITABLE_CATS = CATEGORY_LIST.filter((c) => c.id !== "all");

function emptyForm() {
  return {
    title: "",
    description: "",
    category: "kendim",
    prepTime: "",
    cookTime: "",
    servings: "2",
    budget: "",
    tip: "",
    isPrivate: false,
    image: "",
    ingredients: [""],
    steps: [""],
  };
}

export default function AddRecipeScreen({ navigation, route }) {
  const editId = route.params?.id;
  const isEditing = Boolean(editId);
  const { token, user, refreshVerification } = useAuth();
  const [form, setForm] = useState(emptyForm());
  const [loading, setLoading] = useState(isEditing);
  const [saving, setSaving] = useState(false);
  const [pickedUri, setPickedUri] = useState(null);
  const [nutrition, setNutrition] = useState(null);
  const [estimating, setEstimating] = useState(false);

  async function handleEstimate() {
    const ingredients = form.ingredients.map((i) => i.trim()).filter(Boolean);
    if (!ingredients.length) {
      Alert.alert("Eksik", "Önce malzemeleri ekle.");
      return;
    }
    setEstimating(true);
    try {
      const res = await estimateNutrition(
        { title: form.title.trim(), ingredients, servings: parseInt(form.servings, 10) || 1 }
      );
      setNutrition(res.nutrition || res);
    } catch (e) {
      Alert.alert("Hata", e.message || "Tahmin alınamadı");
    } finally {
      setEstimating(false);
    }
  }

  useFocusEffect(
    useCallback(() => {
      if (shouldReload("add-verify", 120000)) {
        refreshVerification?.().catch(() => {});
      }
    }, [refreshVerification])
  );

  useEffect(() => {
    if (!editId) return;
    (async () => {
      setLoading(true);
      try {
        const r = mapRecipe(await fetchRecipe(editId, token));
        setForm({
          title: r.title || "",
          description: r.description || "",
          category: r.category || "kendim",
          prepTime: String(r.prepTime || ""),
          cookTime: String(r.cookTime || ""),
          servings: String(r.servings || 2),
          budget: String(r.budget || ""),
          tip: r.tip || "",
          isPrivate: Boolean(r.isPrivate),
          image: r.image || "",
          ingredients: r.ingredients?.length ? r.ingredients : [""],
          steps: r.steps?.length ? r.steps : [""],
        });
      } catch (e) {
        Alert.alert("Hata", e.message || "Tarif yuklenemedi");
        navigation.goBack();
      } finally {
        setLoading(false);
      }
    })();
  }, [editId, token, navigation]);

  function setField(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function updateList(key, index, value) {
    setForm((prev) => {
      const list = [...prev[key]];
      list[index] = value;
      return { ...prev, [key]: list };
    });
  }

  function addRow(key) {
    setForm((prev) => ({ ...prev, [key]: [...prev[key], ""] }));
  }

  function removeRow(key, index) {
    setForm((prev) => {
      const list = prev[key].filter((_, i) => i !== index);
      return { ...prev, [key]: list.length ? list : [""] };
    });
  }

  async function applyImageResult(result) {
    if (!result.canceled && result.assets[0]) {
      setPickedUri(result.assets[0].uri);
      if (result.assets[0].base64) {
        setField("image", `data:image/jpeg;base64,${result.assets[0].base64}`);
      }
    }
  }

  async function pickFromGallery() {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert("İzin gerekli", "Galeri erişimine izin ver.");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.75,
      base64: true,
    });
    applyImageResult(result);
  }

  async function takePhoto() {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert("İzin gerekli", "Kamera erişimine izin ver.");
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      quality: 0.75,
      base64: true,
    });
    applyImageResult(result);
  }

  function pickImage() {
    Alert.alert("Fotoğraf", "Bir kaynak seç", [
      { text: "Kamera", onPress: takePhoto },
      { text: "Galeri", onPress: pickFromGallery },
      { text: "İptal", style: "cancel" },
    ]);
  }

  function handleImageUrl(url) {
    const trimmed = url.trim();
    setField("image", trimmed);
    if (trimmed) {
      setPickedUri(null);
    }
  }

  async function resolveImage() {
    if (form.image?.startsWith("data:")) {
      const uploaded = await uploadImage(form.image, token);
      return uploaded.url || form.image;
    }
    return form.image || "";
  }

  function validate() {
    if (!form.title.trim()) return "Tarif başlığı gerekli.";
    const ingredients = form.ingredients.map((i) => i.trim()).filter(Boolean);
    const steps = form.steps.map((s) => s.trim()).filter(Boolean);
    if (!ingredients.length) return "En az bir malzeme ekle.";
    if (!steps.length) return "En az bir adım ekle.";
    return null;
  }

  async function handleSave(publish) {
    const err = validate();
    if (err) {
      Alert.alert("Eksik bilgi", err);
      return;
    }
    if (publish) {
      const status = await refreshVerification?.().catch(() => null);
      const verified = status?.isVerified ?? user?.isVerified;
      if (!verified) {
        Alert.alert(
          "Doğrulama gerekli",
          "Tarif paylaşmak için telefon doğrulaması yapmalısın.",
          [
            { text: "Vazgeç", style: "cancel" },
            { text: "Doğrula", onPress: () => navigation.navigate("Verify", { canGoBack: true }) },
          ]
        );
        return;
      }
    }
    setSaving(true);
    try {
      const imageUrl = await resolveImage();
      const payload = {
        id: editId || `user-${Date.now()}`,
        title: form.title.trim(),
        description: form.description.trim(),
        category: form.category,
        prepTime: parseInt(form.prepTime, 10) || 0,
        cookTime: parseInt(form.cookTime, 10) || 0,
        servings: parseInt(form.servings, 10) || 1,
        budget: parseFloat(form.budget) || 0,
        tip: form.tip.trim(),
        isPrivate: form.isPrivate,
        image: imageUrl,
        ingredients: form.ingredients.map((i) => i.trim()).filter(Boolean),
        steps: form.steps.map((s) => s.trim()).filter(Boolean),
      };
      const result = await saveRecipe(payload, publish, isEditing, token);
      const recipeId = result.recipe_id || result.id || payload.id;
      if (!isEditing) {
        setForm(emptyForm());
        setPickedUri(null);
      }
      Alert.alert("Başarılı", publish ? "Tarif yayınlandı!" : "Taslak kaydedildi.");
      navigation.navigate("RecipeDetail", { id: recipeId });
    } catch (e) {
      if (e.code === "VERIFICATION_REQUIRED" || e.status === 403) {
        Alert.alert("Doğrulama gerekli", e.message, [
          { text: "Tamam", onPress: () => navigation.navigate("Verify", { canGoBack: true }) },
        ]);
      } else {
        Alert.alert("Hata", e.message || "Kayıt başarısız");
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    Alert.alert("Tarifi sil", "Bu işlem geri alınamaz.", [
      { text: "İptal", style: "cancel" },
      {
        text: "Sil",
        style: "destructive",
        onPress: async () => {
          try {
            await deleteRecipe(editId, token);
            navigation.navigate("MainTabs", { screen: "Profile" });
          } catch (e) {
            Alert.alert("Hata", e.message);
          }
        },
      },
    ]);
  }

  const preview = pickedUri || resolveMediaUrl(form.image);

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <Text style={styles.loading}>Yükleniyor...</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.heading}>{isEditing ? "Tarifi düzenle" : "Yeni tarif"}</Text>
        <Text style={styles.author}>{user?.displayName}</Text>

        {!user?.isVerified ? (
          <Pressable style={styles.verifyBanner} onPress={() => navigation.navigate("Verify", { canGoBack: true })}>
            <Text style={styles.verifyBannerText}>
              Tarif paylaşmak için hesabını doğrulaman gerekiyor.
            </Text>
            <Text style={styles.verifyBannerLink}>Doğrula →</Text>
          </Pressable>
        ) : null}

        <Pressable style={styles.photoBox} onPress={pickImage}>
          {preview ? (
            <Image source={{ uri: preview }} style={styles.photo} />
          ) : (
            <View style={styles.photoPlaceholder}>
              <Ionicons name="camera" size={32} color={COLORS.muted} />
              <Text style={styles.photoHint}>Fotoğraf ekle</Text>
            </View>
          )}
        </Pressable>
        <TextInput
          style={styles.imageUrlInput}
          value={form.image?.startsWith("http") || form.image?.startsWith("images/") ? form.image : ""}
          onChangeText={handleImageUrl}
          placeholder="veya fotoğraf linki yapıştır..."
          autoCapitalize="none"
          keyboardType="url"
        />

        <Field label="Başlık *" value={form.title} onChangeText={(v) => setField("title", v)} />
        <Field
          label="Açıklama"
          value={form.description}
          onChangeText={(v) => setField("description", v)}
          multiline
        />

        <Text style={styles.label}>Kategori</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.catRow}>
          {EDITABLE_CATS.map((cat) => (
            <Pressable
              key={cat.id}
              onPress={() => setField("category", cat.id)}
              style={[styles.catChip, form.category === cat.id && { backgroundColor: cat.color }]}
            >
              <Text style={[styles.catText, form.category === cat.id && styles.catTextActive]}>
                {cat.emoji} {cat.label}
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        <View style={styles.row}>
          <View style={styles.half}>
            <Field label="Hazırlık (dk)" value={form.prepTime} onChangeText={(v) => setField("prepTime", v)} keyboardType="numeric" />
          </View>
          <View style={styles.half}>
            <Field label="Pişirme (dk)" value={form.cookTime} onChangeText={(v) => setField("cookTime", v)} keyboardType="numeric" />
          </View>
        </View>
        <View style={styles.row}>
          <View style={styles.half}>
            <Field label="Kişi" value={form.servings} onChangeText={(v) => setField("servings", v)} keyboardType="numeric" />
          </View>
          <View style={styles.half}>
            <Field label="Bütçe (₺)" value={form.budget} onChangeText={(v) => setField("budget", v)} keyboardType="numeric" />
          </View>
        </View>

        <View style={styles.switchRow}>
          <Text style={styles.label}>Özel tarif (sadece ben görürüm)</Text>
          <Switch
            value={form.isPrivate}
            onValueChange={(v) => setField("isPrivate", v)}
            trackColor={{ true: COLORS.primary }}
          />
        </View>

        <Text style={styles.section}>Malzemeler</Text>
        {form.ingredients.map((item, i) => (
          <ListRow
            key={`ing-${i}`}
            value={item}
            placeholder="200 g un"
            onChange={(v) => updateList("ingredients", i, v)}
            onRemove={() => removeRow("ingredients", i)}
          />
        ))}
        <Pressable onPress={() => addRow("ingredients")} style={styles.addRowBtn}>
          <Text style={styles.addRowText}>+ Malzeme ekle</Text>
        </Pressable>

        <Text style={styles.section}>Hazırlanışı</Text>
        {form.steps.map((item, i) => (
          <ListRow
            key={`step-${i}`}
            value={item}
            placeholder={`Adım ${i + 1}`}
            onChange={(v) => updateList("steps", i, v)}
            onRemove={() => removeRow("steps", i)}
            multiline
          />
        ))}
        <Pressable onPress={() => addRow("steps")} style={styles.addRowBtn}>
          <Text style={styles.addRowText}>+ Adım ekle</Text>
        </Pressable>

        <Field label="İpucu" value={form.tip} onChangeText={(v) => setField("tip", v)} multiline />

        <Text style={styles.section}>Besin değeri</Text>
        <Button
          title={estimating ? "Hesaplanıyor..." : "Besin değerini tahmin et"}
          variant="outline"
          onPress={handleEstimate}
          loading={estimating}
        />
        {nutrition ? (
          <View style={styles.nutritionBox}>
            <Text style={styles.nutritionTitle}>Tahmini (porsiyon başına)</Text>
            <View style={styles.nutritionRow}>
              <Text style={styles.nutritionItem}>🔥 {nutrition.calories ?? "?"} kcal</Text>
              <Text style={styles.nutritionItem}>🥩 P: {nutrition.protein ?? "?"}g</Text>
              <Text style={styles.nutritionItem}>🍞 K: {nutrition.carbs ?? "?"}g</Text>
              <Text style={styles.nutritionItem}>🧈 Y: {nutrition.fat ?? "?"}g</Text>
            </View>
            <Text style={styles.nutritionHint}>
              Kaydedince otomatik güncellenir; bu sadece önizleme.
            </Text>
          </View>
        ) : null}

        <View style={styles.actions}>
          <Button title="Yayınla" onPress={() => handleSave(true)} loading={saving} />
          <Button title="Taslak kaydet" variant="outline" onPress={() => handleSave(false)} loading={saving} />
          {isEditing ? (
            <Button title="Tarifi sil" variant="danger" onPress={handleDelete} />
          ) : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Field({ label, value, onChangeText, multiline, keyboardType }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        style={[styles.input, multiline && styles.inputMulti]}
        value={value}
        onChangeText={onChangeText}
        multiline={multiline}
        keyboardType={keyboardType}
      />
    </View>
  );
}

function ListRow({ value, placeholder, onChange, onRemove, multiline }) {
  return (
    <View style={styles.listRow}>
      <TextInput
        style={[styles.listInput, multiline && styles.inputMulti]}
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        multiline={multiline}
      />
      <Pressable onPress={onRemove} hitSlop={8}>
        <Ionicons name="close-circle" size={22} color={COLORS.muted} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  scroll: { padding: 20, paddingBottom: 40 },
  loading: { textAlign: "center", marginTop: 40, color: COLORS.muted },
  heading: { fontSize: 24, fontWeight: "800", color: COLORS.text },
  author: { color: COLORS.muted, marginBottom: 16, marginTop: 4 },
  verifyBanner: {
    backgroundColor: COLORS.primarySoft,
    borderRadius: 12,
    padding: 14,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  verifyBannerText: { color: COLORS.text, fontSize: 14 },
  verifyBannerLink: { color: COLORS.primary, fontWeight: "700", marginTop: 6 },
  photoBox: { marginBottom: 16, borderRadius: 14, overflow: "hidden" },
  photo: { width: "100%", height: 200 },
  photoPlaceholder: {
    height: 160,
    backgroundColor: COLORS.primarySoft,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderStyle: "dashed",
  },
  photoHint: { marginTop: 8, color: COLORS.muted },
  imageUrlInput: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    marginBottom: 14,
    color: COLORS.text,
  },
  field: { marginBottom: 12 },
  label: { fontSize: 13, fontWeight: "600", color: COLORS.muted, marginBottom: 6 },
  input: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
  },
  inputMulti: { minHeight: 80, textAlignVertical: "top" },
  catRow: { marginBottom: 12 },
  catChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginRight: 8,
  },
  catText: { fontSize: 13, color: COLORS.text },
  catTextActive: { color: "#fff", fontWeight: "700" },
  row: { flexDirection: "row", gap: 10 },
  half: { flex: 1 },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginVertical: 12,
  },
  section: {
    fontSize: 17,
    fontWeight: "700",
    color: COLORS.primary,
    marginTop: 16,
    marginBottom: 8,
  },
  listRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 8,
  },
  listInput: {
    flex: 1,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
  },
  addRowBtn: { paddingVertical: 8 },
  addRowText: { color: COLORS.primary, fontWeight: "600" },
  nutritionBox: {
    backgroundColor: COLORS.primarySoft,
    borderRadius: 12,
    padding: 12,
    marginTop: 12,
  },
  nutritionTitle: { fontWeight: "700", color: COLORS.text, marginBottom: 8 },
  nutritionRow: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  nutritionItem: { fontSize: 13, color: COLORS.text },
  nutritionHint: { fontSize: 12, color: COLORS.muted, marginTop: 8, fontStyle: "italic" },
  actions: { gap: 10, marginTop: 24 },
});
