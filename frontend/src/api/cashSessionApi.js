import api from "./axios";

export const cashSessionApi = {
  getCurrentCashSession: () => api.get("/cash-sessions/current"),
  openCashSession: (payload) => api.post("/cash-sessions/open", payload),
  closeCashSession: (id, payload) => api.post(`/cash-sessions/${id}/close`, payload),
  getCashSessions: (params) => api.get("/cash-sessions", { params }),

  // Backward-compatible aliases for existing callers.
  getCurrent: () => api.get("/cash-sessions/current"),
  open: (payload) => api.post("/cash-sessions/open", payload),
  close: (id, payload) => api.post(`/cash-sessions/${id}/close`, payload),
  getSessions: (params) => api.get("/cash-sessions", { params })
};
