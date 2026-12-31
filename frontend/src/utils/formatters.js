function toNumber(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function codeToLabel(value, fallback = "-") {
  const raw = String(value || "").trim();
  if (!raw) {
    return fallback;
  }
  return raw
    .toLowerCase()
    .split("_")
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export function formatMoney(amount, currency = "USD") {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currency || "USD"
  }).format(toNumber(amount));
}

export function formatDateTime(value) {
  if (!value) {
    return "-";
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "-";
  }
  return date.toLocaleString();
}

export function formatDate(value) {
  if (!value) {
    return "-";
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "-";
  }
  return date.toLocaleDateString();
}

export function formatSaleStatus(status) {
  const normalized = String(status || "").toUpperCase();
  const labels = {
    COMPLETED: "Completed",
    VOIDED: "Voided",
    PARTIALLY_REFUNDED: "Partially Refunded",
    REFUNDED: "Refunded"
  };
  return labels[normalized] || codeToLabel(normalized);
}

export function formatPaymentStatus(status) {
  const normalized = String(status || "").toUpperCase();
  const labels = {
    PAID: "Paid",
    PENDING: "Pending",
    FAILED: "Failed",
    EXPIRED: "Expired",
    CANCELLED: "Cancelled",
    SUCCESS: "Paid",
    VOIDED: "Voided"
  };
  return labels[normalized] || codeToLabel(normalized);
}

export function formatPaymentMethod(method) {
  const normalized = String(method || "").toUpperCase();
  const labels = {
    CASH: "Cash",
    CARD: "Card",
    QR: "QR",
    ABA_QR: "ABA QR",
    ABA_QR_MANUAL: "ABA QR Manual",
    ABA_PAYWAY_SANDBOX: "ABA PayWay Sandbox",
    E_WALLET: "E-Wallet",
    BANK_TRANSFER: "Bank Transfer",
    OTHER: "Other"
  };
  return labels[normalized] || codeToLabel(normalized);
}

export function formatInventoryMovementType(type) {
  const normalized = String(type || "").toUpperCase();
  const labels = {
    SALE: "Sale",
    REFUND: "Refund",
    VOID_RESTORE: "Void Restore",
    ADJUSTMENT: "Adjustment",
    PURCHASE: "Purchase",
    IN: "In",
    OUT: "Out"
  };
  return labels[normalized] || codeToLabel(normalized);
}

export function formatCashMovementType(type) {
  const normalized = String(type || "").toUpperCase();
  const labels = {
    CASH_IN: "Cash In",
    CASH_OUT: "Cash Out",
    REFUND: "Refund",
    ADJUSTMENT: "Adjustment",
    OPENING_FLOAT: "System",
    CLOSING_FLOAT: "System",
    SALE_CASH_IN: "Sale Cash In",
    REFUND_CASH_OUT: "Refund Cash Out",
    MANUAL_IN: "Cash In",
    MANUAL_OUT: "Cash Out",
    SYSTEM_CORRECTION: "System Correction"
  };
  return labels[normalized] || "System";
}

export function formatOrderType(type) {
  const normalized = String(type || "").toUpperCase();
  const labels = {
    TAKEAWAY: "Takeaway",
    DINE_IN: "Dine-in",
    DELIVERY: "Delivery"
  };
  return labels[normalized] || "Takeaway";
}

export function formatQueueNumber(queueNumber) {
  if (queueNumber == null || queueNumber === "") {
    return "";
  }
  const num = Number(queueNumber);
  if (!Number.isFinite(num) || num <= 0) {
    return "";
  }
  return `#${String(Math.floor(num)).padStart(3, "0")}`;
}

export function formatUserRole(role) {
  const normalized = String(role || "").toUpperCase();
  const labels = {
    ADMIN: "Admin",
    CASHIER: "Cashier"
  };
  return labels[normalized] || codeToLabel(normalized);
}

export { codeToLabel };
