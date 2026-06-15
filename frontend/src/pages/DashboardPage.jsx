import { useEffect, useMemo, useState } from "react";
import { dashboardApi } from "../api/dashboardApi";
import ErrorMessage from "../components/ErrorMessage";
import LoadingState from "../components/LoadingState";
import PageHeader from "../components/PageHeader";
import StatCard from "../components/StatCard";
import Table from "../components/Table";
import { formatCurrency, formatDateTime } from "../utils/format";
import { formatPaymentMethod } from "../utils/formatters";

function DashboardPage() {
  const [summary, setSummary] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    loadDashboard();
  }, []);

  const loadDashboard = async () => {
    setLoading(true);
    setError("");

    try {
      const [summaryRes, analyticsRes] = await Promise.all([
        dashboardApi.getSummary(),
        dashboardApi.getAnalytics()
      ]);
      setSummary(summaryRes.data || {});
      setAnalytics(analyticsRes.data || {});
    } catch (err) {
      if (!err?.response) {
        setError("Unable to connect to backend. Please run Spring Boot backend on localhost:8080.");
      } else {
        setError(err?.response?.data?.message || "Failed to load dashboard data.");
      }
    } finally {
      setLoading(false);
    }
  };

  const salesByPaymentMethod = analytics?.salesByPaymentMethod || [];
  const recentSales = analytics?.recentSales?.length ? analytics.recentSales : summary?.recentSales || [];
  const bestSellingProducts = analytics?.bestSellingProducts || [];

  const totalPaymentSales = useMemo(() => {
    return salesByPaymentMethod.reduce((sum, row) => sum + Number(row.totalAmount || 0), 0);
  }, [salesByPaymentMethod]);

  if (loading) {
    return <LoadingState text="Loading dashboard..." />;
  }

  const bestSellingColumns = [
    {
      key: "productName",
      title: "Product",
      render: (row) => <span className="font-medium text-slate-800">{row.productName}</span>
    },
    {
      key: "quantitySold",
      title: "Qty Sold"
    },
    {
      key: "totalRevenue",
      title: "Revenue",
      className: "text-right",
      cellClassName: "text-right font-semibold",
      render: (row) => formatCurrency(row.totalRevenue)
    }
  ];

  const recentSalesColumns = [
    {
      key: "orderNumber",
      title: "Order #",
      render: (sale) => <span className="font-medium text-slate-800">{sale.orderNumber}</span>
    },
    {
      key: "total",
      title: "Total",
      className: "text-right",
      cellClassName: "text-right font-semibold",
      render: (sale) => formatCurrency(sale.total)
    },
    {
      key: "paymentMethod",
      title: "Payment",
      render: (sale) => formatPaymentMethod(sale.paymentMethod)
    },
    {
      key: "saleDate",
      title: "Date",
      render: (sale) => <span className="text-xs text-slate-600">{formatDateTime(sale.saleDate)}</span>
    }
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        subtitle="Track today's performance, payment trends, and recent sale activity."
      />
      <ErrorMessage message={error} />

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Today Sales"
          value={formatCurrency(analytics?.todaySalesTotal ?? summary?.totalSalesToday)}
          note="Completed, non-voided sales"
        />
        <StatCard title="Today Orders" value={analytics?.todayOrdersCount ?? summary?.totalOrdersToday ?? 0} />
        <StatCard title="Monthly Sales" value={formatCurrency(analytics?.monthlySalesTotal)} />
        <StatCard title="Total Refunds" value={formatCurrency(analytics?.totalRefundAmount)} />
      </section>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title="Products" value={analytics?.totalProducts ?? summary?.totalProducts ?? 0} />
        <StatCard
          title="Low Stock"
          value={analytics?.lowStockProductsCount ?? summary?.lowStockProducts ?? 0}
          note="Threshold <= 5"
        />
        <StatCard title="Customers" value={analytics?.totalCustomers ?? 0} />
        <StatCard title="Payment Channels" value={salesByPaymentMethod.length} note="Methods used in period" />
      </section>

      <section className="grid gap-6 xl:grid-cols-2">
        <div className="rounded-xl border border-brownpos-100 bg-white p-4 shadow-soft">
          <h3 className="text-base font-semibold text-ink">Best-Selling Products</h3>
          <div className="mt-4">
            <Table
              columns={bestSellingColumns}
              rows={bestSellingProducts}
              emptyTitle="No best-seller data yet"
              emptyText="Sales data will appear here after completed checkouts."
            />
          </div>
        </div>

        <div className="rounded-xl border border-brownpos-100 bg-white p-4 shadow-soft">
          <h3 className="text-base font-semibold text-ink">Sales by Payment Method</h3>
          <div className="mt-4 space-y-3">
            {salesByPaymentMethod.map((row) => {
              const value = Number(row.totalAmount || 0);
              const width = totalPaymentSales > 0 ? Math.max((value / totalPaymentSales) * 100, 5) : 0;

              return (
                <div key={row.paymentMethod}>
                  <div className="mb-1 flex items-center justify-between text-sm">
                    <span className="font-medium text-slate-700">{formatPaymentMethod(row.paymentMethod)}</span>
                    <span className="text-slate-500">{formatCurrency(value)}</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100">
                    <div className="h-2 rounded-full bg-brownpos-500 transition-all" style={{ width: `${width}%` }} />
                  </div>
                </div>
              );
            })}

            {!salesByPaymentMethod.length && <p className="text-sm text-slate-500">No payment method data yet.</p>}
          </div>
        </div>
      </section>

      <section className="rounded-xl border border-brownpos-100 bg-white p-4 shadow-soft">
        <h3 className="text-base font-semibold text-ink">Recent Sales</h3>
        <div className="mt-4">
          <Table
            columns={recentSalesColumns}
            rows={recentSales}
            emptyTitle="No sales yet"
            emptyText="Recent completed sales will show here."
          />
        </div>
      </section>
    </div>
  );
}

export default DashboardPage;


