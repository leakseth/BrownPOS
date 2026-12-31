import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { saleApi } from "../api/saleApi";
import { useAuth } from "../context/AuthContext";
import { useStoreSettings } from "../context/StoreSettingsContext";
import Button from "../components/Button";
import ErrorMessage from "../components/ErrorMessage";
import FilterCard from "../components/FilterCard";
import Input from "../components/Input";
import PageHeader from "../components/PageHeader";
import Pagination from "../components/Pagination";
import Select from "../components/Select";
import StatusBadge from "../components/StatusBadge";
import Table from "../components/Table";
import { formatCurrency, formatDateTime } from "../utils/format";
import { formatOrderType, formatPaymentMethod, formatQueueNumber, formatSaleStatus } from "../utils/formatters";
import { normalizePageResponse } from "../utils/pageResponse";

const initialFilters = {
  keyword: "",
  from: "",
  to: "",
  paymentMethod: "",
  status: "",
  cashierId: ""
};

const paymentMethodOptions = [
  { value: "CASH", label: "Cash" },
  { value: "CARD", label: "Card" },
  { value: "QR", label: "QR" },
  { value: "ABA_QR", label: "ABA QR" },
  { value: "E_WALLET", label: "E-Wallet" },
  { value: "BANK_TRANSFER", label: "Bank Transfer" },
  { value: "OTHER", label: "Other" }
];

const statusOptions = [
  { value: "COMPLETED", label: "Completed" },
  { value: "VOIDED", label: "Voided" },
  { value: "PARTIALLY_REFUNDED", label: "Partially Refunded" },
  { value: "REFUNDED", label: "Refunded" }
];

function toIsoDateTime(localValue) {
  if (!localValue) {
    return undefined;
  }
  return localValue.length === 16 ? `${localValue}:00` : localValue;
}

function SalesHistoryPage() {
  const { user } = useAuth();
  const { settings } = useStoreSettings();
  const isAdmin = user?.role === "ADMIN";
  const currencyCode = settings?.currency || "USD";
  const [filters, setFilters] = useState({ ...initialFilters });
  const [appliedFilters, setAppliedFilters] = useState({ ...initialFilters });
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(20);
  const [salesPage, setSalesPage] = useState({
    content: [],
    page: 0,
    size: 20,
    totalElements: 0,
    totalPages: 0,
    last: true
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    loadSales();
  }, [page, size, appliedFilters]);

  const loadSales = async () => {
    setLoading(true);
    setError("");

    try {
      const params = {
        page,
        size,
        from: toIsoDateTime(appliedFilters.from),
        to: toIsoDateTime(appliedFilters.to),
        paymentMethod: appliedFilters.paymentMethod || undefined,
        status: appliedFilters.status || undefined,
        cashierId: isAdmin && appliedFilters.cashierId ? Number(appliedFilters.cashierId) : undefined
      };

      const response = await saleApi.getSales(params);
      const normalized = normalizePageResponse(response.data, page, size);
      setSalesPage(normalized);
    } catch (err) {
      setError(err?.response?.data?.message || "Failed to load sales history.");
      setSalesPage({
        content: [],
        page,
        size,
        totalElements: 0,
        totalPages: 0,
        last: true
      });
    } finally {
      setLoading(false);
    }
  };

  const visibleRows = useMemo(() => {
    const keyword = appliedFilters.keyword.trim().toLowerCase();
    if (!keyword) {
      return salesPage.content;
    }
    return salesPage.content.filter((sale) =>
      String(sale.orderNumber || "").toLowerCase().includes(keyword)
    );
  }, [salesPage.content, appliedFilters.keyword]);

  const applyFilters = () => {
    setPage(0);
    setAppliedFilters({ ...filters });
  };

  const resetFilters = () => {
    setPage(0);
    setFilters({ ...initialFilters });
    setAppliedFilters({ ...initialFilters });
  };

  const columns = [
    {
      key: "orderNumber",
      title: "Order #",
      render: (sale) => (
        <div>
          <p className="font-medium text-slate-800">
            {sale.orderNumber}
            {sale.queueNumber ? (
              <span className="ml-1.5 rounded-full bg-brownpos-50 px-1.5 py-0.5 text-[10px] font-bold text-brownpos-700">
                {formatQueueNumber(sale.queueNumber)}
              </span>
            ) : null}
          </p>
          <p className="text-[11px] text-slate-500">
            {formatOrderType(sale.orderType)}
            {sale.tableNumber ? ` · Table ${sale.tableNumber}` : ""}
          </p>
        </div>
      )
    },
    {
      key: "customerName",
      title: "Customer",
      render: (sale) => sale.customerName || "Walk-in Customer"
    },
    {
      key: "cashierName",
      title: "Cashier",
      render: (sale) => sale.cashierName || "-"
    },
    {
      key: "total",
      title: "Total",
      className: "text-right",
      cellClassName: "text-right font-semibold",
      render: (sale) => formatCurrency(sale.total, currencyCode)
    },
    {
      key: "status",
      title: "Status",
      render: (sale) => <StatusBadge value={sale.status} label={formatSaleStatus(sale.status)} />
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
    },
    {
      key: "action",
      title: "Action",
      cellClassName: "whitespace-nowrap",
      render: (sale) => (
        <Link to={`/sales/${sale.id}`} className="text-brownpos-700 hover:underline">
          View Details
        </Link>
      )
    }
  ];

  return (
    <section className="space-y-5">
      <PageHeader
        title="Sales History"
        subtitle="Review completed and refunded sales with server-side filters and pagination."
      />

      <FilterCard title="Sales Filters">
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
          <Input
            label="Order Number"
            value={filters.keyword}
            onChange={(event) => setFilters((prev) => ({ ...prev, keyword: event.target.value }))}
            placeholder="Search order #"
          />
          <Input
            label="From"
            type="datetime-local"
            value={filters.from}
            onChange={(event) => setFilters((prev) => ({ ...prev, from: event.target.value }))}
          />
          <Input
            label="To"
            type="datetime-local"
            value={filters.to}
            onChange={(event) => setFilters((prev) => ({ ...prev, to: event.target.value }))}
          />
          {isAdmin && (
            <Input
              label="Cashier ID"
              type="number"
              min={1}
              value={filters.cashierId}
              onChange={(event) => setFilters((prev) => ({ ...prev, cashierId: event.target.value }))}
              placeholder="Optional"
            />
          )}
          <Select
            label="Payment Method"
            value={filters.paymentMethod}
            onChange={(event) => setFilters((prev) => ({ ...prev, paymentMethod: event.target.value }))}
            options={paymentMethodOptions}
            placeholder="All payment methods"
          />
          <Select
            label="Status"
            value={filters.status}
            onChange={(event) => setFilters((prev) => ({ ...prev, status: event.target.value }))}
            options={statusOptions}
            placeholder="All statuses"
          />
          <label className="block text-sm">
            <span className="mb-1.5 block text-xs font-semibold text-slate-700">Page Size</span>
            <select
              value={size}
              onChange={(event) => {
                setPage(0);
                setSize(Number(event.target.value));
              }}
              className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 transition focus:border-brownpos-500 focus:outline-none focus:ring-2 focus:ring-brownpos-200/70"
            >
              <option value={10}>10</option>
              <option value={20}>20</option>
              <option value={50}>50</option>
            </select>
          </label>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button onClick={applyFilters}>Apply Filters</Button>
          <Button variant="secondary" onClick={resetFilters}>
            Reset
          </Button>
          <Button variant="secondary" onClick={loadSales}>
            Refresh
          </Button>
        </div>
      </FilterCard>

      <ErrorMessage message={error} />

      <Table
        columns={columns}
        rows={visibleRows}
        loading={loading}
        loadingText="Loading sales history..."
        emptyTitle="No sales found"
        emptyText="Try adjusting filters or date range."
      />

      <Pagination
        page={salesPage.page}
        size={salesPage.size}
        totalPages={salesPage.totalPages}
        totalElements={salesPage.totalElements}
        onPageChange={setPage}
      />
    </section>
  );
}

export default SalesHistoryPage;
