import { useEffect, useMemo, useState } from "react";
import { Calendar, Download, FileSpreadsheet, Printer, RefreshCw } from "lucide-react";
import { dashboardApi } from "../api/dashboardApi";
import { saleApi } from "../api/saleApi";
import { useAuth } from "../context/AuthContext";
import { useStoreSettings } from "../context/StoreSettingsContext";
import { useToast } from "../context/ToastContext";
import Button from "../components/Button";
import ErrorMessage from "../components/ErrorMessage";
import LoadingState from "../components/LoadingState";
import PageHeader from "../components/PageHeader";
import StatCard from "../components/StatCard";
import StatusBadge from "../components/StatusBadge";
import Table from "../components/Table";
import { getErrorMessage } from "../utils/error";
import { formatCurrency, formatDateTime, formatKhrEquivalent } from "../utils/format";
import { formatPaymentMethod, formatSaleStatus } from "../utils/formatters";
import { normalizePageResponse } from "../utils/pageResponse";

const PRESET_RANGES = [
  { id: "today", label: "Today (Z-Report)" },
  { id: "7d", label: "Last 7 Days" },
  { id: "30d", label: "Last 30 Days" },
  { id: "month", label: "This Month" },
  { id: "custom", label: "Custom" }
];

function toLocalDateInput(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function buildRangeParams(preset, customFrom, customTo) {
  const now = new Date();
  const end = `${toLocalDateInput(now)}T23:59:59`;
  if (preset === "today") {
    return { from: `${toLocalDateInput(now)}T00:00:00`, to: end, label: toLocalDateInput(now) };
  }
  if (preset === "7d") {
    const start = new Date(now);
    start.setDate(start.getDate() - 6);
    return {
      from: `${toLocalDateInput(start)}T00:00:00`,
      to: end,
      label: `${toLocalDateInput(start)}_to_${toLocalDateInput(now)}`
    };
  }
  if (preset === "30d") {
    const start = new Date(now);
    start.setDate(start.getDate() - 29);
    return {
      from: `${toLocalDateInput(start)}T00:00:00`,
      to: end,
      label: `${toLocalDateInput(start)}_to_${toLocalDateInput(now)}`
    };
  }
  if (preset === "custom") {
    return {
      from: customFrom ? `${customFrom}T00:00:00` : undefined,
      to: customTo ? `${customTo}T23:59:59` : undefined,
      label: `${customFrom || "start"}_to_${customTo || "end"}`
    };
  }
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  return {
    from: `${toLocalDateInput(monthStart)}T00:00:00`,
    to: end,
    label: `${toLocalDateInput(monthStart)}_to_${toLocalDateInput(now)}`
  };
}

function escapeCsvCell(value) {
  const text = String(value ?? "");
  if (/[",\n\r]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

function downloadCsv(filename, headers, rows) {
  const csvLines = [
    headers.map(escapeCsvCell).join(","),
    ...rows.map((row) => row.map(escapeCsvCell).join(","))
  ];
  const blob = new Blob(["\uFEFF" + csvLines.join("\r\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function ReportsPage() {
  const { user } = useAuth();
  const { settings } = useStoreSettings();
  const toast = useToast();
  const isAdmin = user?.role === "ADMIN";
  const currencyCode = settings?.currency || "USD";
  const exchangeRateKhr = settings?.exchangeRateKhr || 4100;

  const [preset, setPreset] = useState("today");
  const [customFrom, setCustomFrom] = useState(() => {
    const start = new Date();
    start.setDate(start.getDate() - 6);
    return toLocalDateInput(start);
  });
  const [customTo, setCustomTo] = useState(() => toLocalDateInput(new Date()));

  const [analytics, setAnalytics] = useState(null);
  const [sales, setSales] = useState([]);
  const [totalSalesCount, setTotalSalesCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    if (preset !== "custom") {
      loadReport(preset, customFrom, customTo);
    }
  }, [preset]);

  const loadReport = async (activePreset = preset, fromVal = customFrom, toVal = customTo) => {
    setLoading(true);
    setErrorMessage("");
    try {
      const range = buildRangeParams(activePreset, fromVal, toVal);
      const [analyticsRes, salesRes] = await Promise.all([
        dashboardApi.getAnalytics({ from: range.from, to: range.to }),
        saleApi.getSales({ page: 0, size: 200, from: range.from, to: range.to })
      ]);
      setAnalytics(analyticsRes.data || {});
      const normalizedSales = normalizePageResponse(salesRes.data, 0, 200);
      setSales(normalizedSales.content || []);
      setTotalSalesCount(normalizedSales.totalElements || 0);
    } catch (error) {
      setErrorMessage(getErrorMessage(error, "Failed to load report data."));
    } finally {
      setLoading(false);
    }
  };

  const summaryStats = useMemo(() => {
    const nonVoided = sales.filter((s) => String(s.status || "").toUpperCase() !== "VOIDED");
    const ledgerGrossSales = nonVoided.reduce((sum, s) => sum + Number(s.total || 0), 0);
    const grossSales =
      analytics?.periodSalesTotal != null ? Number(analytics.periodSalesTotal) : ledgerGrossSales;
    const completedOrders =
      analytics?.periodOrdersCount != null ? Number(analytics.periodOrdersCount) : nonVoided.length;
    const totalTax = nonVoided.reduce((sum, s) => sum + Number(s.tax || 0), 0);
    const totalDiscount = nonVoided.reduce((sum, s) => sum + Number(s.discount || 0), 0);
    const totalRefunds = Number(analytics?.totalRefundAmount || 0);
    const netRevenue = Math.max(grossSales - totalRefunds, 0);
    const totalCogs = Number(analytics?.periodCogs || 0);
    const grossProfit =
      analytics?.periodGrossProfit != null
        ? Number(analytics.periodGrossProfit)
        : netRevenue - totalCogs;
    const profitMargin =
      analytics?.profitMarginPercent != null
        ? Number(analytics.profitMarginPercent)
        : netRevenue > 0
          ? Number(((grossProfit / netRevenue) * 100).toFixed(1))
          : 0;
    const voidedCount = sales.length - nonVoided.length;

    return {
      grossSales,
      totalTax,
      totalDiscount,
      totalRefunds,
      netRevenue,
      totalCogs,
      grossProfit,
      profitMargin,
      completedOrders,
      voidedCount
    };
  }, [sales, analytics]);

  const handleExportSalesCsv = () => {
    if (!sales.length) {
      toast.info("No sales records to export for this period.");
      return;
    }
    const range = buildRangeParams(preset, customFrom, customTo);
    const headers = [
      "Order Number",
      "Date",
      "Cashier",
      "Customer",
      "Status",
      "Payment Method",
      "Subtotal",
      "Tax",
      "Discount",
      "Total",
      "Refunded",
      ...(isAdmin ? ["COGS", "Gross Profit"] : []),
      "Currency"
    ];
    const rows = sales.map((s) => {
      const isVoided = String(s.status || "").toUpperCase() === "VOIDED";
      const saleCogs = isVoided
        ? 0
        : (s.items || []).reduce(
            (sum, item) =>
              sum +
              Math.max(Number(item.quantity || 0) - Number(item.refundedQuantity || 0), 0) *
                Number(item.costPrice || 0),
            0
          );
      const saleNet = isVoided ? 0 : Math.max(Number(s.total || 0) - Number(s.refundedTotal || 0), 0);
      const saleProfit = saleNet - saleCogs;

      return [
        s.orderNumber,
        formatDateTime(s.saleDate),
        s.cashierName || "",
        s.customerName || "Walk-in",
        s.status,
        s.paymentMethod,
        Number(s.subtotal || 0).toFixed(2),
        Number(s.tax || 0).toFixed(2),
        Number(s.discount || 0).toFixed(2),
        Number(s.total || 0).toFixed(2),
        Number(s.refundedTotal || 0).toFixed(2),
        ...(isAdmin ? [saleCogs.toFixed(2), saleProfit.toFixed(2)] : []),
        currencyCode
      ];
    });
    downloadCsv(`brownpos-sales-${range.label}.csv`, headers, rows);
    toast.success(`Exported ${sales.length} sales to CSV.`, "CSV Downloaded");
  };

  const handleExportProductsCsv = () => {
    const items = analytics?.bestSellingProducts || [];
    if (!items.length) {
      toast.info("No product sales data to export for this period.");
      return;
    }
    const range = buildRangeParams(preset, customFrom, customTo);
    const headers = ["Rank", "Product ID", "Product Name", "Quantity Sold", "Total Revenue", "Currency"];
    const rows = items.map((item, idx) => [
      idx + 1,
      item.productId,
      item.productName,
      item.quantitySold,
      Number(item.totalRevenue || 0).toFixed(2),
      currencyCode
    ]);
    downloadCsv(`brownpos-top-products-${range.label}.csv`, headers, rows);
    toast.success(`Exported ${items.length} products to CSV.`, "CSV Downloaded");
  };

  const salesColumns = [
    {
      key: "orderNumber",
      title: "Order #",
      render: (sale) => <span className="font-semibold text-slate-800">{sale.orderNumber}</span>
    },
    {
      key: "saleDate",
      title: "Date",
      render: (sale) => <span className="text-xs text-slate-600">{formatDateTime(sale.saleDate)}</span>
    },
    {
      key: "cashierName",
      title: "Cashier",
      render: (sale) => sale.cashierName || "-"
    },
    {
      key: "paymentMethod",
      title: "Payment",
      render: (sale) => formatPaymentMethod(sale.paymentMethod)
    },
    {
      key: "status",
      title: "Status",
      render: (sale) => <StatusBadge value={sale.status} label={formatSaleStatus(sale.status)} size="sm" />
    },
    {
      key: "total",
      title: "Total",
      className: "text-right",
      cellClassName: "text-right font-bold text-ink",
      render: (sale) => formatCurrency(sale.total, currencyCode)
    }
  ];

  const paymentBreakdown = analytics?.salesByPaymentMethod || [];
  const topProducts = analytics?.bestSellingProducts || [];

  return (
    <section className="space-y-5">
      <PageHeader
        title="Sales & Shift Reports"
        subtitle="Review Z-report totals, payment channel breakdowns, and export CSV reports."
        actions={
          <div className="flex flex-wrap gap-2 print:hidden">
            <Button variant="secondary" size="sm" onClick={() => window.print()}>
              <Printer className="mr-1.5 h-3.5 w-3.5" />
              Print Report
            </Button>
            <Button variant="secondary" size="sm" onClick={handleExportProductsCsv}>
              <FileSpreadsheet className="mr-1.5 h-3.5 w-3.5" />
              Export Top Items CSV
            </Button>
            <Button size="sm" onClick={handleExportSalesCsv}>
              <Download className="mr-1.5 h-3.5 w-3.5" />
              Export Sales CSV
            </Button>
          </div>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brownpos-200/80 bg-white px-4 py-3 print:hidden">
        <div className="flex flex-wrap items-center gap-1.5">
          <Calendar className="mr-1 h-4 w-4 text-brownpos-600" />
          {PRESET_RANGES.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setPreset(item.id)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                preset === item.id
                  ? "bg-brownpos-600 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-brownpos-50 hover:text-brownpos-700"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {preset === "custom" && (
            <>
              <input
                type="date"
                value={customFrom}
                onChange={(event) => setCustomFrom(event.target.value)}
                aria-label="From date"
                className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs focus:border-brownpos-500 focus:outline-none"
              />
              <span className="text-xs text-slate-400">to</span>
              <input
                type="date"
                value={customTo}
                onChange={(event) => setCustomTo(event.target.value)}
                aria-label="To date"
                className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs focus:border-brownpos-500 focus:outline-none"
              />
              <Button size="sm" onClick={() => loadReport("custom", customFrom, customTo)}>
                Apply
              </Button>
            </>
          )}
          <Button variant="secondary" size="sm" onClick={() => loadReport(preset, customFrom, customTo)}>
            <RefreshCw className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      <ErrorMessage message={errorMessage} />

      {loading ? (
        <LoadingState text="Generating report..." />
      ) : (
        <>
          <section className={`grid gap-4 sm:grid-cols-2 ${isAdmin ? "xl:grid-cols-5" : "xl:grid-cols-4"}`}>
            <StatCard
              title="Net Revenue"
              value={formatCurrency(summaryStats.netRevenue, currencyCode)}
              note={
                formatKhrEquivalent(summaryStats.netRevenue, exchangeRateKhr, currencyCode)
                  ? `≈ ${formatKhrEquivalent(summaryStats.netRevenue, exchangeRateKhr, currencyCode)}`
                  : "Gross minus refunds"
              }
              accent="emerald"
            />
            {isAdmin && (
              <StatCard
                title="Gross Profit"
                value={formatCurrency(summaryStats.grossProfit, currencyCode)}
                note={`${summaryStats.profitMargin.toFixed(1)}% margin · COGS ${formatCurrency(summaryStats.totalCogs, currencyCode)}`}
                accent={summaryStats.grossProfit >= 0 ? "emerald" : "red"}
              />
            )}
            <StatCard
              title="Gross Sales"
              value={formatCurrency(summaryStats.grossSales, currencyCode)}
              note={`${summaryStats.completedOrders} orders (${summaryStats.voidedCount} voided)`}
              accent="brown"
            />
            <StatCard
              title="Refunds"
              value={formatCurrency(summaryStats.totalRefunds, currencyCode)}
              note="Refunded in selected range"
              accent="red"
            />
            <StatCard
              title="Tax & Discounts"
              value={formatCurrency(summaryStats.totalTax, currencyCode)}
              note={`Discounts given: ${formatCurrency(summaryStats.totalDiscount, currencyCode)}`}
              accent="slate"
            />
          </section>

          <section className="grid gap-5 xl:grid-cols-2">
            <div className="rounded-2xl border border-brownpos-200/80 bg-white p-5">
              <h3 className="text-base font-bold text-ink">Payment Channel Summary</h3>
              <p className="text-xs text-slate-500">Reconcile Cash drawer vs. Card & ABA PayWay transfers</p>

              <div className="mt-4 divide-y divide-slate-100">
                {paymentBreakdown.map((row) => {
                  const khr = formatKhrEquivalent(row.totalAmount, exchangeRateKhr, currencyCode);
                  return (
                    <div key={row.paymentMethod} className="flex items-center justify-between py-2.5 text-sm">
                      <span className="font-semibold text-slate-700">{formatPaymentMethod(row.paymentMethod)}</span>
                      <div className="text-right">
                        <p className="font-bold text-ink">{formatCurrency(row.totalAmount, currencyCode)}</p>
                        {khr && <p className="text-[11px] text-slate-500">≈ {khr}</p>}
                      </div>
                    </div>
                  );
                })}
                {!paymentBreakdown.length && (
                  <p className="py-6 text-center text-sm text-slate-500">No payments recorded in this period.</p>
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-brownpos-200/80 bg-white p-5">
              <h3 className="text-base font-bold text-ink">Top Selling Items</h3>
              <p className="text-xs text-slate-500">Highest revenue items in selected range</p>

              <div className="mt-4 divide-y divide-slate-100">
                {topProducts.map((item, idx) => (
                  <div key={item.productId || item.productName} className="flex items-center justify-between py-2.5 text-sm">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-brownpos-50 text-xs font-bold text-brownpos-700">
                        {idx + 1}
                      </span>
                      <div>
                        <p className="font-semibold text-slate-800">{item.productName}</p>
                        <p className="text-xs text-slate-500">{item.quantitySold} units sold</p>
                      </div>
                    </div>
                    <span className="font-bold text-ink">{formatCurrency(item.totalRevenue, currencyCode)}</span>
                  </div>
                ))}
                {!topProducts.length && (
                  <p className="py-6 text-center text-sm text-slate-500">No product sales recorded in this period.</p>
                )}
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-brownpos-200/80 bg-white p-5">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-ink">Sales Ledger</h3>
                <p className="text-xs text-slate-500">
                  Showing {sales.length} of {totalSalesCount} transactions in selected period
                  {totalSalesCount > sales.length ? " (latest 200 displayed & exported)" : ""}
                </p>
              </div>
            </div>
            <Table
              columns={salesColumns}
              rows={sales}
              emptyTitle="No sales in selected period"
              emptyText="Choose another date range to inspect historical transactions."
            />
          </section>
        </>
      )}
    </section>
  );
}

export default ReportsPage;
