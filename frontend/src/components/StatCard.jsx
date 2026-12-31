import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";

function StatCard({ title, value, subvalue = "", note = "", icon: Icon, accent = "brown", to = "" }) {
  const accentStyles = {
    brown: "bg-brownpos-50 text-brownpos-700 ring-brownpos-200/70",
    emerald: "bg-emerald-50 text-emerald-700 ring-emerald-200/70",
    amber: "bg-amber-50 text-amber-700 ring-amber-200/70",
    red: "bg-red-50 text-red-700 ring-red-200/70",
    slate: "bg-slate-100 text-slate-700 ring-slate-200/70"
  }[accent] || "bg-brownpos-50 text-brownpos-700 ring-brownpos-200/70";

  const content = (
    <>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-brownpos-700">
            {title}
          </p>
          <p className="mt-2 truncate text-2xl font-extrabold tracking-tight text-ink">{value}</p>
          {subvalue && <p className="mt-0.5 text-xs font-semibold text-brownpos-600">{subvalue}</p>}
        </div>
        {Icon && (
          <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1 ${accentStyles}`}>
            <Icon className="h-5 w-5" aria-hidden="true" />
          </div>
        )}
      </div>
      {note && (
        <div className="mt-2.5 flex items-center justify-between gap-2 text-xs text-slate-500">
          <span>{note}</span>
          {to && (
            <ArrowUpRight
              className="h-3.5 w-3.5 shrink-0 text-slate-400 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-brownpos-700"
              aria-hidden="true"
            />
          )}
        </div>
      )}
    </>
  );

  const cardClass =
    "group block rounded-2xl border border-brownpos-200/80 bg-white p-4 transition duration-150 hover:border-brownpos-400";

  if (to) {
    return (
      <Link to={to} className={`${cardClass} focus:outline-none focus:ring-2 focus:ring-brownpos-300`}>
        {content}
      </Link>
    );
  }

  return <div className={cardClass}>{content}</div>;
}

export default StatCard;
