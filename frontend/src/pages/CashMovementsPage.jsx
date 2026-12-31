import { useEffect, useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { cashMovementApi } from "../api/cashMovementApi";
import { cashSessionApi } from "../api/cashSessionApi";
import { useStoreSettings } from "../context/StoreSettingsContext";
import CashMovementModal from "../components/CashMovementModal";
import Button from "../components/Button";
import ErrorMessage from "../components/ErrorMessage";
import FilterCard from "../components/FilterCard";
import Input from "../components/Input";
import PageHeader from "../components/PageHeader";
import Pagination from "../components/Pagination";
import Select from "../components/Select";
import StatusBadge from "../components/StatusBadge";
import Table from "../components/Table";
import { getErrorMessage } from "../utils/error";
import { formatCurrency, formatDateTime } from "../utils/format";
import { codeToLabel, formatCashMovementType } from "../utils/formatters";
import { normalizePageResponse } from "../utils/pageResponse";

const typeOptions = [
  { value: "CASH_IN", label: "Cash In" },
  { value: "CASH_OUT", label: "Cash Out" },
  { value: "REFUND", label: "Refund" },
  { value: "ADJUSTMENT", label: "Adjustment" }
];

const initialFilters = {
  type: "",
  cashSessionId: "",
  from: "",
  to: ""
};

function toIsoDateTime(localValue) {
  if (!localValue) {
    return undefined;
  }
  return localValue.length === 16 ? `${localValue}:00` : localValue;
}

function CashMovementsPage() {
  const { settings } = useStoreSettings();
  const currencyCode = settings?.currency || "USD";
  const [currentSession, setCurrentSession] = useState(null);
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

  const [allSessions, setAllSessions] = useState([]);
  const [openSessions, setOpenSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const [showMovementModal, setShowMovementModal] = useState(false);
  const [movementLoading, setMovementLoading] = useState(false);
  const [movementError, setMovementError] = useState("");

  useEffect(() => {
    initializePage();
  }, []);

  useEffect(() => {
    loadCashMovements();
  }, [page, size, appliedFilters]);

  const sessionFilterOptions = useMemo(
    () =>
      allSessions.map((session) => ({
        value: String(session.id),
        label: `${session.sessionNumber || `Session #${session.id}`} (${codeToLabel(session.status)})`
      })),
    [allSessions]
  );

  const modalSessionOptions = useMemo(
    () =>
      openSessions.map((session) => ({
        value: String(session.id),
        label: `${session.sessionNumber || `Session #${session.id}`} (${session.cashierName || "-"})`
      })),
    [openSessions]
  );

  const sessionMap = useMemo(() => {
    return new Map(allSessions.map((session) => [session.id, session]));
  }, [allSessions]);

  const initializePage = async () => {
    await Promise.all([loadCurrentSession(), loadSessionOptions()]);
  };

  const loadCurrentSession = async () => {
    try {
      const response = await cashSessionApi.getCurrentCashSession();
      setCurrentSession(response.data || null);
    } catch {
      setCurrentSession(null);
    }
  };

  const loadSessionOptions = async () => {
    try {
      const [allRes, openRes] = await Promise.all([
        cashSessionApi.getCashSessions({ page: 0, size: 100 }),
        cashSessionApi.getCashSessions({ page: 0, size: 100, status: "OPEN" })
      ]);
      setAllSessions(normalizePageResponse(allRes.data, 0, 100).content || []);
      setOpenSessions(normalizePageResponse(openRes.data, 0, 100).content || []);
    } catch (error) {
      setPageError(getErrorMessage(error, "Failed to load cash session options."));
    }
  };

  const loadCashMovements = async () => {
    setLoading(true);
    setPageError("");
    try {
      const response = await cashMovementApi.getCashMovements({
        page,
        size,
        cashSessionId: appliedFilters.cashSessionId ? Number(appliedFilters.cashSessionId) : undefined,
        type: appliedFilters.type || undefined,
        from: toIsoDateTime(appliedFilters.from),
        to: toIsoDateTime(appliedFilters.to)
      });
      setMovementsPage(normalizePageResponse(response.data, page, size));
    } catch (error) {
      setPageError(getErrorMessage(error, "Failed to load cash movements."));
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

  const openMovementModal = () => {
    setMovementError("");
    setSuccessMessage("");
    if (!currentSession && openSessions.length === 0) {
      setPageError("No open cash session available. Open a cash session before creating manual movements.");
      return;
    }
    setShowMovementModal(true);
  };

  const createMovement = async (payload) => {
    setMovementLoading(true);
    setMovementError("");
    setSuccessMessage("");
    try {
      await cashMovementApi.createCashMovement(payload);
      setShowMovementModal(false);
      setSuccessMessage("Cash movement created successfully.");
      await Promise.all([loadCashMovements(), loadCurrentSession(), loadSessionOptions()]);
    } catch (error) {
      setMovementError(getErrorMessage(error, "Failed to create cash movement."));
    } finally {
      setMovementLoading(false);
    }
  };

  const columns = [
    {
      key: "movementType",
      title: "Type",
      render: (movement) => (
        <StatusBadge value={movement.movementType} label={formatCashMovementType(movement.movementType)} />
      )
    },
    {
      key: "amount",
      title: "Amount",
      className: "text-right",
      cellClassName: "text-right font-semibold",
      render: (movement) => formatCurrency(movement.amount, currencyCode)
    },
    {
      key: "description",
      title: "Reason",
      render: (movement) => movement.description || "-"
    },
    {
      key: "session",
      title: "Session",
      render: (movement) => {
        const session = sessionMap.get(movement.cashSessionId);
        return (
          <div>
            <p className="font-medium text-slate-800">{session?.sessionNumber || `Session #${movement.cashSessionId}`}</p>
            <p className="text-xs text-slate-500">ID: {movement.cashSessionId}</p>
          </div>
        );
      }
    },
    {
      key: "createdByName",
      title: "Created By",
      render: (movement) => movement.createdByName || "-"
    },
    {
      key: "createdAt",
      title: "Created At",
      render: (movement) => <span className="text-xs text-slate-600">{formatDateTime(movement.createdAt)}</span>
    }
  ];

  return (
    <section className="space-y-5">
      <PageHeader
        title="Cash Movements"
        subtitle="Record manual cash in/out/refund adjustments and review movement logs."
        actions={
          <Button onClick={openMovementModal}>
            <Plus className="mr-1 h-4 w-4" />
            Add Cash Movement
          </Button>
        }
      />

      {successMessage && <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">{successMessage}</div>}
      <ErrorMessage message={pageError || movementError} />

      <FilterCard title="Movement Filters">
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-5">
          <Select
            label="Movement Type"
            value={filters.type}
            onChange={(event) => setFilters((prev) => ({ ...prev, type: event.target.value }))}
            options={typeOptions}
            placeholder="All types"
          />

          <Select
            label="Cash Session"
            value={filters.cashSessionId}
            onChange={(event) => setFilters((prev) => ({ ...prev, cashSessionId: event.target.value }))}
            options={sessionFilterOptions}
            placeholder="All sessions"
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
          <Button variant="secondary" onClick={loadCashMovements}>
            Refresh
          </Button>
        </div>
      </FilterCard>

      <Table
        columns={columns}
        rows={movementsPage.content}
        loading={loading}
        loadingText="Loading cash movements..."
        emptyTitle="No cash movements found"
        emptyText="Try adjusting filters or create a new cash movement."
      />

      <Pagination
        page={movementsPage.page}
        size={movementsPage.size}
        totalPages={movementsPage.totalPages}
        totalElements={movementsPage.totalElements}
        onPageChange={setPage}
      />

      <CashMovementModal
        isOpen={showMovementModal}
        onClose={() => {
          setMovementError("");
          setShowMovementModal(false);
        }}
        loading={movementLoading}
        errorMessage={movementError}
        currentSession={currentSession}
        sessionOptions={modalSessionOptions}
        onConfirm={createMovement}
      />
    </section>
  );
}

export default CashMovementsPage;
