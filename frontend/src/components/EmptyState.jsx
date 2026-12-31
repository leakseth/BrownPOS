import { Inbox } from "lucide-react";

function EmptyState({ title = "No data found", description = "", icon = Inbox, action = null, className = "" }) {
  const Icon = icon;

  return (
    <div className={`rounded-2xl border border-dashed border-slate-300 bg-slate-50/50 p-6 text-center ${className}`}>
      <div className="mx-auto mb-2 inline-flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-400">
        <Icon className="h-5 w-5" />
      </div>
      <p className="text-sm font-semibold text-slate-700">{title}</p>
      {description && <p className="mt-1 text-xs text-slate-500">{description}</p>}
      {action && <div className="mt-3 flex justify-center">{action}</div>}
    </div>
  );
}

export default EmptyState;
