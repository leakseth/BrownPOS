import { Loader2 } from "lucide-react";

function LoadingState({ text = "Loading...", className = "", compact = false }) {
  return (
    <div
      className={`rounded-2xl border border-brownpos-200/80 bg-white ${
        compact ? "p-3" : "p-5"
      } ${className}`}
      role="status"
      aria-live="polite"
    >
      <div className="flex items-center gap-3">
        <Loader2 className="h-4 w-4 animate-spin text-brownpos-600" />
        <p className="text-sm font-medium text-slate-600">{text}</p>
      </div>
    </div>
  );
}

export default LoadingState;
