import { formatDateTime, formatMoney } from "./formatters";

export function formatCurrency(value, currencyCode = "USD") {
  return formatMoney(value, currencyCode);
}

export function formatKhr(amount) {
  const numeric = Number(amount || 0);
  if (!Number.isFinite(numeric)) {
    return "0 ៛";
  }
  const rounded = Math.round(numeric);
  return `${new Intl.NumberFormat("en-US").format(rounded)} ៛`;
}

export function formatKhrEquivalent(amount, exchangeRateKhr = 4100, currencyCode = "USD") {
  if (String(currencyCode || "USD").toUpperCase() !== "USD") {
    return "";
  }
  const rate = Number(exchangeRateKhr || 0);
  const value = Number(amount || 0);
  if (!Number.isFinite(rate) || rate <= 0 || !Number.isFinite(value)) {
    return "";
  }
  return formatKhr(value * rate);
}

export { formatDateTime };
