import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "./AuthContext";
import { fetchMyState } from "../api/me";
import {
  toggleLike as apiToggleLike,
  toggleSave as apiToggleSave,
  toggleCooked as apiToggleCooked,
} from "../api/recipes";
import { followUser, unfollowUser } from "../api/users";

const ViewerStateContext = createContext(null);

const EMPTY = { likedIds: [], savedIds: [], cookedIds: [], followingIds: [] };

export function ViewerStateProvider({ children }) {
  const { token, isLoggedIn } = useAuth();
  const [state, setState] = useState(EMPTY);
  const [loading, setLoading] = useState(false);
  const lastTokenRef = useRef(null);

  const refresh = useCallback(async () => {
    if (!token) {
      setState(EMPTY);
      lastTokenRef.current = null;
      return;
    }
    setLoading(true);
    try {
      const data = await fetchMyState(token);
      setState({
        likedIds: data.likedIds || data.liked || [],
        savedIds: data.savedIds || data.saved || [],
        cookedIds: data.cookedIds || data.cooked || [],
        followingIds: data.followingIds || data.following || [],
      });
      lastTokenRef.current = token;
    } catch {
      // sessizce gec; offline veya yetkisiz
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (!token) {
      setState(EMPTY);
      lastTokenRef.current = null;
      return;
    }
    if (lastTokenRef.current === token) return;
    refresh();
  }, [token, refresh]);

  const has = useCallback(
    (key, id) => state[key]?.includes(id),
    [state]
  );

  function optimistic(key, id) {
    setState((prev) => {
      const list = prev[key] || [];
      const next = list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
      return { ...prev, [key]: next };
    });
  }

  const toggleLike = useCallback(
    async (id) => {
      optimistic("likedIds", id);
      try {
        return await apiToggleLike(id, token);
      } catch (e) {
        optimistic("likedIds", id);
        throw e;
      }
    },
    [token]
  );

  const toggleSave = useCallback(
    async (id) => {
      optimistic("savedIds", id);
      try {
        return await apiToggleSave(id, token);
      } catch (e) {
        optimistic("savedIds", id);
        throw e;
      }
    },
    [token]
  );

  const toggleCooked = useCallback(
    async (id) => {
      optimistic("cookedIds", id);
      try {
        return await apiToggleCooked(id, token);
      } catch (e) {
        optimistic("cookedIds", id);
        throw e;
      }
    },
    [token]
  );

  const toggleFollow = useCallback(
    async (userId) => {
      const isFollowing = state.followingIds.includes(userId);
      optimistic("followingIds", userId);
      try {
        return isFollowing ? await unfollowUser(userId, token) : await followUser(userId, token);
      } catch (e) {
        optimistic("followingIds", userId);
        throw e;
      }
    },
    [state.followingIds, token]
  );

  const value = useMemo(
    () => ({
      ...state,
      loading,
      isLoggedIn,
      refresh,
      has,
      isLiked: (id) => has("likedIds", id),
      isSaved: (id) => has("savedIds", id),
      isCooked: (id) => has("cookedIds", id),
      isFollowing: (id) => has("followingIds", id),
      toggleLike,
      toggleSave,
      toggleCooked,
      toggleFollow,
    }),
    [state, loading, isLoggedIn, refresh, has, toggleLike, toggleSave, toggleCooked, toggleFollow]
  );

  return <ViewerStateContext.Provider value={value}>{children}</ViewerStateContext.Provider>;
}

export function useViewerState() {
  const ctx = useContext(ViewerStateContext);
  if (!ctx) throw new Error("useViewerState ViewerStateProvider icinde kullanilmali");
  return ctx;
}
