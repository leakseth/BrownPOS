import { codeToLabel } from "../utils/formatters";

function StatusBadge({ value, label, size = "md", className = "" }) {
  const normalized = String(value ?? "").toUpperCase();

  const toneClass =
    {
      ACTIVE: "bg-emerald-100 text-emerald-700 ring-1 ring-emerald-200",
      OPEN: "bg-emerald-100 text-emerald-700 ring-1 ring-emerald-200",
      COMPLETED: "bg-emerald-100 text-emerald-700 ring-1 ring-emerald-200",
      PAID: "bg-emerald-100 text-emerald-700 ring-1 ring-emerald-200",
      SUCCESS: "bg-emerald-100 text-emerald-700 ring-1 ring-emerald-200",
      PARTIALLY_REFUNDED: "bg-amber-100 text-amber-700 ring-1 ring-amber-200",
      LOW_STOCK: "bg-amber-100 text-amber-700 ring-1 ring-amber-200",
      PENDING: "bg-amber-100 text-amber-700 ring-1 ring-amber-200",
      CASH_IN: "bg-emerald-100 text-emerald-700 ring-1 ring-emerald-200",
      SALE_CASH_IN: "bg-emerald-100 text-emerald-700 ring-1 ring-emerald-200",
      CASH_OUT: "bg-red-100 text-red-700 ring-1 ring-red-200",
      REFUND_CASH_OUT: "bg-red-100 text-red-700 ring-1 ring-red-200",
      ADJUSTMENT: "bg-sky-100 text-sky-700 ring-1 ring-sky-200",
      VOID_RESTORE: "bg-orange-100 text-orange-700 ring-1 ring-orange-200",
      PURCHASE: "bg-brownpos-100 text-brownpos-700 ring-1 ring-brownpos-200",
      VOIDED: "bg-red-100 text-red-700 ring-1 ring-red-200",
      REFUNDED: "bg-sky-100 text-sky-700 ring-1 ring-sky-200",
      INACTIVE: "bg-slate-200 text-slate-700 ring-1 ring-slate-300",
      CLOSED: "bg-slate-200 text-slate-700 ring-1 ring-slate-300",
      FAILED: "bg-red-100 text-red-700 ring-1 ring-red-200"
    }[normalized] || "bg-slate-100 text-slate-700";

  const sizeClass = size === "sm" ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-1 text-xs";

  return (
    <span className={`inline-flex rounded-full font-semibold ${sizeClass} ${toneClass} ${className}`}>
      {label || codeToLabel(normalized)}
    </span>
  );
}

export default StatusBadge;
