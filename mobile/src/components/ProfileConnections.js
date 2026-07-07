import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { COLORS } from "../config";

export default function ProfileConnections({
  title,
  users = [],
  emptyText,
  onUserPress,
  onSeeAll,
}) {
  return (
    <View style={styles.wrap}>
      <View style={styles.head}>
        <Text style={styles.title}>{title}</Text>
        {onSeeAll && users.length > 0 ? (
          <Pressable onPress={onSeeAll}>
            <Text style={styles.seeAll}>Tümünü gör</Text>
          </Pressable>
        ) : null}
      </View>
      {users.length === 0 ? (
        <Text style={styles.empty}>{emptyText}</Text>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {users.map((u) => (
            <Pressable key={u.id} style={styles.item} onPress={() => onUserPress?.(u.id)}>
              <View style={[styles.avatar, { backgroundColor: u.bannerColor || COLORS.primary }]}>
                <Text style={styles.emoji}>{u.avatarEmoji || "🍳"}</Text>
              </View>
              <Text style={styles.name} numberOfLines={1}>
                {u.displayName}
              </Text>
              <Text style={styles.handle} numberOfLines={1}>
                @{u.username}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: 16 },
  head: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 },
  title: { fontSize: 15, fontWeight: "700", color: COLORS.text },
  seeAll: { fontSize: 13, fontWeight: "600", color: COLORS.primary },
  empty: { fontSize: 13, color: COLORS.muted, fontStyle: "italic" },
  item: { width: 88, marginRight: 10, alignItems: "center" },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 6,
  },
  emoji: { fontSize: 22 },
  name: { fontSize: 12, fontWeight: "700", color: COLORS.text, textAlign: "center" },
  handle: { fontSize: 11, color: COLORS.muted, textAlign: "center" },
});
