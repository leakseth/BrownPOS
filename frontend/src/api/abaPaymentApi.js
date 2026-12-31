import api from "./axios";

export const abaPaymentApi = {
  createAbaQr: (payload) => api.post("/payments/aba/create-qr", payload),
  getAbaPaymentStatus: (transactionId) => api.get(`/payments/aba/${transactionId}/status`),
  confirmMockAbaPayment: (transactionId, status = "PAID") =>
    api.post(`/payments/aba/${transactionId}/mock-confirm`, { status })
};
