function FilterCard({ title = "Filters", children, actions = null, className = "", contentClassName = "space-y-3" }) {
  return (
    <div className={`rounded-xl border border-brownpos-100 bg-white p-4 shadow-soft ${className}`}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
        <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">{title}</h2>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
      <div className={contentClassName}>{children}</div>
    </div>
  );
}

export default FilterCard;
