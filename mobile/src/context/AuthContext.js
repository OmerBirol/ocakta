import { createContext, useContext, useEffect, useMemo, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  login as loginApi,
  register as registerApi,
  verifyAccount,
  resendVerificationCode,
  fetchVerificationStatus,
  linkGoogleAccount,
} from "../api/auth";
import { mapUser } from "../api/map";

const AuthContext = createContext(null);
const TOKEN_KEY = "ocakta_token";
const USER_KEY = "ocakta_user";

export function AuthProvider({ children }) {
  const [token, setToken] = useState(null);
  const [user, setUser] = useState(null);
  const [booting, setBooting] = useState(true);
  const [pendingVerify, setPendingVerify] = useState(null);
  const [pendingWelcome, setPendingWelcome] = useState(false);
  const [welcomeAfterVerify, setWelcomeAfterVerify] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const [savedToken, savedUser] = await Promise.all([
          AsyncStorage.getItem(TOKEN_KEY),
          AsyncStorage.getItem(USER_KEY),
        ]);
        if (savedToken) setToken(savedToken);
        if (savedUser) {
          const parsed = JSON.parse(savedUser);
          setUser(parsed);
        }
      } finally {
        setBooting(false);
      }
    })();
  }, []);

  async function persist(data) {
    const mapped = mapUser(data.user);
    setToken(data.token);
    setUser(mapped);
    await AsyncStorage.setItem(TOKEN_KEY, data.token);
    await AsyncStorage.setItem(USER_KEY, JSON.stringify(mapped));
    return mapped;
  }

  async function login(loginValue, password) {
    const data = await loginApi(loginValue, password);
    const mapped = await persist(data);
    setPendingVerify(null);
    return mapped;
  }

  async function register(payload) {
    const data = await registerApi(payload);
    const mapped = await persist(data);
    const meta = {
      user: mapped,
      needsVerification: Boolean(data.needsVerification),
      verifyChannel: data.verifyChannel || "email",
      devCode: data.devCode,
    };
    if (meta.needsVerification) {
      setPendingVerify({ channel: meta.verifyChannel, devCode: meta.devCode });
      setWelcomeAfterVerify(true);
    }
    return meta;
  }

  async function completeGoogleAuth(data) {
    const mapped = await persist(data);
    setPendingVerify(null);
    if (data.isNewUser) setPendingWelcome(true);
    return mapped;
  }

  async function linkGoogle(idToken) {
    const result = await linkGoogleAccount(idToken, token);
    const mapped = mapUser(result.user);
    setUser(mapped);
    await AsyncStorage.setItem(USER_KEY, JSON.stringify(mapped));
    return mapped;
  }

  async function submitVerificationCode(code) {
    const result = await verifyAccount(code, token);
    updateUser({
      emailVerified: result.emailVerified,
      phoneVerified: result.phoneVerified,
      isVerified: result.isVerified,
    });
    setPendingVerify(null);
    if (welcomeAfterVerify) {
      setWelcomeAfterVerify(false);
      setPendingWelcome(true);
    }
    return result;
  }

  async function resendCode() {
    return resendVerificationCode(token);
  }

  async function refreshVerification() {
    if (!token) return null;
    const result = await fetchVerificationStatus(token);
    updateUser({
      emailVerified: result.emailVerified,
      phoneVerified: result.phoneVerified,
      isVerified: result.isVerified,
    });
    if (result.isVerified) setPendingVerify(null);
    return result;
  }

  async function logout() {
    setToken(null);
    setUser(null);
    setPendingVerify(null);
    setPendingWelcome(false);
    setWelcomeAfterVerify(false);
    await AsyncStorage.multiRemove([TOKEN_KEY, USER_KEY]);
  }

  function updateUser(patch) {
    setUser((prev) => {
      const next = { ...prev, ...patch };
      AsyncStorage.setItem(USER_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }

  const value = useMemo(
    () => ({
      token,
      user,
      booting,
      pendingVerify,
      pendingWelcome,
      login,
      register,
      completeGoogleAuth,
      linkGoogle,
      logout,
      updateUser,
      submitVerificationCode,
      resendCode,
      refreshVerification,
      clearPendingVerify: () => setPendingVerify(null),
      clearPendingWelcome: () => setPendingWelcome(false),
      isLoggedIn: Boolean(token),
    }),
    [token, user, booting, pendingVerify, pendingWelcome]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth AuthProvider icinde kullanilmali");
  return ctx;
}
