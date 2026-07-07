import { memo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import { CATEGORIES, COLORS, resolveRecipeImage } from "../config";

function RecipeCard({ recipe, onPress }) {
  const imageUrl = resolveRecipeImage(recipe);
  const totalTime = Number(recipe.prepTime || 0) + Number(recipe.cookTime || 0);
  const cat = CATEGORIES[recipe.category];
  const rating = Number(recipe.ratingAvg || 0);

  return (
    <Pressable
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      onPress={onPress}
    >
      <View style={styles.imageWrap}>
        {imageUrl ? (
          <Image
            source={{ uri: imageUrl }}
            style={styles.image}
            contentFit="cover"
            transition={200}
            cachePolicy="memory-disk"
          />
        ) : (
          <View style={[styles.image, styles.imagePlaceholder]}>
            <Text style={styles.placeholderEmoji}>🍳</Text>
          </View>
        )}
        {cat ? (
          <View style={[styles.badge, { backgroundColor: cat.color }]}>
            <Text style={styles.badgeText}>
              {cat.emoji} {cat.label}
            </Text>
          </View>
        ) : null}
        {recipe.pantryMatch > 0 ? (
          <View style={styles.pantryBadge}>
            <Text style={styles.pantryBadgeText}>🧺 {recipe.pantryMatch} eşleşme</Text>
          </View>
        ) : null}
      </View>

      <View style={styles.body}>
        <Text style={styles.title} numberOfLines={2}>
          {recipe.title}
        </Text>
        <Text style={styles.author} numberOfLines={1}>
          {recipe.author || "Ocakta"}
        </Text>
        <View style={styles.metaRow}>
          <View style={styles.metaItem}>
            <Ionicons name="time-outline" size={14} color={COLORS.muted} />
            <Text style={styles.metaText}>{totalTime || "?"} dk</Text>
          </View>
          <View style={styles.metaItem}>
            <Ionicons name="heart" size={14} color={COLORS.primary} />
            <Text style={styles.metaText}>{recipe.likes || 0}</Text>
          </View>
          {rating > 0 ? (
            <View style={styles.metaItem}>
              <Ionicons name="star" size={14} color="#f1c40f" />
              <Text style={styles.metaText}>{rating.toFixed(1)}</Text>
            </View>
          ) : null}
          {recipe.budget > 0 ? (
            <View style={styles.metaItem}>
              <Ionicons name="wallet-outline" size={14} color={COLORS.muted} />
              <Text style={styles.metaText}>{recipe.budget}₺</Text>
            </View>
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}

export default memo(RecipeCard);

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    overflow: "hidden",
    marginBottom: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  pressed: {
    opacity: 0.9,
  },
  imageWrap: {
    position: "relative",
  },
  image: {
    width: "100%",
    height: 170,
    backgroundColor: "#efe6db",
  },
  imagePlaceholder: {
    alignItems: "center",
    justifyContent: "center",
  },
  placeholderEmoji: {
    fontSize: 40,
  },
  badge: {
    position: "absolute",
    top: 10,
    left: 10,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
  },
  badgeText: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "600",
  },
  pantryBadge: {
    position: "absolute",
    top: 10,
    right: 10,
    backgroundColor: COLORS.success,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
  },
  pantryBadgeText: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "600",
  },
  body: {
    padding: 14,
  },
  title: {
    fontSize: 17,
    fontWeight: "700",
    color: COLORS.text,
    marginBottom: 4,
  },
  author: {
    fontSize: 13,
    color: COLORS.muted,
    marginBottom: 8,
  },
  metaRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 14,
  },
  metaItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  metaText: {
    fontSize: 13,
    color: COLORS.muted,
  },
});
