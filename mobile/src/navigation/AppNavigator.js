import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { Ionicons } from "@expo/vector-icons";
import { COLORS } from "../config";
import { useAuth } from "../context/AuthContext";

import LoginScreen from "../screens/LoginScreen";
import RegisterScreen from "../screens/RegisterScreen";
import ForgotPasswordScreen from "../screens/ForgotPasswordScreen";
import ResetPasswordScreen from "../screens/ResetPasswordScreen";
import VerifyScreen from "../screens/VerifyScreen";
import KvkkScreen from "../screens/KvkkScreen";
import HomeScreen from "../screens/HomeScreen";
import ExploreScreen from "../screens/ExploreScreen";
import AddRecipeScreen from "../screens/AddRecipeScreen";
import RecipeDetailScreen from "../screens/RecipeDetailScreen";
import ProfileScreen from "../screens/ProfileScreen";
import CollectionScreen from "../screens/CollectionScreen";
import NotificationsScreen from "../screens/NotificationsScreen";
import NotificationsAllScreen from "../screens/NotificationsAllScreen";
import ShoppingListScreen from "../screens/ShoppingListScreen";
import UserProfileScreen from "../screens/UserProfileScreen";
import EditProfileScreen from "../screens/EditProfileScreen";
import FollowsScreen from "../screens/FollowsScreen";
import SettingsScreen from "../screens/SettingsScreen";
import WelcomeScreen from "../screens/WelcomeScreen";
import CookModeScreen from "../screens/CookModeScreen";
import { useNotifications } from "../context/NotificationContext";

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

const ICONS = {
  Home: "home",
  Explore: "search",
  Add: "add-circle",
  Notifications: "notifications",
  Profile: "person",
};

const screenOptions = {
  headerStyle: { backgroundColor: COLORS.background },
  headerTintColor: COLORS.primary,
  headerTitleStyle: { fontWeight: "700", color: COLORS.text },
  headerBackButtonDisplayMode: "minimal",
  headerBackTitle: "",
  headerBackTitleVisible: false,
  contentStyle: { backgroundColor: COLORS.background },
};

function MainTabs() {
  const { unreadCount } = useNotifications();
  const badge = unreadCount > 0 ? (unreadCount > 99 ? "99+" : unreadCount) : undefined;

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: COLORS.primary,
        tabBarInactiveTintColor: COLORS.muted,
        tabBarStyle: {
          backgroundColor: COLORS.card,
          borderTopColor: COLORS.border,
        },
        tabBarIcon: ({ color, size, focused }) => {
          const base = ICONS[route.name] || "ellipse";
          const name = focused ? base : `${base}-outline`;
          return <Ionicons name={name} size={size} color={color} />;
        },
      })}
    >
      <Tab.Screen name="Home" component={HomeScreen} options={{ title: "Ana Sayfa" }} />
      <Tab.Screen name="Explore" component={ExploreScreen} options={{ title: "Keşfet" }} />
      <Tab.Screen name="Add" component={AddRecipeScreen} options={{ title: "Paylaş" }} />
      <Tab.Screen
        name="Notifications"
        component={NotificationsScreen}
        options={{ title: "Bildirimler", tabBarBadge: badge }}
      />
      <Tab.Screen name="Profile" component={ProfileScreen} options={{ title: "Profil" }} />
    </Tab.Navigator>
  );
}

function AuthStack() {
  return (
    <Stack.Navigator screenOptions={screenOptions}>
      <Stack.Screen name="Login" component={LoginScreen} options={{ headerShown: false }} />
      <Stack.Screen name="Register" component={RegisterScreen} options={{ title: "Kayıt ol" }} />
      <Stack.Screen name="Kvkk" component={KvkkScreen} options={{ title: "KVKK" }} />
      <Stack.Screen
        name="ForgotPassword"
        component={ForgotPasswordScreen}
        options={{ title: "Şifremi unuttum" }}
      />
      <Stack.Screen
        name="ResetPassword"
        component={ResetPasswordScreen}
        options={{ title: "Yeni şifre" }}
      />
    </Stack.Navigator>
  );
}

function AppStack() {
  const { pendingVerify, pendingWelcome } = useAuth();
  const initialRoute = pendingWelcome ? "Welcome" : pendingVerify ? "Verify" : "MainTabs";

  return (
    <Stack.Navigator
      screenOptions={screenOptions}
      initialRouteName={initialRoute}
    >
      <Stack.Screen name="Welcome" component={WelcomeScreen} options={{ title: "Hoş geldin", headerBackVisible: false }} />
      <Stack.Screen name="MainTabs" component={MainTabs} options={{ headerShown: false }} />
      <Stack.Screen
        name="Verify"
        component={VerifyScreen}
        options={({ route }) => ({
          title: "Doğrulama",
          headerBackVisible: Boolean(route.params?.canGoBack),
          gestureEnabled: Boolean(route.params?.canGoBack),
        })}
      />
      <Stack.Screen name="Kvkk" component={KvkkScreen} options={{ title: "KVKK" }} />
      <Stack.Screen name="RecipeDetail" component={RecipeDetailScreen} options={{ title: "Tarif" }} />
      <Stack.Screen name="EditRecipe" component={AddRecipeScreen} options={{ title: "Tarifi düzenle" }} />
      <Stack.Screen name="Collection" component={CollectionScreen} options={{ title: "Tarif Defterim" }} />
      <Stack.Screen name="ShoppingList" component={ShoppingListScreen} options={{ title: "Alışveriş listesi" }} />
      <Stack.Screen
        name="NotificationsAll"
        component={NotificationsAllScreen}
        options={{ title: "Tüm bildirimler" }}
      />
      <Stack.Screen name="UserProfile" component={UserProfileScreen} options={{ title: "Profil" }} />
      <Stack.Screen name="EditProfile" component={EditProfileScreen} options={{ title: "Profili düzenle" }} />
      <Stack.Screen name="Follows" component={FollowsScreen} options={{ title: "Takip" }} />
      <Stack.Screen name="Settings" component={SettingsScreen} options={{ title: "Ayarlar" }} />
      <Stack.Screen
        name="CookMode"
        component={CookModeScreen}
        options={{ headerShown: false, presentation: "fullScreenModal" }}
      />
    </Stack.Navigator>
  );
}

export default function AppNavigator({ isLoggedIn }) {
  return isLoggedIn ? <AppStack /> : <AuthStack />;
}
