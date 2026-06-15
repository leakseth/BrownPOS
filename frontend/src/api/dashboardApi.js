import api from "./axios";

export const dashboardApi = {
  getSummary: () => api.get("/dashboard/summary"),
  getAnalytics: (params = {}) => api.get("/dashboard/analytics", { params })
};

