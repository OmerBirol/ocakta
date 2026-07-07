import { useCallback, useState } from "react";
import {
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import RecipeCard from "../components/RecipeCard";
import ProfileConnections from "../components/ProfileConnections";
import { Button, Loading, ErrorView, EmptyState } from "../components/ui";
import { COLORS } from "../config";
import { useAuth } from "../context/AuthContext";
import { useViewerState } from "../context/ViewerStateContext";
import {
  fetchUser,
  fetchUserRecipes,
  fetchUserFollows,
  blockUser,
  unblockUser,
  fetchBlockedUsers,
} from "../api/users";
import { mapRecipeList, mapUser } from "../api/map";
import { shouldReload } from "../utils/focusReload";

export default function UserProfileScreen({ route, navigation }) {
  const userId = route.params?.id;
  const { token, user: me } = useAuth();
  const { isFollowing, toggleFollow } = useViewerState();
  const [profile, setProfile] = useState(null);
  const [recipes, setRecipes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [blocked, setBlocked] = useState(false);
  const [followers, setFollowers] = useState([]);
  const [following, setFollowing] = useState([]);
  const isSelf = me?.id === userId;

  const load = useCallback(
    async (refresh = false) => {
      if (refresh) setRefreshing(true);
      else setLoading(true);
      try {
        const [res, r, followersRes, followingRes] = await Promise.all([
          fetchUser(userId, token),
          fetchUserRecipes(userId, { includePrivate: isSelf }, token),
          fetchUserFollows(userId, "followers", token),
          fetchUserFollows(userId, "following", token),
        ]);
        const u = mapUser(res.user || res);
        setProfile(u);
        setRecipes(mapRecipeList(r).recipes);
        const followerList = (followersRes.users || followersRes || []).map(mapUser).filter(Boolean);
        const followingList = (followingRes.users || followingRes || []).map(mapUser).filter(Boolean);
        setFollowers(followerList.slice(0, 8));
        setFollowing(followingList.slice(0, 8));
        if (!isSelf && token) {
          try {
            const blocks = await fetchBlockedUsers(token);
            setBlocked(
              Array.isArray(blocks) && blocks.some((b) => b.user_id === userId)
            );
          } catch {
            // engel listesi alınamadı, görmezden gel
          }
        }
      } catch (e) {
        setError(e.message);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [userId, token, isSelf]
  );

  async function toggleBlock() {
    try {
      if (blocked) {
        await unblockUser(userId, token);
        setBlocked(false);
      } else {
        await blockUser(userId, token);
        setBlocked(true);
      }
    } catch (e) {
      Alert.alert("Hata", e.message || "İşlem başarısız.");
    }
  }

  function openOptions() {
    if (!token) {
      Alert.alert("Giriş gerekli", "Bu işlem için giriş yapmalısın.");
      return;
    }
    Alert.alert(profile?.displayName || "Kullanıcı", null, [
      {
        text: blocked ? "Engeli kaldır" : "Engelle",
        style: blocked ? "default" : "destructive",
        onPress: toggleBlock,
      },
      { text: "Vazgeç", style: "cancel" },
    ]);
  }

  useFocusEffect(
    useCallback(() => {
      if (shouldReload(`user-profile-${userId}`, 45000)) load();
    }, [load, userId])
  );

  if (loading && !profile) return <Loading />;
  if (error && !profile) return <ErrorView message={error} onRetry={() => load()} />;

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} />}
      >
        <View style={[styles.banner, { backgroundColor: profile?.bannerColor || COLORS.primary }]}>
          <View style={styles.avatar}>
            <Text style={styles.avatarEmoji}>{profile?.avatarEmoji || "🍳"}</Text>
          </View>
        </View>

        <View style={styles.body}>
          <Text style={styles.name}>{profile?.displayName}</Text>
          <Text style={styles.username}>@{profile?.username}</Text>
          {profile?.bio ? <Text style={styles.bio}>{profile.bio}</Text> : null}

          <View style={styles.stats}>
            <Text style={styles.stat}>{profile?.recipeCount || recipes.length} tarif</Text>
            <Pressable onPress={() => navigation.push("Follows", { id: userId, type: "followers" })}>
              <Text style={styles.statLink}>{profile?.followerCount || 0} takipçi</Text>
            </Pressable>
            <Pressable onPress={() => navigation.push("Follows", { id: userId, type: "following" })}>
              <Text style={styles.statLink}>{profile?.followingCount || 0} takip</Text>
            </Pressable>
          </View>

          {!isSelf ? (
            <View style={styles.actionRow}>
              <Button
                title={
                  blocked
                    ? "Engellendi"
                    : isFollowing(userId)
                      ? "Takipten çık"
                      : "Takip et"
                }
                variant={blocked || isFollowing(userId) ? "outline" : "primary"}
                onPress={() => toggleFollow(userId)}
                disabled={blocked}
                style={{ flex: 1 }}
              />
              <Pressable style={styles.optionsBtn} onPress={openOptions}>
                <Ionicons name="ellipsis-horizontal" size={22} color={COLORS.text} />
              </Pressable>
            </View>
          ) : null}

          <View style={styles.connections}>
            <ProfileConnections
              title="Takip Ettikleri"
              users={following}
              emptyText="Bu kullanıcı henüz kimseyi takip etmiyor."
              onUserPress={(id) => navigation.push("UserProfile", { id })}
              onSeeAll={() => navigation.push("Follows", { id: userId, type: "following" })}
            />
            <ProfileConnections
              title="Takipçileri"
              users={followers}
              emptyText="Henüz takipçi yok."
              onUserPress={(id) => navigation.push("UserProfile", { id })}
              onSeeAll={() => navigation.push("Follows", { id: userId, type: "followers" })}
            />
          </View>

          <Text style={styles.section}>Tarifler ({recipes.length})</Text>
          {blocked ? (
            <EmptyState
              emoji="🚫"
              title="Bu kullanıcıyı engelledin"
              subtitle="Engeli kaldırınca tarifleri tekrar görünür."
            />
          ) : recipes.length === 0 ? (
            <EmptyState title="Tarif yok" />
          ) : (
            recipes.map((item) => (
              <RecipeCard
                key={item.id}
                recipe={item}
                onPress={() => navigation.navigate("RecipeDetail", { id: item.id })}
              />
            ))
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  banner: { height: 100, alignItems: "center", justifyContent: "flex-end" },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: COLORS.card,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: -40,
    borderWidth: 4,
    borderColor: COLORS.background,
  },
  avatarEmoji: { fontSize: 36 },
  body: { padding: 20, paddingTop: 52 },
  name: { fontSize: 22, fontWeight: "800", color: COLORS.text, textAlign: "center" },
  username: { textAlign: "center", color: COLORS.muted, marginBottom: 8 },
  bio: { textAlign: "center", color: COLORS.text, marginBottom: 12 },
  actionRow: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 16 },
  connections: { marginBottom: 16 },
  optionsBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.card,
    alignItems: "center",
    justifyContent: "center",
  },
  stats: { flexDirection: "row", justifyContent: "center", gap: 16, marginBottom: 16 },
  stat: { fontSize: 14, color: COLORS.muted, fontWeight: "600" },
  statLink: { fontSize: 14, color: COLORS.primary, fontWeight: "700" },
  section: { fontSize: 18, fontWeight: "700", color: COLORS.primary, marginBottom: 12 },
});
