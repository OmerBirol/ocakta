import { Pressable, StyleSheet, Text, View } from "react-native";
import { Button } from "./ui";
import { COLORS } from "../config";

export default function UserRow({ user, onPress, following, onToggleFollow, showFollow = true }) {
  return (
    <Pressable style={({ pressed }) => [styles.row, pressed && styles.pressed]} onPress={onPress}>
      <View style={[styles.avatar, { backgroundColor: user.bannerColor || COLORS.primary }]}>
        <Text style={styles.avatarEmoji}>{user.avatarEmoji || "🍳"}</Text>
      </View>
      <View style={styles.info}>
        <Text style={styles.name} numberOfLines={1}>
          {user.displayName || "Kullanıcı"}
        </Text>
        <Text style={styles.username} numberOfLines={1}>
          @{user.username}
        </Text>
        <Text style={styles.meta}>
          {user.recipeCount || 0} tarif · {user.followerCount || 0} takipçi
        </Text>
      </View>
      {showFollow && onToggleFollow ? (
        <Button
          title={following ? "Takipte" : "Takip et"}
          variant={following ? "outline" : "primary"}
          onPress={onToggleFollow}
          style={styles.followBtn}
        />
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.card,
    borderRadius: 14,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 12,
  },
  pressed: { opacity: 0.85 },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarEmoji: { fontSize: 24 },
  info: { flex: 1 },
  name: { fontSize: 16, fontWeight: "700", color: COLORS.text },
  username: { fontSize: 13, color: COLORS.muted },
  meta: { fontSize: 12, color: COLORS.muted, marginTop: 2 },
  followBtn: { paddingVertical: 8, paddingHorizontal: 14 },
});
