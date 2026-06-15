import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { storeSettingApi } from "../api/storeSettingApi";
import { useAuth } from "./AuthContext";

const StoreSettingsContext = createContext(null);

const DEFAULT_STORE_SETTINGS = Object.freeze({
  shopName: "BrownPOS",
  currency: "USD"
});

function normalizeSettings(payload) {
  const data = payload && typeof payload === "object" ? payload : {};
  const shopName = String(data.shopName || "").trim() || DEFAULT_STORE_SETTINGS.shopName;
  const currency = String(data.currency || "").trim() || DEFAULT_STORE_SETTINGS.currency;

  return {
    ...data,
    shopName,
    currency
  };
}

export function StoreSettingsProvider({ children }) {
  const { isAuthenticated } = useAuth();
  const [settings, setSettings] = useState(DEFAULT_STORE_SETTINGS);
  const [loading, setLoading] = useState(false);

  const refreshStoreSettings = useCallback(async () => {
    if (!isAuthenticated) {
      setSettings(DEFAULT_STORE_SETTINGS);
      return DEFAULT_STORE_SETTINGS;
    }

    setLoading(true);
    try {
      const response = await storeSettingApi.getSettings();
      const nextSettings = normalizeSettings(response.data);
      setSettings(nextSettings);
      return nextSettings;
    } catch {
      // Keep UI stable even when settings endpoint is unavailable.
      setSettings(DEFAULT_STORE_SETTINGS);
      return DEFAULT_STORE_SETTINGS;
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (!isAuthenticated) {
      setSettings(DEFAULT_STORE_SETTINGS);
      setLoading(false);
      return;
    }

    refreshStoreSettings();
  }, [isAuthenticated, refreshStoreSettings]);

  const value = useMemo(
    () => ({
      settings,
      loading,
      refreshStoreSettings
    }),
    [settings, loading, refreshStoreSettings]
  );

  return <StoreSettingsContext.Provider value={value}>{children}</StoreSettingsContext.Provider>;
}

export function useStoreSettings() {
  const ctx = useContext(StoreSettingsContext);
  if (!ctx) {
    throw new Error("useStoreSettings must be used inside StoreSettingsProvider.");
  }
  return ctx;
}

