import api from "./axios";

export const modifierApi = {
  getAll: (params = {}) => api.get("/modifiers", { params }),
  getById: (id) => api.get(`/modifiers/${id}`),
  create: (payload) => api.post("/modifiers", payload),
  update: (id, payload) => api.put(`/modifiers/${id}`, payload),
  remove: (id) => api.delete(`/modifiers/${id}`)
};
