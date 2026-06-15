import api from "./axios";

export const cashMovementApi = {
  getCashMovements: (params) => api.get("/cash-movements", { params }),
  createCashMovement: (payload) => api.post("/cash-movements", payload)
};

