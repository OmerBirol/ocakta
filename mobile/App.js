import { useEffect } from "react";
import { View } from "react-native";
import { NavigationContainer, createNavigationContainerRef } from "@react-navigation/native";
import * as Notifications from "expo-notifications";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AuthProvider, useAuth } from "./src/context/AuthContext";
import { ViewerStateProvider } from "./src/context/ViewerStateContext";
import { NotificationProvider } from "./src/context/NotificationContext";
import AppNavigator from "./src/navigation/AppNavigator";
import ChatbotFab from "./src/components/ChatbotFab";
import { Loading } from "./src/components/ui";

export const navigationRef = createNavigationContainerRef();

function Root() {
  const { isLoggedIn, booting } = useAuth();

  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      const data = response.notification?.request?.content?.data;
      if (data?.type === "cook-review" && data.recipeId && navigationRef.isReady()) {
        navigationRef.navigate("RecipeDetail", { id: data.recipeId });
      }
    });
    return () => sub.remove();
  }, []);

  if (booting) return <Loading />;
  return (
    <View style={{ flex: 1 }}>
      <NavigationContainer ref={navigationRef}>
        <AppNavigator isLoggedIn={isLoggedIn} />
      </NavigationContainer>
      {isLoggedIn ? <ChatbotFab navigationRef={navigationRef} /> : null}
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <ViewerStateProvider>
          <NotificationProvider>
            <Root />
            <StatusBar style="dark" />
          </NotificationProvider>
        </ViewerStateProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
