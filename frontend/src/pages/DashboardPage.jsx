import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  Box,
  Calendar,
  DollarSign,
  FileBarChart2,
  RefreshCw,
  ShoppingBag,
  ShoppingCart,
  TrendingUp,
  Users,
  Wallet
} from "lucide-react";
import { API_BASE_URL } from "../api/axios";
import { cashSessionApi } from "../api/cashSessionApi";
import { dashboardApi } from "../api/dashboardApi";
import { useAuth } from "../context/AuthContext";
import { useStoreSettings } from "../context/StoreSettingsContext";
import Button from "../components/Button";
import EmptyState from "../components/EmptyState";
import ErrorMessage from "../components/ErrorMessage";
import LoadingState from "../components/LoadingState";
import PageHeader from "../components/PageHeader";
import StatCard from "../components/StatCard";
import StatusBadge from "../components/StatusBadge";
import Table from "../components/Table";
import { formatCurrency, formatDateTime, formatKhrEquivalent } from "../utils/format";
import { formatPaymentMethod, formatSaleStatus } from "../utils/formatters";

const PRESET_RANGES = [
  { id: "today", label: "Today" },
  { id: "7d", label: "Last 7 Days" },
  { id: "30d", label: "Last 30 Days" },
  { id: "month", label: "This Month" },
  { id: "custom", label: "Custom" }
];

const PAYMENT_COLORS = ["#9b522a", "#005A8D", "#0f766e", "#d97706", "#6366f1", "#64748b"];

function toLocalDateInput(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function buildRangeParams(preset, customFrom, customTo) {
  const now = new Date();
  const endOfToday = `${toLocalDateInput(now)}T23:59:59`;

  if (preset === "today") {
    return { from: `${toLocalDateInput(now)}T00:00:00`, to: endOfToday };
  }
  if (preset === "7d") {
    const start = new Date(now);
    start.setDate(start.getDate() - 6);
    return { from: `${toLocalDateInput(start)}T00:00:00`, to: endOfToday };
  }
  if (preset === "30d") {
    const start = new Date(now);
    start.setDate(start.getDate() - 29);
    return { from: `${toLocalDateInput(start)}T00:00:00`, to: endOfToday };
  }
  if (preset === "custom") {
    return {
      from: customFrom ? `${customFrom}T00:00:00` : undefined,
      to: customTo ? `${customTo}T23:59:59` : undefined
    };
  }
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  return { from: `${toLocalDateInput(monthStart)}T00:00:00`, to: endOfToday };
}

function formatShortDayLabel(isoDate, totalDays) {
  if (!isoDate) {
    return "";
  }
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) {
    return isoDate;
  }
  if (totalDays <= 7) {
    return parsed.toLocaleDateString("en-US", { weekday: "short", day: "numeric" });
  }
  return parsed.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function DailySalesTrendChart({ points, currencyCode }) {
  const maxSales = useMemo(
    () => points.reduce((max, item) => Math.max(max, Number(item.totalSales || 0)), 0),
    [points]
  );

  if (!points.length) {
    return (
      <EmptyState
        title="No trend data yet"
        description="Complete sales in POS to see your daily revenue trend."
        action={
          <Link to="/pos">
            <Button size="sm">
              <ShoppingCart className="mr-1.5 h-3.5 w-3.5" />
              Start First Sale
            </Button>
          </Link>
        }
      />
    );
  }

  const showEveryN = points.length > 14 ? Math.ceil(points.length / 7) : 1;

  return (
    <div className="space-y-3">
      <div className="flex h-44 items-end gap-1.5 rounded-xl border border-slate-100 bg-[#faf7f3] px-3 pb-3 pt-6 sm:gap-2">
        {points.map((point, index) => {
          const amount = Number(point.totalSales || 0);
          const heightPct = maxSales > 0 && amount > 0 ? Math.max((amount / maxSales) * 100, 8) : 4;
          const isActive = amount > 0;
          const showLabel = index % showEveryN === 0 || index === points.length - 1;

          return (
            <div key={point.date} className="group relative flex h-full min-w-0 flex-1 flex-col items-center justify-end">
              <div className="pointer-events-none absolute -top-5 z-10 hidden whitespace-nowrap rounded-lg bg-ink px-2 py-1 text-[10px] font-semibold text-white group-hover:block">
                {point.date}: {formatCurrency(amount, currencyCode)} ({point.ordersCount} orders)
              </div>

              <div className="flex w-full flex-1 items-end justify-center">
                <div
                  title={`${point.date} — ${formatCurrency(amount, currencyCode)} (${point.ordersCount} orders)`}
                  className={`w-full max-w-[2.25rem] rounded-t-lg transition-all duration-200 ${
                    isActive
                      ? "bg-brownpos-600 group-hover:bg-brownpos-700"
                      : "bg-brownpos-200/50 group-hover:bg-brownpos-300/70"
                  }`}
                  style={{ height: `${heightPct}%` }}
                />
              </div>

              <span className="mt-2 h-4 truncate text-[10px] font-medium text-slate-500">
                {showLabel ? formatShortDayLabel(point.date, points.length) : ""}
              </span>
            </div>
          );
        })}
      </div>

      <div className="flex items-center justify-between text-xs text-slate-500">
        <span>Hover any bar for daily sales & order count</span>
        <span>
          Peak day: <strong className="text-ink">{formatCurrency(maxSales, currencyCode)}</strong>
        </span>
      </div>
    </div>
  );
}

function PaymentDonutChart({ data, total, currencyCode }) {
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row">
      <div className="relative flex h-40 w-40 shrink-0 items-center justify-center">
        <svg viewBox="0 0 150 150" className="h-full w-full -rotate-90" role="img" aria-label="Sales by payment method chart">
          <circle cx="75" cy="75" r={radius} fill="none" stroke="#f1ece6" strokeWidth="18" />
          {data.map((row, idx) => {
            const value = Number(row.totalAmount || 0);
            const fraction = total > 0 ? value / total : 0;
            const dash = fraction * circumference;
            const currentOffset = offset;
            offset += dash;
            return (
              <circle
                key={row.paymentMethod}
                cx="75"
                cy="75"
                r={radius}
                fill="none"
                stroke={PAYMENT_COLORS[idx % PAYMENT_COLORS.length]}
                strokeWidth="18"
                strokeDasharray={`${dash} ${circumference}`}
                strokeDashoffset={-currentOffset}
              />
            );
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Period Total</span>
          <span className="mt-0.5 text-sm font-extrabold text-ink">{formatCurrency(total, currencyCode)}</span>
        </div>
      </div>

      <div className="w-full flex-1 space-y-2.5">
        {data.map((row, idx) => {
          const value = Number(row.totalAmount || 0);
          const pct = total > 0 ? Math.round((value / total) * 100) : 0;
          const color = PAYMENT_COLORS[idx % PAYMENT_COLORS.length];

          return (
            <div key={row.paymentMethod} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-2 font-semibold text-slate-700">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: color }} />
                  {formatPaymentMethod(row.paymentMethod)}
                </span>
                <span className="font-semibold text-slate-900">
                  {formatCurrency(value, currencyCode)}{" "}
                  <span className="font-normal text-slate-400">({pct}%)</span>
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{ width: `${Math.max(pct, 3)}%`, backgroundColor: color }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function DashboardPage() {
  const { user } = useAuth();
  const { settings } = useStoreSettings();
  const isAdmin = user?.role === "ADMIN";
  const currencyCode = settings?.currency || "USD";
  const exchangeRateKhr = settings?.exchangeRateKhr || 4100;

  const [preset, setPreset] = useState("7d");
  const [customFrom, setCustomFrom] = useState(() => {
    const start = new Date();
    start.setDate(start.getDate() - 6);
    return toLocalDateInput(start);
  });
  const [customTo, setCustomTo] = useState(() => toLocalDateInput(new Date()));

  const [summary, setSummary] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [activeSession, setActiveSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    loadDashboard(preset, customFrom, customTo);
  }, []);

  useEffect(() => {
    if (!loading && preset !== "custom") {
      loadPeriodAnalytics(preset, customFrom, customTo);
    }
  }, [preset]);

  const loadPeriodAnalytics = async (activePreset = preset, fromVal = customFrom, toVal = customTo) => {
    setRefreshing(true);
    setError("");
    try {
      const rangeParams = buildRangeParams(activePreset, fromVal, toVal);
      const analyticsRes = await dashboardApi.getAnalytics(rangeParams);
      setAnalytics(analyticsRes.data || {});
    } catch (err) {
      if (!err?.response) {
        setError(`Unable to connect to backend (${API_BASE_URL}). Please make sure the Spring Boot backend is running.`);
      } else {
        setError(err?.response?.data?.message || "Failed to load period analytics.");
      }
    } finally {
      setRefreshing(false);
    }
  };

  const loadDashboard = async (activePreset = preset, fromVal = customFrom, toVal = customTo) => {
    const isInitial = !analytics;
    if (isInitial) {
      setLoading(true);
    } else {
      setRefreshing(true);
    }
    setError("");

    try {
      const rangeParams = buildRangeParams(activePreset, fromVal, toVal);
      const [summaryRes, analyticsRes, sessionRes] = await Promise.all([
        dashboardApi.getSummary(),
        dashboardApi.getAnalytics(rangeParams),
        cashSessionApi.getCurrentCashSession().catch(() => ({ data: null }))
      ]);
      setSummary(summaryRes.data || {});
      setAnalytics(analyticsRes.data || {});
      setActiveSession(sessionRes?.data || null);
    } catch (err) {
      if (!err?.response) {
        setError(`Unable to connect to backend (${API_BASE_URL}). Please make sure the Spring Boot backend is running.`);
      } else {
        setError(err?.response?.data?.message || "Failed to load dashboard data.");
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const todaySales = Number(analytics?.todaySalesTotal ?? summary?.totalSalesToday ?? 0);
  const todayOrders = Number(analytics?.todayOrdersCount ?? summary?.totalOrdersToday ?? 0);
  const monthlySales = Number(analytics?.monthlySalesTotal ?? 0);
  const lowStockCount = Number(analytics?.lowStockProductsCount ?? summary?.lowStockProducts ?? 0);
  const periodSales = Number(analytics?.periodSalesTotal ?? 0);
  const periodOrders = Number(analytics?.periodOrdersCount ?? 0);
  const periodRefunds = Number(analytics?.totalRefundAmount ?? 0);
  const periodCogs = Number(analytics?.periodCogs ?? 0);
  const periodGrossProfit = Number(analytics?.periodGrossProfit ?? 0);
  const profitMarginPercent = Number(analytics?.profitMarginPercent ?? 0);

  const salesByPaymentMethod = analytics?.salesByPaymentMethod || [];
  const recentSales = analytics?.recentSales?.length ? analytics.recentSales : summary?.recentSales || [];
  const bestSellingProducts = analytics?.bestSellingProducts || [];
  const dailySalesTrend = analytics?.dailySalesTrend || [];

  const totalPaymentSales = useMemo(
    () => salesByPaymentMethod.reduce((sum, row) => sum + Number(row.totalAmount || 0), 0),
    [salesByPaymentMethod]
  );

  const maxProductRevenue = useMemo(
    () => bestSellingProducts.reduce((max, row) => Math.max(max, Number(row.totalRevenue || 0)), 0),
    [bestSellingProducts]
  );

  if (loading) {
    return <LoadingState text="Loading dashboard..." />;
  }

  const recentSalesColumns = [
    {
      key: "orderNumber",
      title: "Order #",
      render: (sale) =>
        sale.id ? (
          <Link
            to={`/sales/${sale.id}`}
            className="font-semibold text-brownpos-700 hover:text-brownpos-900 hover:underline"
          >
            {sale.orderNumber}
          </Link>
        ) : (
          <span className="font-semibold text-slate-800">{sale.orderNumber}</span>
        )
    },
    {
      key: "status",
      title: "Status",
      render: (sale) => (
        <StatusBadge value={sale.status || "COMPLETED"} label={formatSaleStatus(sale.status || "COMPLETED")} size="sm" />
      )
    },
    {
      key: "paymentMethod",
      title: "Payment",
      render: (sale) => (
        <span className="rounded-full bg-brownpos-50 px-2.5 py-0.5 text-xs font-semibold text-brownpos-700">
          {formatPaymentMethod(sale.paymentMethod)}
        </span>
      )
    },
    {
      key: "saleDate",
      title: "Date",
      render: (sale) => <span className="text-xs text-slate-500">{formatDateTime(sale.saleDate)}</span>
    },
    {
      key: "total",
      title: "Total",
      className: "text-right",
      cellClassName: "text-right",
      render: (sale) => {
        const khr = formatKhrEquivalent(sale.total, exchangeRateKhr, currencyCode);
        return (
          <div>
            <p className="font-bold text-ink">{formatCurrency(sale.total, currencyCode)}</p>
            {khr && <p className="text-[11px] text-slate-400">≈ {khr}</p>}
          </div>
        );
      }
    },
    {
      key: "action",
      title: "",
      className: "text-right",
      cellClassName: "text-right whitespace-nowrap",
      render: (sale) =>
        sale.id ? (
          <Link
            to={`/sales/${sale.id}`}
            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-brownpos-700 transition hover:bg-brownpos-50"
          >
            Details
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        ) : null
    }
  ];

  const todayKhr = formatKhrEquivalent(todaySales, exchangeRateKhr, currencyCode);
  const monthlyKhr = formatKhrEquivalent(monthlySales, exchangeRateKhr, currencyCode);
  const drawerKhr = activeSession
    ? formatKhrEquivalent(activeSession.expectedAmount, exchangeRateKhr, currencyCode)
    : "";

  return (
    <div className="space-y-5">
      <PageHeader
        title="Dashboard"
        subtitle="Live shift status, today's performance, and period revenue analytics."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link to="/reports">
              <Button variant="secondary" size="sm">
                <FileBarChart2 className="mr-1.5 h-3.5 w-3.5" />
                Z-Report
              </Button>
            </Link>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => loadDashboard(preset, customFrom, customTo)}
              disabled={refreshing}
            >
              <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
              Refresh
            </Button>
            <Link to="/pos">
              <Button size="sm">
                <ShoppingCart className="mr-1.5 h-3.5 w-3.5" />
                New Sale
              </Button>
            </Link>
          </div>
        }
      />

      <ErrorMessage message={error} />

      {/* Active Shift & Quick Catalog Context */}
      <section
        className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 ${
          activeSession
            ? "border-emerald-200 bg-emerald-50/70"
            : "border-amber-200 bg-amber-50/70"
        }`}
      >
        <div className="flex flex-wrap items-center gap-3">
          <div
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
              activeSession ? "bg-emerald-600 text-white" : "bg-amber-500 text-white"
            }`}
          >
            <Wallet className="h-4 w-4" />
          </div>
          <div>
            {activeSession ? (
              <>
                <p className="text-sm font-bold text-emerald-950">
                  Shift Open · <span className="font-mono">{activeSession.sessionNumber}</span>
                </p>
                <p className="text-xs text-emerald-800">
                  Expected Cash Drawer:{" "}
                  <strong>{formatCurrency(activeSession.expectedAmount, currencyCode)}</strong>
                  {drawerKhr ? ` (≈ ${drawerKhr})` : ""} · Cashier: {activeSession.cashierName}
                </p>
              </>
            ) : (
              <>
                <p className="text-sm font-bold text-amber-950">No Open Cash Session</p>
                <p className="text-xs text-amber-800">
                  Open a shift to track cash drawer float, sales, and end-of-day variance.
                </p>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/products"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-brownpos-300 hover:text-brownpos-700"
          >
            <Box className="h-3.5 w-3.5 text-brownpos-600" />
            {analytics?.totalProducts ?? summary?.totalProducts ?? 0} Products
          </Link>
          <Link
            to="/customers"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-brownpos-300 hover:text-brownpos-700"
          >
            <Users className="h-3.5 w-3.5 text-brownpos-600" />
            {analytics?.totalCustomers ?? 0} Customers
          </Link>
          <Link to="/cash-sessions">
            <Button variant={activeSession ? "secondary" : "primary"} size="sm">
              {activeSession ? "Manage Shift" : "Open Shift"}
            </Button>
          </Link>
        </div>
      </section>

      {/* 4 Primary Hero KPIs (Live Today & Month) */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Today Sales"
          value={formatCurrency(todaySales, currencyCode)}
          subvalue={todayKhr ? `≈ ${todayKhr}` : ""}
          note="Live completed sales today"
          icon={DollarSign}
          accent="emerald"
          to="/sales"
        />
        <StatCard
          title="Today Orders"
          value={todayOrders}
          note={todayOrders > 0 ? `Avg ${formatCurrency(todaySales / todayOrders, currencyCode)} / order` : "No orders yet today"}
          icon={ShoppingBag}
          accent="brown"
          to="/sales"
        />
        <StatCard
          title="Monthly Sales"
          value={formatCurrency(monthlySales, currencyCode)}
          subvalue={monthlyKhr ? `≈ ${monthlyKhr}` : ""}
          note="Current month total"
          icon={TrendingUp}
          accent="brown"
          to="/reports"
        />
        <StatCard
          title="Low Stock Alerts"
          value={lowStockCount}
          note={lowStockCount > 0 ? "Review items below reorder level" : "All products well stocked"}
          icon={AlertTriangle}
          accent={lowStockCount > 0 ? "amber" : "emerald"}
          to="/products"
        />
      </section>

      {/* Period Analytics Section (Date Filter clearly scoped to everything below) */}
      <section className="space-y-4 rounded-2xl border border-brownpos-200/80 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-base font-bold text-ink">Period Analytics</h2>
            <p className="text-xs text-slate-500">
              Switch date range to update trend, payment mix, and top sellers below.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <Calendar className="mr-0.5 h-4 w-4 text-brownpos-600" />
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

            {preset === "custom" && (
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="date"
                  value={customFrom}
                  onChange={(event) => setCustomFrom(event.target.value)}
                  aria-label="From date"
                  className="h-9 rounded-xl border border-slate-300 px-2.5 text-xs focus:border-brownpos-500 focus:outline-none"
                />
                <span className="text-xs text-slate-400">to</span>
                <input
                  type="date"
                  value={customTo}
                  onChange={(event) => setCustomTo(event.target.value)}
                  aria-label="To date"
                  className="h-9 rounded-xl border border-slate-300 px-2.5 text-xs focus:border-brownpos-500 focus:outline-none"
                />
                <Button size="sm" onClick={() => loadPeriodAnalytics("custom", customFrom, customTo)} disabled={refreshing}>
                  Apply
                </Button>
              </div>
            )}
          </div>
        </div>

        {/* Dynamic Period Summary Strip */}
        <div className={`grid gap-3 sm:grid-cols-2 ${isAdmin ? "lg:grid-cols-4" : "lg:grid-cols-3"}`}>
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-4 py-3">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Period Sales</p>
            <p className="mt-1 text-xl font-extrabold text-ink">{formatCurrency(periodSales, currencyCode)}</p>
          </div>
          {isAdmin && (
            <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/60 px-4 py-3">
              <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                Gross Profit ({profitMarginPercent.toFixed(1)}%)
              </p>
              <p className="mt-1 text-xl font-extrabold text-emerald-800">
                {formatCurrency(periodGrossProfit, currencyCode)}
              </p>
              <p className="text-[11px] text-emerald-700/80">
                COGS: {formatCurrency(periodCogs, currencyCode)}
              </p>
            </div>
          )}
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-4 py-3">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Period Orders</p>
            <p className="mt-1 text-xl font-extrabold text-ink">{periodOrders}</p>
          </div>
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-4 py-3">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Period Refunds</p>
            <p className="mt-1 text-xl font-extrabold text-red-700">{formatCurrency(periodRefunds, currencyCode)}</p>
          </div>
        </div>

        {/* Daily Revenue Trend */}
        <div className="pt-1">
          <h3 className="mb-3 text-sm font-bold text-ink">Daily Sales Trend</h3>
          <DailySalesTrendChart points={dailySalesTrend} currencyCode={currencyCode} />
        </div>
      </section>

      {/* Payment Mix & Top Products */}
      <section className="grid gap-5 xl:grid-cols-2">
        <div className="rounded-2xl border border-brownpos-200/80 bg-white p-5">
          <div className="mb-4">
            <h3 className="text-base font-bold text-ink">Sales by Payment Method</h3>
            <p className="text-xs text-slate-500">Revenue share across Cash, Card, and ABA PayWay QR</p>
          </div>

          {salesByPaymentMethod.length > 0 ? (
            <PaymentDonutChart
              data={salesByPaymentMethod}
              total={totalPaymentSales}
              currencyCode={currencyCode}
            />
          ) : (
            <EmptyState
              title="No payments in selected period"
              description="Complete a sale in POS to see Cash vs. ABA QR revenue breakdown."
              action={
                <Link to="/pos">
                  <Button size="sm">
                    <ShoppingCart className="mr-1.5 h-3.5 w-3.5" />
                    Open POS Checkout
                  </Button>
                </Link>
              }
            />
          )}
        </div>

        <div className="rounded-2xl border border-brownpos-200/80 bg-white p-5">
          <div className="mb-4">
            <h3 className="text-base font-bold text-ink">Best-Selling Products</h3>
            <p className="text-xs text-slate-500">Top performers ranked by revenue in selected period</p>
          </div>

          {bestSellingProducts.length > 0 ? (
            <div className="space-y-3.5">
              {bestSellingProducts.map((row, idx) => {
                const revenue = Number(row.totalRevenue || 0);
                const widthPct = maxProductRevenue > 0 ? Math.max((revenue / maxProductRevenue) * 100, 6) : 0;

                return (
                  <div key={row.productId || row.productName} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-brownpos-50 text-xs font-bold text-brownpos-700">
                          {idx + 1}
                        </span>
                        <span className="truncate font-semibold text-slate-800">{row.productName}</span>
                        <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                          {row.quantitySold} sold
                        </span>
                      </div>
                      <span className="shrink-0 font-bold text-ink">
                        {formatCurrency(revenue, currencyCode)}
                      </span>
                    </div>
                    <div className="h-2.5 overflow-hidden rounded-full bg-brownpos-50">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-brownpos-500 to-brownpos-700 transition-all duration-300"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <EmptyState
              title="No best-seller data yet"
              description="Once orders are completed, your top drinks and bakery items appear here."
              action={
                <Link to="/pos">
                  <Button size="sm">
                    <ShoppingCart className="mr-1.5 h-3.5 w-3.5" />
                    Start Selling
                  </Button>
                </Link>
              }
            />
          )}
        </div>
      </section>

      {/* Clickable Recent Sales */}
      <section className="rounded-2xl border border-brownpos-200/80 bg-white p-5">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-ink">Recent Sales</h3>
            <p className="text-xs text-slate-500">Latest 10 transactions — click any order to view details or reprint receipt</p>
          </div>
          <Link to="/sales">
            <Button variant="secondary" size="sm">
              View All Sales
            </Button>
          </Link>
        </div>
        <Table
          columns={recentSalesColumns}
          rows={recentSales}
          emptyTitle="No sales yet"
          emptyText="Start your first checkout in POS and it will appear here immediately."
        />
      </section>
    </div>
  );
}

export default DashboardPage;
