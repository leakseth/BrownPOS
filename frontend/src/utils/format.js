import { formatDateTime, formatMoney } from "./formatters";

export function formatCurrency(value, currencyCode = "USD") {
  return formatMoney(value, currencyCode);
}

export { formatDateTime };
