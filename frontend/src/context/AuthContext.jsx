import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { TOKEN_KEY, UNAUTHORIZED_EVENT, USER_KEY } from "../api/axios";
import { authApi } from "../api/authApi";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const clearSession = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    setUser(null);
  }, []);

  const logout = useCallback(() => {
    clearSession();
  }, [clearSession]);

  const refreshCurrentUser = useCallback(async () => {
    const meRes = await authApi.me();
    localStorage.setItem(USER_KEY, JSON.stringify(meRes.data));
    setUser(meRes.data);
    return meRes.data;
  }, []);

  useEffect(() => {
    const storedUser = localStorage.getItem(USER_KEY);
    const token = localStorage.getItem(TOKEN_KEY);

    let hasStoredUser = false;
    if (storedUser) {
      try {
        setUser(JSON.parse(storedUser));
        hasStoredUser = true;
      } catch {
        localStorage.removeItem(USER_KEY);
      }
    }

    if (!token) {
      setLoading(false);
      return;
    }

    refreshCurrentUser()
      .catch((error) => {
        // Only clear session on real auth rejection (401/403) or when no cached user exists.
        // Network errors while offline keep the cached session active so offline POS keeps working.
        if (error?.response || !hasStoredUser) {
          clearSession();
        }
      })
      .finally(() => setLoading(false));
  }, [clearSession, refreshCurrentUser]);

  useEffect(() => {
    const onUnauthorized = () => {
      clearSession();
      setLoading(false);
    };

    window.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
  }, [clearSession]);

  const login = async (email, password) => {
    const res = await authApi.login({ email, password });
    const token = res.data?.token;

    if (!token) {
      throw new Error("Missing JWT token in login response.");
    }

    localStorage.setItem(TOKEN_KEY, token);
    return refreshCurrentUser();
  };

  const register = async (payload) => {
    const res = await authApi.register(payload);
    return res.data;
  };

  const value = useMemo(
    () => ({
      user,
      loading,
      isAuthenticated: Boolean(user),
      login,
      register,
      logout
    }),
    [user, loading, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider.");
  }
  return ctx;
}
