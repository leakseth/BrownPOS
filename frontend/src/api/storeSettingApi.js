import api from "./axios";

export const storeSettingApi = {
  getSettings: () => api.get("/store-settings"),
  updateSettings: (payload) => api.put("/store-settings", payload),
  updateSettingByKey: (key, payload) => api.put(`/store-settings/${key}`, payload)
};

