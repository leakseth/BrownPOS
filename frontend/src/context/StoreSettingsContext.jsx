import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { storeSettingApi } from "../api/storeSettingApi";
import { loadOfflineCache, saveOfflineCache } from "../utils/offlineStore";
import { useAuth } from "./AuthContext";

const StoreSettingsContext = createContext(null);

const DEFAULT_STORE_SETTINGS = Object.freeze({
  shopName: "BrownPOS",
  currency: "USD",
  exchangeRateKhr: 4100,
  requireManagerPin: false,
  blindCashClose: false,
  khqrAccountId: "",
  khqrMerchantName: "",
  khqrMerchantCity: "Phnom Penh",
  khqrStaticPayload: ""
});

function normalizeSettings(payload) {
  const data = payload && typeof payload === "object" ? payload : {};
  const shopName = String(data.shopName || "").trim() || DEFAULT_STORE_SETTINGS.shopName;
  const currency = String(data.currency || "").trim() || DEFAULT_STORE_SETTINGS.currency;
  const parsedRate = Number(data.exchangeRateKhr);
  const exchangeRateKhr =
    Number.isFinite(parsedRate) && parsedRate > 0
      ? parsedRate
      : DEFAULT_STORE_SETTINGS.exchangeRateKhr;

  return {
    ...data,
    shopName,
    currency,
    exchangeRateKhr,
    requireManagerPin: Boolean(data.requireManagerPin),
    blindCashClose: Boolean(data.blindCashClose),
    khqrAccountId: String(data.khqrAccountId || "").trim(),
    khqrMerchantName: String(data.khqrMerchantName || "").trim(),
    khqrMerchantCity: String(data.khqrMerchantCity || "").trim() || "Phnom Penh",
    khqrStaticPayload: String(data.khqrStaticPayload || "").trim()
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
      saveOfflineCache("store_settings", nextSettings);
      return nextSettings;
    } catch {
      const cached = await loadOfflineCache("store_settings", null);
      const fallbackSettings = cached ? normalizeSettings(cached) : DEFAULT_STORE_SETTINGS;
      setSettings(fallbackSettings);
      return fallbackSettings;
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

