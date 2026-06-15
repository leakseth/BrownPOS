import { AlertTriangle } from "lucide-react";

function ErrorMessage({ message, title = "Something went wrong", className = "" }) {
  if (!message) {
    return null;
  }

  return (
    <div className={`rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 ${className}`} role="alert">
      <div className="flex items-start gap-2">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
        <div>
          <p className="font-semibold">{title}</p>
          <p>{message}</p>
        </div>
      </div>
    </div>
  );
}

export default ErrorMessage;
