function StatCard({ title, value, note }) {
  return (
    <div className="rounded-xl border border-brownpos-100 bg-white p-4 shadow-soft">
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-brownpos-700">{title}</p>
      <p className="mt-2 text-2xl font-bold leading-tight text-ink">{value}</p>
      {note && <p className="mt-1 text-xs text-slate-500">{note}</p>}
    </div>
  );
}

export default StatCard;
