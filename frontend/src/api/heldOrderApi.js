import api from "./axios";

export const heldOrderApi = {
  getAll: () => api.get("/held-orders"),
  create: (payload) => api.post("/held-orders", payload),
  remove: (id) => api.delete(`/held-orders/${id}`)
};
