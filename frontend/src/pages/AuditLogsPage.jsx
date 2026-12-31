import { useEffect, useState } from "react";
import { auditLogApi } from "../api/auditLogApi";
import Button from "../components/Button";
import ErrorMessage from "../components/ErrorMessage";
import FilterCard from "../components/FilterCard";
import Input from "../components/Input";
import PageHeader from "../components/PageHeader";
import Pagination from "../components/Pagination";
import Table from "../components/Table";
import { getErrorMessage } from "../utils/error";
import { formatDateTime } from "../utils/format";
import { codeToLabel } from "../utils/formatters";
import { normalizePageResponse } from "../utils/pageResponse";

const initialFilters = {
  action: "",
  entityType: "",
  userId: "",
  from: "",
  to: ""
};

function toIsoDateTime(localValue) {
  if (!localValue) {
    return undefined;
  }
  return localValue.length === 16 ? `${localValue}:00` : localValue;
}

function AuditLogsPage() {
  const [filters, setFilters] = useState({ ...initialFilters });
  const [appliedFilters, setAppliedFilters] = useState({ ...initialFilters });
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(20);
  const [logsPage, setLogsPage] = useState({
    content: [],
    page: 0,
    size: 20,
    totalElements: 0,
    totalPages: 0,
    last: true
  });
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [accessDenied, setAccessDenied] = useState(false);

  useEffect(() => {
    loadAuditLogs();
  }, [page, size, appliedFilters]);

  const loadAuditLogs = async () => {
    setLoading(true);
    setErrorMessage("");
    setAccessDenied(false);

    try {
      const response = await auditLogApi.getAuditLogs({
        page,
        size,
        action: appliedFilters.action.trim() || undefined,
        entityType: appliedFilters.entityType.trim() || undefined,
        userId: appliedFilters.userId ? Number(appliedFilters.userId) : undefined,
        from: toIsoDateTime(appliedFilters.from),
        to: toIsoDateTime(appliedFilters.to)
      });
      setLogsPage(normalizePageResponse(response.data, page, size));
    } catch (error) {
      if (error?.response?.status === 403) {
        setAccessDenied(true);
        setErrorMessage("Access denied. Only ADMIN can view audit logs.");
      } else {
        setErrorMessage(getErrorMessage(error, "Failed to load audit logs."));
      }
      setLogsPage({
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
      key: "createdAt",
      title: "Created",
      render: (log) => <span className="text-xs text-slate-600">{formatDateTime(log.createdAt)}</span>
    },
    {
      key: "user",
      title: "User",
      render: (log) => (
        <div>
          <p className="font-medium text-slate-800">{log.userName || "-"}</p>
          <p className="text-xs text-slate-500">ID: {log.userId || "-"}</p>
        </div>
      )
    },
    {
      key: "action",
      title: "Action",
      render: (log) => <span className="font-medium text-slate-700">{codeToLabel(log.action)}</span>
    },
    {
      key: "entityType",
      title: "Entity",
      render: (log) => codeToLabel(log.entityType)
    },
    {
      key: "entityId",
      title: "Entity ID",
      render: (log) => log.entityId || "-"
    },
    {
      key: "description",
      title: "Description",
      render: (log) => log.description || "-"
    }
  ];

  return (
    <section className="space-y-5">
      <PageHeader
        title="Audit Logs"
        subtitle="Review important system actions across modules and users."
      />

      <ErrorMessage message={errorMessage} />

      <FilterCard title="Audit Filters">
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-5">
          <Input
            label="Action"
            value={filters.action}
            onChange={(event) => setFilters((prev) => ({ ...prev, action: event.target.value }))}
            placeholder="e.g. SALE_CREATE"
          />
          <Input
            label="Entity Type"
            value={filters.entityType}
            onChange={(event) => setFilters((prev) => ({ ...prev, entityType: event.target.value }))}
            placeholder="e.g. SALE"
          />
          <Input
            label="User ID"
            type="number"
            min={1}
            value={filters.userId}
            onChange={(event) => setFilters((prev) => ({ ...prev, userId: event.target.value }))}
            placeholder="Optional"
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
        </div>

        <div className="grid gap-3 sm:grid-cols-[auto_auto_auto_180px]">
          <div className="flex flex-wrap gap-2">
            <Button onClick={applyFilters}>Apply Filters</Button>
            <Button variant="secondary" onClick={resetFilters}>
              Reset
            </Button>
            <Button variant="secondary" onClick={loadAuditLogs}>
              Refresh
            </Button>
          </div>

          <label className="sm:col-start-4 block text-sm">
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
      </FilterCard>

      <Table
        columns={columns}
        rows={accessDenied ? [] : logsPage.content}
        loading={loading}
        loadingText="Loading audit logs..."
        emptyTitle={accessDenied ? "Access denied" : "No audit logs found"}
        emptyText={
          accessDenied
            ? "Only ADMIN users can view audit logs."
            : "Try adjusting filters to find matching audit records."
        }
      />

      <Pagination
        page={logsPage.page}
        size={logsPage.size}
        totalPages={logsPage.totalPages}
        totalElements={logsPage.totalElements}
        onPageChange={setPage}
      />
    </section>
  );
}

export default AuditLogsPage;
