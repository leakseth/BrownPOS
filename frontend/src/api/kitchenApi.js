import api from "./axios";

export const kitchenApi = {
  getOrders: (includeCompleted = false) =>
    api.get("/kitchen/orders", { params: { includeCompleted } }),
  updateStatus: (saleId, fulfillmentStatus) =>
    api.patch(`/kitchen/orders/${saleId}/status`, { fulfillmentStatus })
};
