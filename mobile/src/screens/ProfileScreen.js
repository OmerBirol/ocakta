import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Alert, Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import RecipeCard from "../components/RecipeCard";
import ProfileConnections from "../components/ProfileConnections";
import GoogleSignInButton from "../components/GoogleSignInButton";
import { Button, EmptyState } from "../components/ui";
import { COLORS } from "../config";
import { useAuth } from "../context/AuthContext";
import { fetchUser, fetchUserFollows, fetchUserRecipes } from "../api/users";
import { fetchCollection } from "../api/me";
import { mapRecipeList, mapUser } from "../api/map";
import { shouldReload } from "../utils/focusReload";

const MENU = [
  { icon: "book-outline", label: "Tarif Defterim", screen: "Collection" },
  { icon: "cart-outline", label: "Alışveriş listesi", screen: "ShoppingList" },
  { icon: "settings-outline", label: "Ayarlar", screen: "Settings" },
];

const PROFILE_TABS = [
  { id: "recipes", label: "Tariflerim" },
  { id: "cooked", label: "Pişirdiklerim" },
];

export default function ProfileScreen({ navigation }) {
  const { user, token, logout, linkGoogle, updateUser } = useAuth();
  const [stats, setStats] = useState(null);
  const [tab, setTab] = useState("recipes");
  const [tabRecipes, setTabRecipes] = useState([]);
  const [tabLoading, setTabLoading] = useState(false);
  const [followers, setFollowers] = useState([]);
  const [following, setFollowing] = useState([]);
  const [recipeTabCount, setRecipeTabCount] = useState(0);
  const [cookedTabCount, setCookedTabCount] = useState(0);
  const [linkError, setLinkError] = useState("");

  useFocusEffect(
    useCallback(() => {
      if (!user?.id) return;
      if (!shouldReload("profile-stats", 45000)) return;
      let active = true;
      (async () => {
        try {
          const [res, followersRes, followingRes] = await Promise.all([
            fetchUser(user.id, token),
            fetchUserFollows(user.id, "followers", token),
            fetchUserFollows(user.id, "following", token),
          ]);
          if (!active) return;
          setStats(mapUser(res.user || res));
          const followerList = (followersRes.users || followersRes || []).map(mapUser).filter(Boolean);
          const followingList = (followingRes.users || followingRes || []).map(mapUser).filter(Boolean);
          setFollowers(followerList.slice(0, 8));
          setFollowing(followingList.slice(0, 8));
        } catch {
          // sessizce gec
        }
      })();
      return () => {
        active = false;
      };
    }, [user?.id, token])
  );

  const loadTab = useCallback(async () => {
    if (!user?.id) return;
    setTabLoading(true);
    try {
      if (tab === "recipes") {
        const data = await fetchUserRecipes(user.id, { includePrivate: true }, token);
        const list = mapRecipeList(data).recipes;
        setTabRecipes(list);
        setRecipeTabCount(list.length);
      } else {
        const data = await fetchCollection("cooked", undefined, token);
        const list = mapRecipeList(data).recipes;
        setTabRecipes(list);
        setCookedTabCount(list.length);
      }
    } catch {
      setTabRecipes([]);
    } finally {
      setTabLoading(false);
    }
  }, [user?.id, token, tab]);

  const skipTabEffectRef = useRef(true);

  useEffect(() => {
    if (skipTabEffectRef.current) {
      skipTabEffectRef.current = false;
      return;
    }
    loadTab();
  }, [tab, loadTab]);

  useFocusEffect(
    useCallback(() => {
      if (!shouldReload(`profile-tab-${tab}`, 45000)) return;
      loadTab();
    }, [loadTab, tab])
  );

  const followerCount = stats?.followerCount ?? user?.followerCount ?? 0;
  const followingCount = stats?.followingCount ?? user?.followingCount ?? 0;
  const recipeCount = stats?.recipeCount ?? recipeTabCount;

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={[styles.banner, { backgroundColor: user?.bannerColor || COLORS.primary }]}>
          <View style={styles.avatar}>
            <Text style={styles.avatarEmoji}>{user?.avatarEmoji || "🍳"}</Text>
          </View>
        </View>

        <View style={styles.body}>
          <Text style={styles.name}>{user?.displayName || "Kullanıcı"}</Text>
          <Text style={styles.username}>@{user?.username || ""}</Text>
          {user?.authMethodLabel ? (
            <View style={[styles.authBadge, user.hasGoogleAuth && styles.authBadgeGoogle]}>
              {user.hasGoogleAuth ? (
                <Image
                  source={{ uri: "https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" }}
                  style={styles.authBadgeIcon}
                />
              ) : null}
              <Text style={styles.authBadgeText}>{user.authMethodLabel}</Text>
            </View>
          ) : null}
          {user?.bio ? <Text style={styles.bio}>{user.bio}</Text> : null}

          {!user?.isVerified ? (
            <Pressable
              style={styles.verifyBanner}
              onPress={() => navigation.navigate("Verify", { canGoBack: true })}
            >
              <Text style={styles.verifyBannerText}>
                Tarif paylaşmak için hesabını doğrulaman gerekiyor.
              </Text>
              <Text style={styles.verifyBannerLink}>Doğrula →</Text>
            </Pressable>
          ) : null}

          <View style={styles.stats}>
            <View style={styles.statBtn}>
              <Text style={styles.statNum}>{recipeCount}</Text>
              <Text style={styles.statLabel}>Tarif</Text>
            </View>
            <Pressable
              style={styles.statBtn}
              onPress={() => navigation.navigate("Follows", { id: user?.id, type: "followers" })}
            >
              <Text style={styles.statNum}>{followerCount}</Text>
              <Text style={styles.statLabel}>Takipçi</Text>
            </Pressable>
            <Pressable
              style={styles.statBtn}
              onPress={() => navigation.navigate("Follows", { id: user?.id, type: "following" })}
            >
              <Text style={styles.statNum}>{followingCount}</Text>
              <Text style={styles.statLabel}>Takip</Text>
            </Pressable>
          </View>

          <View style={styles.actionRow}>
            <Button
              title="Tarif Oluştur"
              onPress={() => navigation.navigate("MainTabs", { screen: "Add" })}
              style={{ flex: 1 }}
            />
            <Button
              title="Profili Düzenle"
              variant="outline"
              onPress={() => navigation.navigate("EditProfile")}
              style={{ flex: 1 }}
            />
          </View>

          {user?.canLinkGoogle ? (
            <View style={styles.googleBox}>
              <Text style={styles.googleHint}>Google hesabını bağlayarak girişi kolaylaştır.</Text>
              <GoogleSignInButton
                mode="link"
                showDivider={false}
                onToken={async (idToken) => {
                  setLinkError("");
                  try {
                    const mapped = await linkGoogle(idToken);
                    updateUser(mapped);
                    Alert.alert("Tamam", "Google hesabın bağlandı.");
                  } catch (e) {
                    setLinkError(e.message || "Bağlantı başarısız");
                  }
                }}
                onError={setLinkError}
              />
              {linkError ? <Text style={styles.linkError}>{linkError}</Text> : null}
            </View>
          ) : null}

          <View style={styles.connections}>
            <ProfileConnections
              title="Takip Ettikleri"
              users={following}
              emptyText="Henüz kimseyi takip etmiyorsun."
              onUserPress={(id) => navigation.navigate("UserProfile", { id })}
              onSeeAll={() => navigation.navigate("Follows", { id: user?.id, type: "following" })}
            />
            <ProfileConnections
              title="Takipçileri"
              users={followers}
              emptyText="Henüz takipçin yok."
              onUserPress={(id) => navigation.navigate("UserProfile", { id })}
              onSeeAll={() => navigation.navigate("Follows", { id: user?.id, type: "followers" })}
            />
          </View>

          <View style={styles.menu}>
            {MENU.map((item) => (
              <Pressable
                key={item.screen}
                style={styles.menuItem}
                onPress={() => navigation.navigate(item.screen)}
              >
                <Ionicons name={item.icon} size={22} color={COLORS.primary} />
                <Text style={styles.menuLabel}>{item.label}</Text>
                <Ionicons name="chevron-forward" size={20} color={COLORS.muted} />
              </Pressable>
            ))}
          </View>

          <View style={styles.profileTabs}>
            {PROFILE_TABS.map((t) => (
              <Pressable
                key={t.id}
                style={[styles.profileTab, tab === t.id && styles.profileTabActive]}
                onPress={() => setTab(t.id)}
              >
                <Text style={[styles.profileTabText, tab === t.id && styles.profileTabTextActive]}>
                  {t.label} ({t.id === "recipes" ? recipeTabCount : cookedTabCount})
                </Text>
              </Pressable>
            ))}
          </View>

          <View style={styles.tabContent}>
            {tabLoading ? (
              <ActivityIndicator color={COLORS.primary} style={{ marginTop: 20 }} />
            ) : tabRecipes.length === 0 ? (
              <EmptyState
                title={tab === "recipes" ? "Henüz tarif yok" : "Pişirdiğin tarif yok"}
                subtitle={tab === "recipes" ? "İlk tarifini ekle!" : "Bir tarifi pişirdim olarak işaretle."}
              />
            ) : (
              tabRecipes.map((item) => (
                <RecipeCard
                  key={item.id}
                  recipe={item}
                  onPress={() => navigation.navigate("RecipeDetail", { id: item.id })}
                />
              ))
            )}
          </View>

          <Pressable
            style={styles.deleteAccount}
            onPress={() => navigation.navigate("EditProfile")}
          >
            <Text style={styles.deleteAccountText}>Hesabı Kapat</Text>
          </Pressable>

          <Button title="Çıkış yap" variant="outline" onPress={logout} style={{ marginTop: 12 }} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  scroll: { paddingBottom: 32 },
  banner: { height: 120, alignItems: "center", justifyContent: "flex-end" },
  avatar: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: COLORS.card,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: -44,
    borderWidth: 4,
    borderColor: COLORS.background,
  },
  avatarEmoji: { fontSize: 40 },
  body: { padding: 20, paddingTop: 56, alignItems: "center" },
  name: { fontSize: 22, fontWeight: "800", color: COLORS.text },
  username: { fontSize: 15, color: COLORS.muted, marginTop: 2 },
  authBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: COLORS.primarySoft,
  },
  authBadgeGoogle: {},
  authBadgeIcon: { width: 14, height: 14 },
  authBadgeText: { fontSize: 12, fontWeight: "600", color: COLORS.primary },
  bio: { fontSize: 14, color: COLORS.text, textAlign: "center", marginTop: 10 },
  verifyBanner: {
    width: "100%",
    marginTop: 14,
    backgroundColor: COLORS.primarySoft,
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.primary,
  },
  verifyBannerText: { fontSize: 14, color: COLORS.text, lineHeight: 20 },
  verifyBannerLink: { marginTop: 6, fontSize: 14, fontWeight: "700", color: COLORS.primary },
  stats: { flexDirection: "row", gap: 32, marginTop: 16 },
  statBtn: { alignItems: "center" },
  statNum: { fontSize: 18, fontWeight: "800", color: COLORS.text },
  statLabel: { fontSize: 13, color: COLORS.muted, marginTop: 2 },
  actionRow: { flexDirection: "row", gap: 10, width: "100%", marginTop: 16 },
  googleBox: {
    width: "100%",
    marginTop: 14,
    backgroundColor: COLORS.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 12,
  },
  googleHint: { fontSize: 13, color: COLORS.muted, marginBottom: 8, lineHeight: 18 },
  linkError: { color: COLORS.danger, fontSize: 13, marginTop: 6 },
  connections: { width: "100%", marginTop: 20 },
  menu: { width: "100%", marginTop: 8 },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: COLORS.card,
    borderRadius: 12,
    padding: 16,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  menuLabel: { flex: 1, fontSize: 16, fontWeight: "600", color: COLORS.text },
  profileTabs: {
    flexDirection: "row",
    width: "100%",
    marginTop: 16,
    marginBottom: 12,
    backgroundColor: COLORS.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 4,
  },
  profileTab: { flex: 1, minHeight: 38, borderRadius: 9, alignItems: "center", justifyContent: "center", paddingHorizontal: 4 },
  profileTabActive: { backgroundColor: COLORS.primary },
  profileTabText: { fontSize: 12, fontWeight: "700", color: COLORS.muted, textAlign: "center" },
  profileTabTextActive: { color: "#fff" },
  tabContent: { width: "100%" },
  deleteAccount: { marginTop: 20, paddingVertical: 8 },
  deleteAccountText: { color: COLORS.danger, fontWeight: "600", fontSize: 15 },
});
