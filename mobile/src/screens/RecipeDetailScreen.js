import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { Ionicons } from "@expo/vector-icons";
import { CATEGORIES, COLORS, getApiOrigin, resolveMediaUrl, resolveRecipeImage } from "../config";
import { useAuth } from "../context/AuthContext";
import { useViewerState } from "../context/ViewerStateContext";
import {
  addRecipeToShopping,
  deleteMadeIt,
  fetchRecipe,
  fetchRating,
  fetchMadeIt,
  postMadeIt,
  reportRecipe,
} from "../api/recipes";
import { mapRecipe } from "../api/map";
import { Loading, ErrorView, Button } from "../components/ui";

function scaleIngredient(text, factor) {
  if (factor === 1) return text;
  return text.replace(/(\d+([.,]\d+)?)/g, (match) => {
    const n = parseFloat(match.replace(",", "."));
    if (Number.isNaN(n)) return match;
    const scaled = Math.round(n * factor * 10) / 10;
    return String(scaled).replace(".", ",");
  });
}

export default function RecipeDetailScreen({ route, navigation }) {
  const { id } = route.params;
  const { token, user } = useAuth();
  const { isLiked, isCooked, toggleLike, toggleCooked } = useViewerState();
  const [recipe, setRecipe] = useState(null);
  const [rating, setRating] = useState(null);
  const [myScore, setMyScore] = useState(0);
  const [reviews, setReviews] = useState([]);
  const [comment, setComment] = useState("");
  const [reviewPhoto, setReviewPhoto] = useState(null);
  const [submittingReview, setSubmittingReview] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [portions, setPortions] = useState(1);
  const [actionLoading, setActionLoading] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = mapRecipe(await fetchRecipe(id, token));
      setRecipe(data);
      setPortions(Math.max(1, Number(data.servings) || 1));
      try {
        const r = await fetchRating(id, token);
        setRating(r);
        setMyScore(Number(r?.userScore || r?.user_score || 0));
      } catch {
        setRating(null);
      }
      try {
        const feed = await fetchMadeIt(id, token);
        setReviews(Array.isArray(feed) ? feed : feed.items || []);
      } catch {
        setReviews([]);
      }
    } catch (e) {
      setError(e.message || "Tarif yuklenemedi");
    } finally {
      setLoading(false);
    }
  }, [id, token]);

  useEffect(() => {
    load();
  }, [load]);

  function applyReviewPhoto(result) {
    if (!result.canceled && result.assets[0]?.base64) {
      setReviewPhoto({
        uri: result.assets[0].uri,
        dataUrl: `data:image/jpeg;base64,${result.assets[0].base64}`,
      });
    }
  }

  async function reviewFromGallery() {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert("İzin gerekli", "Galeri erişimine izin ver.");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.7,
      base64: true,
    });
    applyReviewPhoto(result);
  }

  async function reviewFromCamera() {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert("İzin gerekli", "Kamera erişimine izin ver.");
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      quality: 0.7,
      base64: true,
    });
    applyReviewPhoto(result);
  }

  function pickReviewPhoto() {
    Alert.alert("Fotoğraf", "Bir kaynak seç", [
      { text: "Kamera", onPress: reviewFromCamera },
      { text: "Galeri", onPress: reviewFromGallery },
      { text: "İptal", style: "cancel" },
    ]);
  }

  async function submitReview() {
    if (!token) {
      Alert.alert("Giriş gerekli", "Yorum yapmak için giriş yapmalısın.");
      return;
    }
    if (!myScore && !comment.trim() && !reviewPhoto) {
      Alert.alert("Eksik", "Puan ver, yorum yaz veya fotoğraf ekle.");
      return;
    }
    setSubmittingReview(true);
    try {
      const res = await postMadeIt(
        id,
        { score: myScore || undefined, caption: comment.trim(), image: reviewPhoto?.dataUrl },
        token
      );
      if (res.items) setReviews(res.items);
      if (res.rating) setRating(res.rating);
      setComment("");
      setReviewPhoto(null);
      Alert.alert("Teşekkürler", "Değerlendirmen eklendi.");
    } catch (e) {
      Alert.alert("Hata", e.message || "Gönderilemedi");
    } finally {
      setSubmittingReview(false);
    }
  }

  async function shareRecipe() {
    try {
      const url = `${getApiOrigin()}/recipe.html?id=${recipe.id}`;
      Alert.alert("Paylaş", recipe.title, [
        {
          text: "WhatsApp",
          onPress: () => {
            const text = encodeURIComponent(`${recipe.title} — Ocakta'da bu tarife bak:\n${url}`);
            Linking.openURL(`https://wa.me/?text=${text}`).catch(() => {
              Alert.alert("Hata", "WhatsApp açılamadı.");
            });
          },
        },
        {
          text: "Diğer",
          onPress: async () => {
            await Share.share({
              title: recipe.title,
              message: `${recipe.title} — Ocakta'da bu tarife bak:\n${url}`,
            });
          },
        },
        { text: "Vazgeç", style: "cancel" },
      ]);
    } catch {
      // kullanıcı iptal etti
    }
  }

  async function removeReview(madeItId) {
    Alert.alert("Yorumu sil", "Bu değerlendirme kaldırılsın mı?", [
      { text: "Vazgeç", style: "cancel" },
      {
        text: "Sil",
        style: "destructive",
        onPress: async () => {
          try {
            await deleteMadeIt(madeItId, token);
            setReviews((prev) => prev.filter((r) => r.id !== madeItId));
            const feed = await fetchMadeIt(id, token);
            setReviews(Array.isArray(feed) ? feed : feed.items || []);
            const r = await fetchRating(id, token);
            setRating(r);
          } catch (e) {
            Alert.alert("Hata", e.message || "Silinemedi");
          }
        },
      },
    ]);
  }

  async function sendReport(reason) {
    try {
      await reportRecipe(recipe.id, { reason }, token);
      Alert.alert("Teşekkürler", "Şikayetin alındı, en kısa sürede inceleyeceğiz.");
    } catch (e) {
      Alert.alert("Hata", e.message || "Şikayet gönderilemedi.");
    }
  }

  function reportRecipeFlow() {
    if (!token) {
      Alert.alert("Giriş gerekli", "Şikayet için giriş yapmalısın.");
      return;
    }
    Alert.alert("Tarifi şikayet et", "Sebep seç:", [
      { text: "Uygunsuz içerik", onPress: () => sendReport("Uygunsuz içerik") },
      { text: "Spam / reklam", onPress: () => sendReport("Spam") },
      { text: "Telif / çalıntı", onPress: () => sendReport("Telif ihlali") },
      { text: "Vazgeç", style: "cancel" },
    ]);
  }

  async function runAction(key, fn) {
    if (!token) {
      Alert.alert("Giriş gerekli", "Bu işlem için giriş yapmalısın.");
      return;
    }
    setActionLoading(key);
    try {
      const result = await fn();
      if (key === "like" && result?.likes_count != null) {
        setRecipe((prev) => (prev ? { ...prev, likes: result.likes_count } : prev));
      }
    } catch (e) {
      Alert.alert("Hata", e.message || "İşlem başarısız");
    } finally {
      setActionLoading("");
    }
  }

  const baseServings = Math.max(1, Number(recipe?.servings) || 1);
  const portionFactor = portions / baseServings;
  const scaledIngredients = useMemo(
    () => (recipe?.ingredients || []).map((i) => scaleIngredient(i, portionFactor)),
    [recipe, portionFactor]
  );

  if (loading) return <Loading />;
  if (error || !recipe) return <ErrorView message={error || "Tarif bulunamadi"} onRetry={load} />;

  const imageUrl = resolveRecipeImage(recipe);
  const totalTime = Number(recipe.prepTime || 0) + Number(recipe.cookTime || 0);
  const cat = CATEGORIES[recipe.category];
  const nutrition = recipe.nutrition;
  const canEdit = user?.id === recipe.authorId;
  const myReview = user ? reviews.find((r) => r.userId === user.id) : null;

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={Platform.OS === "ios" ? 90 : 0}
    >
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      {imageUrl ? (
        <Image
          source={{ uri: imageUrl }}
          style={styles.hero}
          contentFit="cover"
          transition={200}
          cachePolicy="memory-disk"
        />
      ) : (
        <View style={[styles.hero, styles.heroPlaceholder]}>
          <Text style={styles.heroEmoji}>🍳</Text>
        </View>
      )}

      <View style={styles.body}>
        {cat ? (
          <View style={[styles.badge, { backgroundColor: cat.color }]}>
            <Text style={styles.badgeText}>
              {cat.emoji} {cat.label}
            </Text>
          </View>
        ) : null}

        <View style={styles.titleRow}>
          <Text style={[styles.title, { flex: 1 }]}>{recipe.title}</Text>
          <Pressable style={styles.shareBtn} onPress={shareRecipe}>
            <Ionicons name="share-social-outline" size={22} color={COLORS.primary} />
          </Pressable>
          {!canEdit ? (
            <Pressable style={styles.shareBtn} onPress={reportRecipeFlow}>
              <Ionicons name="flag-outline" size={22} color={COLORS.muted} />
            </Pressable>
          ) : null}
        </View>
        <Pressable
          onPress={() => recipe.authorId && navigation.navigate("UserProfile", { id: recipe.authorId })}
        >
          <Text style={styles.meta}>
            {recipe.author} · {totalTime || "?"} dk · {recipe.servings || 1} kişilik
          </Text>
        </Pressable>

        <View style={styles.actions}>
          {[
            { key: "like", icon: isLiked(id) ? "heart" : "heart-outline", label: String(recipe.likes || 0), fn: () => toggleLike(id) },
            { key: "cooked", icon: isCooked(id) ? "checkmark-circle" : "checkmark-circle-outline", label: "Pişirdim", fn: () => toggleCooked(id) },
            {
              key: "shop",
              icon: "cart-outline",
              label: "Liste",
              fn: () => addRecipeToShopping(id, token),
            },
          ].map((a) => (
            <Pressable
              key={a.key}
              style={styles.actionBtn}
              onPress={() => runAction(a.key, a.fn)}
              disabled={actionLoading === a.key}
            >
              <Ionicons
                name={a.icon}
                size={22}
                color={a.key === "like" && isLiked(id) ? COLORS.primary : COLORS.text}
              />
              <Text style={styles.actionLabel}>{a.label}</Text>
            </Pressable>
          ))}
        </View>

        {rating?.avg > 0 ? (
          <Text style={styles.rating}>
            ⭐ {Number(rating.avg).toFixed(1)} ({rating.count || 0} puan)
          </Text>
        ) : null}

        {recipe.description ? <Text style={styles.description}>{recipe.description}</Text> : null}

        {nutrition ? (
          <View style={styles.nutritionBox}>
            <Text style={styles.nutritionTitle}>Besin değeri (porsiyon)</Text>
            <View style={styles.nutritionRow}>
              <Text style={styles.nutritionItem}>🔥 {nutrition.calories || recipe.calories || "?"} kcal</Text>
              <Text style={styles.nutritionItem}>🥩 P: {nutrition.protein || "?"}g</Text>
              <Text style={styles.nutritionItem}>🍞 K: {nutrition.carbs || "?"}g</Text>
              <Text style={styles.nutritionItem}>🧈 Y: {nutrition.fat || "?"}g</Text>
            </View>
          </View>
        ) : null}

        <View style={styles.portionRow}>
          <Text style={styles.section}>Porsiyon: {portions}</Text>
          <View style={styles.portionControls}>
            <Pressable style={styles.portionBtn} onPress={() => setPortions((p) => Math.max(1, p - 1))}>
              <Text style={styles.portionBtnText}>−</Text>
            </Pressable>
            <Pressable style={styles.portionBtn} onPress={() => setPortions((p) => Math.min(50, p + 1))}>
              <Text style={styles.portionBtnText}>+</Text>
            </Pressable>
          </View>
        </View>

        <Text style={styles.section}>Malzemeler</Text>
        {scaledIngredients.map((item, i) => (
          <Text key={`ing-${i}`} style={styles.listItem}>
            • {item}
          </Text>
        ))}

        <Text style={styles.section}>Hazırlanışı</Text>
        {(recipe.steps || []).length > 0 ? (
          <Pressable
            style={styles.cookModeBtn}
            onPress={() =>
              navigation.navigate("CookMode", {
                title: recipe.title,
                steps: recipe.steps,
                recipeId: recipe.id,
                totalMinutes: totalTime,
              })
            }
          >
            <Ionicons name="restaurant" size={20} color="#fff" />
            <Text style={styles.cookModeBtnText}>Pişirme modunu başlat</Text>
          </Pressable>
        ) : null}
        {(recipe.steps || []).map((step, i) => (
          <Text key={`step-${i}`} style={styles.step}>
            {i + 1}. {step}
          </Text>
        ))}

        {recipe.tip ? (
          <>
            <Text style={styles.section}>İpucu</Text>
            <Text style={styles.tip}>{recipe.tip}</Text>
          </>
        ) : null}

        <Text style={styles.section}>
          Değerlendirmeler {reviews.length > 0 ? `(${reviews.length})` : ""}
        </Text>

        {!token ? (
          <Text style={styles.hint}>Yorum yapmak için giriş yap.</Text>
        ) : myReview ? (
          <View style={styles.reviewDoneBox}>
            <Ionicons name="checkmark-circle" size={20} color={COLORS.success} />
            <Text style={styles.reviewDoneText}>Bu tarifi zaten değerlendirdin. Teşekkürler!</Text>
          </View>
        ) : (
          <View style={styles.reviewComposer}>
            <View style={styles.starRow}>
              {[1, 2, 3, 4, 5].map((n) => (
                <Pressable key={n} onPress={() => setMyScore(n === myScore ? 0 : n)}>
                  <Ionicons
                    name={n <= myScore ? "star" : "star-outline"}
                    size={30}
                    color={n <= myScore ? "#f1c40f" : COLORS.muted}
                  />
                </Pressable>
              ))}
            </View>
            <TextInput
              style={styles.commentInput}
              value={comment}
              onChangeText={setComment}
              placeholder="Bu tarif hakkında yorumun..."
              multiline
              maxLength={2000}
            />
            {reviewPhoto ? (
              <View style={styles.photoPreviewWrap}>
                <Image source={{ uri: reviewPhoto.uri }} style={styles.photoPreview} />
                <Pressable style={styles.photoRemove} onPress={() => setReviewPhoto(null)}>
                  <Ionicons name="close-circle" size={24} color={COLORS.danger} />
                </Pressable>
              </View>
            ) : null}
            <Pressable style={styles.photoAddBtn} onPress={pickReviewPhoto}>
              <Ionicons name="camera-outline" size={18} color={COLORS.primary} />
              <Text style={styles.photoAddText}>
                {reviewPhoto ? "Fotoğrafı değiştir" : "Fotoğraf ekle"}
              </Text>
            </Pressable>
            <Button
              title="Değerlendir"
              onPress={submitReview}
              loading={submittingReview}
            />
          </View>
        )}

        {reviews.length === 0 ? (
          <Text style={styles.hint}>Henüz değerlendirme yok. İlk yorumu sen yap!</Text>
        ) : (
          reviews.map((rev) => {
            const revImage = resolveMediaUrl(rev.image);
            const isOwnReview = user?.id === rev.userId;
            return (
              <View key={rev.id} style={styles.reviewCard}>
                <View style={styles.reviewHead}>
                  <Pressable
                    style={[styles.reviewAvatar, { backgroundColor: rev.bannerColor || COLORS.primary }]}
                    onPress={() => rev.userId && navigation.navigate("UserProfile", { id: rev.userId })}
                  >
                    <Text style={styles.reviewAvatarEmoji}>{rev.avatarEmoji || "🍳"}</Text>
                  </Pressable>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.reviewName}>{rev.author}</Text>
                    {rev.score ? (
                      <Text style={styles.reviewStars}>
                        {"★".repeat(rev.score)}
                        <Text style={styles.reviewStarsEmpty}>{"★".repeat(5 - rev.score)}</Text>
                      </Text>
                    ) : null}
                  </View>
                  {isOwnReview ? (
                    <Pressable onPress={() => removeReview(rev.id)} hitSlop={8}>
                      <Ionicons name="trash-outline" size={18} color={COLORS.danger} />
                    </Pressable>
                  ) : null}
                </View>
                {rev.caption ? <Text style={styles.reviewText}>{rev.caption}</Text> : null}
                {revImage ? (
                  <Image
                    source={{ uri: revImage }}
                    style={styles.reviewImage}
                    contentFit="cover"
                    cachePolicy="memory-disk"
                  />
                ) : null}
              </View>
            );
          })
        )}

        {canEdit ? (
          <Button
            title="Tarifi düzenle"
            variant="outline"
            onPress={() => navigation.navigate("EditRecipe", { id: recipe.id })}
            style={{ marginTop: 20 }}
          />
        ) : null}
      </View>
    </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { paddingBottom: 32 },
  hero: { width: "100%", height: 260, backgroundColor: "#efe6db" },
  heroPlaceholder: { alignItems: "center", justifyContent: "center" },
  heroEmoji: { fontSize: 56 },
  body: { padding: 20 },
  badge: {
    alignSelf: "flex-start",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
    marginBottom: 10,
  },
  badgeText: { color: "#fff", fontSize: 12, fontWeight: "600" },
  title: { fontSize: 26, fontWeight: "800", color: COLORS.text },
  meta: { marginTop: 6, color: COLORS.muted, fontSize: 14 },
  actions: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 16,
    marginBottom: 8,
    backgroundColor: COLORS.card,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  actionBtn: { alignItems: "center", flex: 1 },
  actionLabel: { fontSize: 11, color: COLORS.muted, marginTop: 4 },
  rating: { color: COLORS.text, fontWeight: "600", marginBottom: 8 },
  rateRow: { flexDirection: "row", alignItems: "center", gap: 4, marginBottom: 8 },
  rateLabel: { fontSize: 14, color: COLORS.muted, marginRight: 4 },
  hint: { fontSize: 14, color: COLORS.muted, marginBottom: 10 },
  reviewDoneBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.primarySoft,
    borderRadius: 12,
    padding: 14,
    marginBottom: 16,
  },
  reviewDoneText: { flex: 1, fontSize: 14, color: COLORS.text, fontWeight: "600" },
  reviewComposer: {
    backgroundColor: COLORS.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    marginBottom: 16,
  },
  starRow: { flexDirection: "row", gap: 4, marginBottom: 10 },
  commentInput: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    padding: 12,
    minHeight: 70,
    textAlignVertical: "top",
    fontSize: 15,
    marginBottom: 10,
    backgroundColor: COLORS.background,
  },
  titleRow: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  shareBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  photoPreviewWrap: { position: "relative", marginBottom: 10 },
  photoPreview: { width: "100%", height: 160, borderRadius: 10, backgroundColor: "#efe6db" },
  photoRemove: { position: "absolute", top: 6, right: 6, backgroundColor: "#fff", borderRadius: 12 },
  photoAddBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: COLORS.primary,
    marginBottom: 10,
  },
  photoAddText: { color: COLORS.primary, fontWeight: "600", fontSize: 14 },
  reviewCard: {
    backgroundColor: COLORS.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    marginBottom: 10,
  },
  reviewHead: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 8 },
  reviewAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
  },
  reviewAvatarEmoji: { fontSize: 18 },
  reviewName: { fontSize: 15, fontWeight: "700", color: COLORS.text },
  reviewStars: { fontSize: 14, color: "#f1c40f", letterSpacing: 1 },
  reviewStarsEmpty: { color: COLORS.border },
  reviewText: { fontSize: 14, color: COLORS.text, lineHeight: 21 },
  reviewImage: { width: "100%", height: 180, borderRadius: 10, marginTop: 10, backgroundColor: "#efe6db" },
  description: { fontSize: 15, lineHeight: 22, color: COLORS.text, marginTop: 8 },
  nutritionBox: {
    backgroundColor: COLORS.primarySoft,
    borderRadius: 12,
    padding: 12,
    marginTop: 14,
  },
  nutritionTitle: { fontWeight: "700", color: COLORS.text, marginBottom: 8 },
  nutritionRow: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  nutritionItem: { fontSize: 13, color: COLORS.text },
  portionRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 8,
  },
  portionControls: { flexDirection: "row", gap: 8 },
  portionBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },
  portionBtnText: { fontSize: 20, color: COLORS.primary, fontWeight: "700" },
  section: {
    marginTop: 20,
    marginBottom: 8,
    fontSize: 18,
    fontWeight: "700",
    color: COLORS.primary,
  },
  listItem: { fontSize: 15, lineHeight: 24, color: COLORS.text },
  step: { fontSize: 15, lineHeight: 24, marginBottom: 8, color: COLORS.text },
  cookModeBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: COLORS.primary,
    paddingVertical: 14,
    borderRadius: 12,
    marginBottom: 14,
  },
  cookModeBtnText: { color: "#fff", fontSize: 16, fontWeight: "700" },
  tip: { fontSize: 14, color: COLORS.muted, fontStyle: "italic" },
});
