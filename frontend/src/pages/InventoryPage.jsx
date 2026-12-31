import { useEffect, useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { inventoryApi } from "../api/inventoryApi";
import { productApi } from "../api/productApi";
import InventoryAdjustmentModal from "../components/InventoryAdjustmentModal";
import Button from "../components/Button";
import ErrorMessage from "../components/ErrorMessage";
import FilterCard from "../components/FilterCard";
import Input from "../components/Input";
import PageHeader from "../components/PageHeader";
import Pagination from "../components/Pagination";
import Select from "../components/Select";
import StatusBadge from "../components/StatusBadge";
import Table from "../components/Table";
import { useAuth } from "../context/AuthContext";
import { getErrorMessage } from "../utils/error";
import { formatDateTime } from "../utils/format";
import { formatInventoryMovementType } from "../utils/formatters";
import { normalizePageResponse } from "../utils/pageResponse";

const movementTypeOptions = [
  { value: "SALE", label: "Sale" },
  { value: "REFUND", label: "Refund" },
  { value: "VOID_RESTORE", label: "Void Restore" },
  { value: "ADJUSTMENT", label: "Adjustment" },
  { value: "PURCHASE", label: "Purchase" }
];

const initialFilters = {
  productId: "",
  type: "",
  from: "",
  to: ""
};

function toIsoDateTime(localValue) {
  if (!localValue) {
    return undefined;
  }
  return localValue.length === 16 ? `${localValue}:00` : localValue;
}

function formatSignedNumber(value) {
  const number = Number(value || 0);
  if (number > 0) return `+${number}`;
  return String(number);
}

function InventoryPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === "ADMIN";

  const [filters, setFilters] = useState({ ...initialFilters });
  const [appliedFilters, setAppliedFilters] = useState({ ...initialFilters });
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(20);
  const [movementsPage, setMovementsPage] = useState({
    content: [],
    page: 0,
    size: 20,
    totalElements: 0,
    totalPages: 0,
    last: true
  });

  const [products, setProducts] = useState([]);
  const [productKeyword, setProductKeyword] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [showAdjustmentModal, setShowAdjustmentModal] = useState(false);

  useEffect(() => {
    loadProducts("");
  }, []);

  useEffect(() => {
    loadMovements();
  }, [page, size, appliedFilters]);

  const productOptions = useMemo(
    () =>
      products.map((product) => ({
        value: String(product.id),
        label: `${product.name} (${product.sku})`
      })),
    [products]
  );

  const loadProducts = async (keyword) => {
    setLoadingProducts(true);
    try {
      const response = await productApi.getProducts({
        page: 0,
        size: 100,
        keyword: keyword?.trim() || undefined
      });
      const normalized = normalizePageResponse(response.data, 0, 100);
      setProducts(normalized.content || []);
    } catch (error) {
      setErrorMessage(getErrorMessage(error, "Failed to load products for filtering."));
    } finally {
      setLoadingProducts(false);
    }
  };

  const loadMovements = async () => {
    setLoading(true);
    setErrorMessage("");
    try {
      const response = await inventoryApi.getInventoryMovements({
        page,
        size,
        productId: appliedFilters.productId ? Number(appliedFilters.productId) : undefined,
        type: appliedFilters.type || undefined,
        from: toIsoDateTime(appliedFilters.from),
        to: toIsoDateTime(appliedFilters.to)
      });
      setMovementsPage(normalizePageResponse(response.data, page, size));
    } catch (error) {
      setErrorMessage(getErrorMessage(error, "Failed to load inventory movements."));
      setMovementsPage({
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
      key: "productName",
      title: "Product",
      render: (movement) => (
        <div>
          <p className="font-medium text-slate-800">{movement.productName || "-"}</p>
          <p className="text-xs text-slate-500">#{movement.productId}</p>
        </div>
      )
    },
    {
      key: "movementType",
      title: "Type",
      render: (movement) => (
        <StatusBadge value={movement.movementType} label={formatInventoryMovementType(movement.movementType)} />
      )
    },
    {
      key: "quantity",
      title: "Qty",
      className: "text-right",
      cellClassName: "text-right",
      render: (movement) => movement.quantity ?? "-"
    },
    {
      key: "stockBefore",
      title: "Stock Before",
      className: "text-right",
      cellClassName: "text-right",
      render: (movement) => movement.stockBefore ?? "-"
    },
    {
      key: "stockAfter",
      title: "Stock After",
      className: "text-right",
      cellClassName: "text-right",
      render: (movement) => movement.stockAfter ?? "-"
    },
    {
      key: "delta",
      title: "Change",
      className: "text-right",
      cellClassName: (movement) => {
        const delta = Number(movement.stockAfter || 0) - Number(movement.stockBefore || 0);
        return `text-right font-semibold ${delta >= 0 ? "text-emerald-700" : "text-red-700"}`;
      },
      render: (movement) => {
        const delta = Number(movement.stockAfter || 0) - Number(movement.stockBefore || 0);
        return formatSignedNumber(delta);
      }
    },
    {
      key: "reason",
      title: "Reason",
      render: (movement) => movement.reason || "-"
    },
    {
      key: "createdByName",
      title: "Actor",
      render: (movement) => movement.createdByName || "-"
    },
    {
      key: "createdAt",
      title: "Created",
      render: (movement) => <span className="text-xs text-slate-600">{formatDateTime(movement.createdAt)}</span>
    }
  ];

  return (
    <section className="space-y-5">
      <PageHeader
        title="Inventory Movements"
        subtitle="Track stock changes and create manual inventory adjustments."
        actions={
          isAdmin ? (
            <Button onClick={() => setShowAdjustmentModal(true)}>
              <Plus className="mr-1 h-4 w-4" />
              Add Inventory Adjustment
            </Button>
          ) : null
        }
      />

      {successMessage && <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">{successMessage}</div>}
      <ErrorMessage message={errorMessage} />

      <FilterCard title="Inventory Filters">
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-5">
          <div className="md:col-span-2 lg:col-span-2">
            <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
              <Input
                label="Search Product"
                value={productKeyword}
                onChange={(event) => setProductKeyword(event.target.value)}
                placeholder="Search product name or SKU"
              />
              <div className="flex items-end">
                <Button variant="secondary" onClick={() => loadProducts(productKeyword)} disabled={loadingProducts}>
                  {loadingProducts ? "Searching..." : "Search"}
                </Button>
              </div>
            </div>
          </div>

          <Select
            label="Product"
            value={filters.productId}
            onChange={(event) => setFilters((prev) => ({ ...prev, productId: event.target.value }))}
            options={productOptions}
            placeholder="All products"
          />

          <Select
            label="Movement Type"
            value={filters.type}
            onChange={(event) => setFilters((prev) => ({ ...prev, type: event.target.value }))}
            options={movementTypeOptions}
            placeholder="All types"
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

        <div className="grid gap-3 md:grid-cols-2">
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
        </div>

        <div className="flex flex-wrap gap-2">
          <Button onClick={applyFilters}>Apply Filters</Button>
          <Button variant="secondary" onClick={resetFilters}>
            Reset
          </Button>
          <Button variant="secondary" onClick={loadMovements}>
            Refresh
          </Button>
        </div>
      </FilterCard>

      <Table
        columns={columns}
        rows={movementsPage.content}
        loading={loading}
        loadingText="Loading inventory movements..."
        emptyTitle="No inventory movements found"
        emptyText="Try adjusting filters or date range."
      />

      <Pagination
        page={movementsPage.page}
        size={movementsPage.size}
        totalPages={movementsPage.totalPages}
        totalElements={movementsPage.totalElements}
        onPageChange={setPage}
      />

      <InventoryAdjustmentModal
        isOpen={showAdjustmentModal}
        onClose={() => setShowAdjustmentModal(false)}
        onSuccess={(message) => {
          setSuccessMessage(message);
          loadMovements();
        }}
      />
    </section>
  );
}

export default InventoryPage;
