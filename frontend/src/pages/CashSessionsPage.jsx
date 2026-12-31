import { useEffect, useState } from "react";
import { cashSessionApi } from "../api/cashSessionApi";
import { useAuth } from "../context/AuthContext";
import { useStoreSettings } from "../context/StoreSettingsContext";
import CloseCashSessionModal from "../components/CloseCashSessionModal";
import OpenCashSessionModal from "../components/OpenCashSessionModal";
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
import { codeToLabel } from "../utils/formatters";
import { normalizePageResponse } from "../utils/pageResponse";

const statusOptions = [
  { value: "OPEN", label: "Open" },
  { value: "CLOSED", label: "Closed" }
];

const initialFilters = {
  status: "",
  cashierId: "",
  from: "",
  to: ""
};

function toIsoDateTime(localValue) {
  if (!localValue) {
    return undefined;
  }
  return localValue.length === 16 ? `${localValue}:00` : localValue;
}

function CashSessionsPage() {
  const { user } = useAuth();
  const { settings } = useStoreSettings();
  const isAdmin = user?.role === "ADMIN";
  const currencyCode = settings?.currency || "USD";
  const [currentSession, setCurrentSession] = useState(null);
  const [currentSessionNotice, setCurrentSessionNotice] = useState("");
  const [filters, setFilters] = useState({ ...initialFilters });
  const [appliedFilters, setAppliedFilters] = useState({ ...initialFilters });
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(20);
  const [sessionsPage, setSessionsPage] = useState({
    content: [],
    page: 0,
    size: 20,
    totalElements: 0,
    totalPages: 0,
    last: true
  });

  const [loadingCurrentSession, setLoadingCurrentSession] = useState(true);
  const [loadingSessions, setLoadingSessions] = useState(true);
  const [pageError, setPageError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const [showOpenModal, setShowOpenModal] = useState(false);
  const [showCloseModal, setShowCloseModal] = useState(false);
  const [openLoading, setOpenLoading] = useState(false);
  const [closeLoading, setCloseLoading] = useState(false);
  const [openError, setOpenError] = useState("");
  const [closeError, setCloseError] = useState("");

  useEffect(() => {
    loadCurrentSession();
  }, []);

  useEffect(() => {
    loadSessions();
  }, [page, size, appliedFilters]);

  const loadCurrentSession = async () => {
    setLoadingCurrentSession(true);
    try {
      const response = await cashSessionApi.getCurrentCashSession();
      setCurrentSession(response.data || null);
      setCurrentSessionNotice("");
    } catch (error) {
      setCurrentSession(null);
      if (error?.response?.status === 404 || error?.response?.status === 400) {
        setCurrentSessionNotice("No open cash session.");
      } else {
        setCurrentSessionNotice(getErrorMessage(error, "Failed to load current cash session."));
      }
    } finally {
      setLoadingCurrentSession(false);
    }
  };

  const loadSessions = async () => {
    setLoadingSessions(true);
    setPageError("");
    try {
      const response = await cashSessionApi.getCashSessions({
        page,
        size,
        status: appliedFilters.status || undefined,
        cashierId: isAdmin && appliedFilters.cashierId ? Number(appliedFilters.cashierId) : undefined,
        from: toIsoDateTime(appliedFilters.from),
        to: toIsoDateTime(appliedFilters.to)
      });
      setSessionsPage(normalizePageResponse(response.data, page, size));
    } catch (error) {
      setPageError(getErrorMessage(error, "Failed to load cash sessions."));
      setSessionsPage({
        content: [],
        page,
        size,
        totalElements: 0,
        totalPages: 0,
        last: true
      });
    } finally {
      setLoadingSessions(false);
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

  const openSession = async (payload) => {
    if (currentSession) {
      setOpenError("Cannot open another session while one is already open.");
      return;
    }
    setOpenLoading(true);
    setOpenError("");
    setSuccessMessage("");
    try {
      await cashSessionApi.openCashSession(payload);
      setShowOpenModal(false);
      setSuccessMessage("Cash session opened successfully.");
      await Promise.all([loadCurrentSession(), loadSessions()]);
    } catch (error) {
      setOpenError(getErrorMessage(error, "Failed to open cash session."));
    } finally {
      setOpenLoading(false);
    }
  };

  const closeSession = async (payload) => {
    if (!currentSession?.id) {
      setCloseError("No open cash session to close.");
      return;
    }
    setCloseLoading(true);
    setCloseError("");
    setSuccessMessage("");
    try {
      await cashSessionApi.closeCashSession(currentSession.id, payload);
      setShowCloseModal(false);
      setSuccessMessage("Cash session closed successfully.");
      await Promise.all([loadCurrentSession(), loadSessions()]);
    } catch (error) {
      setCloseError(getErrorMessage(error, "Failed to close cash session."));
    } finally {
      setCloseLoading(false);
    }
  };

  const columns = [
    {
      key: "sessionNumber",
      title: "Session",
      render: (session) => (
        <div>
          <p className="font-medium text-slate-800">{session.sessionNumber || `#${session.id}`}</p>
          <p className="text-xs text-slate-500">ID: {session.id}</p>
        </div>
      )
    },
    {
      key: "cashierName",
      title: "Cashier",
      render: (session) => session.cashierName || "-"
    },
    {
      key: "status",
      title: "Status",
      render: (session) => <StatusBadge value={session.status} label={codeToLabel(session.status)} />
    },
    {
      key: "openingAmount",
      title: "Opening",
      className: "text-right",
      cellClassName: "text-right",
      render: (session) => formatCurrency(session.openingAmount, currencyCode)
    },
    {
      key: "expectedAmount",
      title: "Expected",
      className: "text-right",
      cellClassName: "text-right",
      render: (session) =>
        session.expectedAmount == null && session.status === "OPEN" ? (
          <span className="text-xs italic text-amber-700">Hidden (Blind)</span>
        ) : (
          formatCurrency(session.expectedAmount, currencyCode)
        )
    },
    {
      key: "closingAmount",
      title: "Closing",
      className: "text-right",
      cellClassName: "text-right",
      render: (session) => formatCurrency(session.closingAmount, currencyCode)
    },
    {
      key: "differenceAmount",
      title: "Difference",
      className: "text-right",
      cellClassName: (session) =>
        `text-right font-semibold ${
          Number(session.differenceAmount || 0) === 0
            ? "text-slate-700"
            : Number(session.differenceAmount || 0) > 0
              ? "text-emerald-700"
              : "text-red-700"
        }`,
      render: (session) => formatCurrency(session.differenceAmount, currencyCode)
    },
    {
      key: "openedAt",
      title: "Opened At",
      render: (session) => <span className="text-xs text-slate-600">{formatDateTime(session.openedAt)}</span>
    },
    {
      key: "closedAt",
      title: "Closed At",
      render: (session) => <span className="text-xs text-slate-600">{formatDateTime(session.closedAt)}</span>
    }
  ];

  return (
    <section className="space-y-5">
      <PageHeader
        title="Cash Sessions"
        subtitle="Open and close cashier sessions, then review session history."
        actions={
          currentSession ? (
            <Button variant="danger" onClick={() => setShowCloseModal(true)}>
              Close Cash Session
            </Button>
          ) : (
            <Button onClick={() => setShowOpenModal(true)}>Open Cash Session</Button>
          )
        }
      />

      {successMessage && <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">{successMessage}</div>}
      <ErrorMessage message={pageError} />

      <div className="rounded-2xl border border-brownpos-200/80 bg-white p-5">
        <h2 className="text-base font-bold text-ink">Current Session</h2>

        {loadingCurrentSession && <p className="mt-3 text-sm text-slate-500">Loading current session...</p>}

        {!loadingCurrentSession && currentSession && (
          <div className="mt-3 grid gap-2 rounded-lg bg-slate-50 p-3 text-sm md:grid-cols-2 lg:grid-cols-3">
            <p>
              <span className="font-semibold">Session:</span> {currentSession.sessionNumber}
            </p>
            <p>
              <span className="font-semibold">Cashier:</span> {currentSession.cashierName || "-"}
            </p>
            <p>
              <span className="font-semibold">Status:</span>{" "}
              <StatusBadge value={currentSession.status} label={codeToLabel(currentSession.status)} size="sm" />
            </p>
            <p>
              <span className="font-semibold">Opening:</span> {formatCurrency(currentSession.openingAmount, currencyCode)}
            </p>
            <p>
              <span className="font-semibold">Expected:</span>{" "}
              {currentSession.expectedAmount == null ? (
                <span className="italic text-amber-700">Hidden until closed (Blind Mode)</span>
              ) : (
                formatCurrency(currentSession.expectedAmount, currencyCode)
              )}
            </p>
            <p>
              <span className="font-semibold">Opened:</span> {formatDateTime(currentSession.openedAt)}
            </p>
          </div>
        )}

        {!loadingCurrentSession && !currentSession && (
          <div className="mt-3 rounded-lg border border-dashed border-slate-300 p-3 text-sm text-slate-600">
            {currentSessionNotice || "No open cash session."}
          </div>
        )}
      </div>

      <FilterCard title="Session Filters">
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-5">
          <Select
            label="Status"
            value={filters.status}
            onChange={(event) => setFilters((prev) => ({ ...prev, status: event.target.value }))}
            options={statusOptions}
            placeholder="All statuses"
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
          <Button variant="secondary" onClick={loadSessions}>
            Refresh
          </Button>
        </div>
      </FilterCard>

      <Table
        columns={columns}
        rows={sessionsPage.content}
        loading={loadingSessions}
        loadingText="Loading cash sessions..."
        emptyTitle="No cash sessions found"
        emptyText="Try adjusting filters or open a new cash session."
      />

      <Pagination
        page={sessionsPage.page}
        size={sessionsPage.size}
        totalPages={sessionsPage.totalPages}
        totalElements={sessionsPage.totalElements}
        onPageChange={setPage}
      />

      <OpenCashSessionModal
        isOpen={showOpenModal}
        onClose={() => {
          setOpenError("");
          setShowOpenModal(false);
        }}
        loading={openLoading}
        errorMessage={openError}
        onConfirm={openSession}
      />

      <CloseCashSessionModal
        isOpen={showCloseModal}
        session={currentSession}
        onClose={() => {
          setCloseError("");
          setShowCloseModal(false);
        }}
        loading={closeLoading}
        errorMessage={closeError}
        onConfirm={closeSession}
      />
    </section>
  );
}

export default CashSessionsPage;
