import EmptyState from "./EmptyState";

function resolveCellClassName(cellClassName, row, rowIndex) {
  if (typeof cellClassName === "function") {
    return cellClassName(row, rowIndex) || "";
  }
  return cellClassName || "";
}

function Table({
  columns,
  rows = [],
  emptyText = "No data found.",
  loading = false,
  loadingText = "Loading...",
  emptyTitle = "No records yet",
  containerClassName = "",
  tableClassName = ""
}) {
  return (
    <div className={`overflow-x-auto rounded-xl border border-brownpos-100 bg-white shadow-soft ${containerClassName}`}>
      <table className={`w-full text-sm ${tableClassName}`}>
        <thead className="bg-[#f6f1ea] text-left text-xs uppercase tracking-wide text-slate-600">
          <tr>
            {columns.map((column) => (
              <th key={column.key} className={`px-4 py-3 font-semibold ${column.className || ""}`}>
                {column.title}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {loading && (
            <tr>
              <td className="px-4 py-6 text-center text-slate-500" colSpan={columns.length}>
                {loadingText}
              </td>
            </tr>
          )}

          {!loading &&
            rows.map((row, rowIndex) => (
              <tr
                key={row.id || row.key || rowIndex}
                className={`border-t border-slate-100 transition hover:bg-brownpos-50/40 ${
                  rowIndex % 2 === 1 ? "bg-slate-50/40" : ""
                }`}
              >
                {columns.map((column) => (
                  <td
                    key={`${column.key}-${row.id || rowIndex}`}
                    className={`px-4 py-3 align-top ${resolveCellClassName(column.cellClassName, row, rowIndex)}`}
                  >
                    {column.render ? column.render(row, rowIndex) : row[column.key]}
                  </td>
                ))}
              </tr>
            ))}

          {!loading && rows.length === 0 && (
            <tr>
              <td className="px-4 py-6" colSpan={columns.length}>
                <EmptyState title={emptyTitle} description={emptyText} className="border-0 bg-transparent p-0" />
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

export default Table;
