import api from "./axios";

function requireText(value, fieldLabel) {
  const text = String(value ?? "").trim();
  if (!text) {
    throw new Error(`${fieldLabel} is required.`);
  }
  return text;
}

function toPositiveInt(value, fieldLabel) {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(`${fieldLabel} must be greater than zero.`);
  }
  return parsed;
}

function resolveMaxRefundableQuantity(item) {
  const candidates = [item?.maxQuantity, item?.refundableQuantity, item?.availableQuantity];
  for (const value of candidates) {
    const num = Number(value);
    if (Number.isFinite(num) && num >= 0) {
      return Math.floor(num);
    }
  }
  const purchased = Number(item?.purchasedQuantity ?? item?.quantity);
  const refunded = Number(item?.alreadyRefundedQuantity ?? item?.refundedQuantity ?? 0);
  if (Number.isFinite(purchased) && Number.isFinite(refunded)) {
    return Math.max(Math.floor(purchased - refunded), 0);
  }
  return null;
}

export function buildVoidSalePayload(input) {
  const reason = requireText(input?.reason, "Void reason");
  const payload = {
    reason,
    returnStock: input?.returnStock ?? true
  };
  const pin = String(input?.managerPin ?? "").trim();
  if (pin) {
    payload.managerPin = pin;
  }
  return payload;
}

export function buildRefundSalePayload(input, sale) {
  const saleStatus = String(sale?.status || "").toUpperCase();
  if (saleStatus === "VOIDED") {
    throw new Error("Voided sale cannot be refunded.");
  }
  if (saleStatus === "REFUNDED") {
    throw new Error("Sale is already fully refunded.");
  }

  const reason = requireText(input?.reason, "Refund reason");
  const sourceItems = Array.isArray(input?.items) ? input.items : [];

  const normalizedItems = sourceItems
    .filter((item) => Number(item?.quantity) > 0)
    .map((item) => {
      const saleItemId = Number(item?.saleItemId);
      if (!Number.isInteger(saleItemId) || saleItemId <= 0) {
        throw new Error("Refund item must include a valid sale item ID.");
      }

      const quantity = toPositiveInt(item?.quantity, "Refund quantity");
      const maxRefundable = resolveMaxRefundableQuantity(item);
      if (maxRefundable != null && quantity > maxRefundable) {
        throw new Error(`Refund quantity cannot exceed purchased quantity for sale item #${saleItemId}.`);
      }

      return {
        saleItemId,
        quantity,
        returnToStock: item?.returnToStock ?? true
      };
    });

  if (normalizedItems.length === 0) {
    throw new Error("At least one refund item with quantity greater than zero is required.");
  }

  const payload = {
    reason,
    items: normalizedItems
  };
  const pin = String(input?.managerPin ?? "").trim();
  if (pin) {
    payload.managerPin = pin;
  }
  return payload;
}

export const saleApi = {
  checkout: (payload) => api.post("/sales/checkout", payload),
  getSales: (params) => api.get("/sales", { params }),
  getSaleById: (id) => api.get(`/sales/${id}`),
  // Backward-compatible alias for existing callers.
  getById: (id) => api.get(`/sales/${id}`),
  voidSale: (id, payload) => api.post(`/sales/${id}/void`, buildVoidSalePayload(payload)),
  refundSale: (id, payload) => api.post(`/sales/${id}/refund`, buildRefundSalePayload(payload))
};
