function FilterCard({ title = "Filters", children, actions = null, className = "", contentClassName = "space-y-3" }) {
  return (
    <div className={`rounded-2xl border border-brownpos-200/80 bg-white p-5 ${className}`}>
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
        <h2 className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500">{title}</h2>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
      <div className={contentClassName}>{children}</div>
    </div>
  );
}

export default FilterCard;
