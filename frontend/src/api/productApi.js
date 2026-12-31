import api from "./axios";

export const productApi = {
  getAll: (keyword) => api.get("/products", { params: keyword ? { keyword } : {} }),
  getProducts: (params) => api.get("/products", { params }),
  getById: (id) => api.get(`/products/${id}`),
  getLowStock: (threshold) => api.get("/products/low-stock", { params: threshold ? { threshold } : {} }),
  create: (payload) => api.post("/products", payload),
  update: (id, payload) => api.put(`/products/${id}`, payload),
  remove: (id) => api.delete(`/products/${id}`)
};

