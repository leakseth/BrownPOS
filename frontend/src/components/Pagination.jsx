import Button from "./Button";

function Pagination({ page, size = 20, totalPages, totalElements, onPageChange }) {
  const pageSize = Number(size) > 0 ? Number(size) : 20;
  const start = totalElements === 0 ? 0 : page * pageSize + 1;
  const end = totalElements === 0 ? 0 : Math.min(totalElements, (page + 1) * pageSize);

  if (totalPages <= 1) {
    return (
      <div className="mt-4 flex items-center justify-between rounded-2xl border border-brownpos-200/80 bg-white px-4 py-3 text-xs text-slate-500">
        <p>
          Total records: <span className="font-semibold text-slate-800">{totalElements}</span>
        </p>
        {totalElements > 0 && (
          <p>
            Showing <span className="font-semibold text-slate-800">{start}</span>–
            <span className="font-semibold text-slate-800">{end}</span>
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-brownpos-200/80 bg-white px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-xs text-slate-500">
        Total records: <span className="font-semibold text-slate-800">{totalElements}</span>
        <span className="ml-2">
          Showing <span className="font-semibold text-slate-800">{start}</span>–
          <span className="font-semibold text-slate-800">{end}</span>
        </span>
      </p>

      <div className="flex items-center gap-2">
        <Button variant="secondary" size="sm" disabled={page <= 0} onClick={() => onPageChange(page - 1)}>
          Previous
        </Button>
        <span className="px-1 text-xs text-slate-600">
          Page <span className="font-semibold text-slate-800">{page + 1}</span> of{" "}
          <span className="font-semibold text-slate-800">{totalPages}</span>
        </span>
        <Button
          variant="secondary"
          size="sm"
          disabled={page >= totalPages - 1}
          onClick={() => onPageChange(page + 1)}
        >
          Next
        </Button>
      </div>
    </div>
  );
}

export default Pagination;
