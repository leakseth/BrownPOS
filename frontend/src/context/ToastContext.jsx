import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";

const ToastContext = createContext(null);

const TOAST_STYLES = {
  success: {
    container: "border-emerald-300 bg-white text-slate-800",
    icon: CheckCircle2,
    iconColor: "text-emerald-600"
  },
  error: {
    container: "border-red-300 bg-white text-slate-800",
    icon: AlertCircle,
    iconColor: "text-red-600"
  },
  info: {
    container: "border-brownpos-300 bg-white text-slate-800",
    icon: Info,
    iconColor: "text-brownpos-600"
  }
};

function ToastItem({ toast, onDismiss }) {
  const pausedRef = useRef(false);
  const config = TOAST_STYLES[toast.variant] || TOAST_STYLES.info;
  const Icon = config.icon;

  useEffect(() => {
    if (!toast.duration || toast.duration <= 0) {
      return undefined;
    }

    let remaining = toast.duration;
    let startedAt = Date.now();
    let timerId = null;

    const schedule = () => {
      startedAt = Date.now();
      timerId = window.setTimeout(() => {
        if (!pausedRef.current) {
          onDismiss(toast.id);
        }
      }, remaining);
    };

    schedule();
    return () => {
      if (timerId) {
        window.clearTimeout(timerId);
      }
      remaining = Math.max(0, remaining - (Date.now() - startedAt));
    };
  }, [toast.id, toast.duration, onDismiss]);

  return (
    <div
      className={`brownpos-toast-card flex w-full items-start gap-3 rounded-xl border px-3.5 py-3 text-sm ${config.container}`}
      onMouseEnter={() => {
        pausedRef.current = true;
      }}
      onMouseLeave={() => {
        pausedRef.current = false;
      }}
      onFocus={() => {
        pausedRef.current = true;
      }}
      onBlur={() => {
        pausedRef.current = false;
      }}
    >
      <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${config.iconColor}`} aria-hidden="true" />
      <div className="min-w-0 flex-1">
        {toast.title && <p className="font-semibold text-slate-900">{toast.title}</p>}
        <p className="break-words text-xs leading-relaxed text-slate-600">{toast.message}</p>
      </div>
      <button
        type="button"
        onClick={() => onDismiss(toast.id)}
        aria-label="Close notification"
        className="rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 focus:outline-none focus:ring-2 focus:ring-brownpos-400"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const [liveAnnouncement, setLiveAnnouncement] = useState("");
  const regionRef = useRef(null);
  const supportsPopover =
    typeof window !== "undefined" && Object.hasOwn(HTMLElement.prototype, "popover");

  const dismiss = useCallback((id) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(({ title = "", message = "", variant = "info", duration = 4500 }) => {
    const cleanMessage = String(message || "").trim();
    if (!cleanMessage && !title) {
      return null;
    }
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    setToasts((prev) => [...prev.slice(-3), { id, title, message: cleanMessage, variant, duration }]);

    const announcement = title ? `${title}. ${cleanMessage}` : cleanMessage;
    if (typeof document !== "undefined" && typeof document.ariaNotify === "function") {
      document.ariaNotify(announcement, { priority: variant === "error" ? "high" : "normal" });
    } else {
      setLiveAnnouncement(announcement);
    }
    return id;
  }, []);

  useEffect(() => {
    const el = regionRef.current;
    if (!el || !supportsPopover) {
      return;
    }
    if (toasts.length > 0) {
      if (!el.matches(":popover-open")) {
        try {
          el.showPopover();
        } catch {
          // Ignore if already open or top-layer unavailable.
        }
      }
    } else if (el.matches(":popover-open")) {
      try {
        el.hidePopover();
      } catch {
        // Ignore if already hidden.
      }
    }
  }, [toasts.length, supportsPopover]);

  const value = useMemo(
    () => ({
      showToast,
      dismiss,
      success: (message, title = "Success") => showToast({ title, message, variant: "success" }),
      error: (message, title = "Error") => showToast({ title, message, variant: "error", duration: 6000 }),
      info: (message, title = "Notice") => showToast({ title, message, variant: "info" })
    }),
    [showToast, dismiss]
  );

  return (
    <ToastContext.Provider value={value}>
      {children}

      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {liveAnnouncement}
      </div>

      <div
        ref={regionRef}
        role="region"
        aria-label="Notifications"
        {...(supportsPopover ? { popover: "manual" } : {})}
        className={`brownpos-toast-region ${
          !supportsPopover ? (toasts.length > 0 ? "z-50 flex flex-col gap-2.5" : "hidden") : ""
        }`}
      >
        {toasts.map((toast) => (
          <ToastItem key={toast.id} toast={toast} onDismiss={dismiss} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast must be used inside ToastProvider.");
  }
  return ctx;
}
