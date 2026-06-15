import api from "./axios";

export const inventoryApi = {
  getInventoryMovements: (params) => api.get("/inventory/movements", { params }),
  createInventoryAdjustment: (payload) => api.post("/inventory/adjustments", payload)
};

