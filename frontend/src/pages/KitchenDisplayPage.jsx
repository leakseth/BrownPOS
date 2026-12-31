import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Bell,
  BellOff,
  CheckCircle2,
  ChefHat,
  Clock,
  Coffee,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  UtensilsCrossed
} from "lucide-react";
import { kitchenApi } from "../api/kitchenApi";
import { useToast } from "../context/ToastContext";
import Button from "../components/Button";
import EmptyState from "../components/EmptyState";
import ErrorMessage from "../components/ErrorMessage";
import Loading from "../components/Loading";
import PageHeader from "../components/PageHeader";
import { getErrorMessage } from "../utils/error";
import { formatOrderType, formatQueueNumber } from "../utils/formatters";

const POLL_INTERVAL_MS = 4000;

function playNewOrderChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) {
      return;
    }
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.setValueAtTime(1174.66, ctx.currentTime + 0.12);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.36);
  } catch {
    // Ignore autoplay restrictions before first user click.
  }
}

function formatElapsed(saleDate, nowMs) {
  if (!saleDate) {
    return { label: "00:00", minutes: 0 };
  }
  const startMs = new Date(saleDate).getTime();
  if (!Number.isFinite(startMs)) {
    return { label: "00:00", minutes: 0 };
  }
  const diffSec = Math.max(0, Math.floor((nowMs - startMs) / 1000));
  const mins = Math.floor(diffSec / 60);
  const secs = diffSec % 60;
  return {
    label: `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`,
    minutes: mins
  };
}

function KitchenTicketCard({ order, nowMs, busy, onAdvance, actionLabel, actionVariant = "primary", accentClass }) {
  const elapsed = formatElapsed(order.saleDate, nowMs);
  const timerTone =
    elapsed.minutes >= 10
      ? "bg-red-100 text-red-700"
      : elapsed.minutes >= 5
        ? "bg-amber-100 text-amber-800"
        : "bg-slate-100 text-slate-700";

  const queueLabel = formatQueueNumber(order.queueNumber) || order.orderNumber;

  return (
    <article className={`flex flex-col justify-between rounded-2xl border bg-white p-4 ${accentClass}`}>
      <div>
        <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xl font-black tracking-tight text-ink">{queueLabel}</span>
              <span className="rounded-full bg-brownpos-50 px-2.5 py-0.5 text-[11px] font-bold text-brownpos-800">
                {formatOrderType(order.orderType)}
                {order.tableNumber ? ` · T${order.tableNumber}` : ""}
              </span>
            </div>
            <p className="mt-0.5 text-[11px] text-slate-500">
              {order.orderNumber} · {order.customerName || "Walk-in"}
            </p>
          </div>

          <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-mono text-xs font-bold ${timerTone}`}>
            <Clock className="h-3.5 w-3.5" />
            {elapsed.label}
          </span>
        </div>

        <ul className="mt-3 space-y-2">
          {(order.items || []).map((item) => (
            <li
              key={item.id || `${item.productId}-${item.productName}`}
              className="rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2"
            >
              <div className="flex items-start gap-2">
                <span className="flex h-6 min-w-[1.5rem] items-center justify-center rounded-lg bg-ink px-1.5 text-xs font-extrabold text-white">
                  {item.quantity}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-slate-900">{item.productName}</p>
                  {item.modifiersSummary && (
                    <p className="mt-0.5 text-xs font-semibold text-brownpos-700">
                      {item.modifiersSummary}
                    </p>
                  )}
                  {item.itemNote && (
                    <p className="mt-0.5 rounded-md bg-amber-50 px-2 py-0.5 text-xs font-medium italic text-amber-800">
                      Note: {item.itemNote}
                    </p>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>

        {order.note && (
          <p className="mt-2.5 rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs font-medium text-amber-900">
            <span className="font-bold">Order Note:</span> {order.note}
          </p>
        )}
      </div>

      <div className="mt-4 pt-2">
        <Button
          size="md"
          variant={actionVariant}
          disabled={busy}
          onClick={onAdvance}
          className="w-full font-bold"
        >
          {busy ? "Updating..." : actionLabel}
        </Button>
      </div>
    </article>
  );
}

function KitchenDisplayPage() {
  const toast = useToast();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [showCompleted, setShowCompleted] = useState(false);
  const [mobileTab, setMobileTab] = useState("NEW");
  const [busyOrderId, setBusyOrderId] = useState(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const knownOrderIdsRef = useRef(null);

  const loadOrders = useCallback(
    async ({ silent = false } = {}) => {
      if (!silent) {
        setRefreshing(true);
      }
      try {
        const response = await kitchenApi.getOrders(showCompleted);
        const list = response.data || [];
        setOrders(list);
        setErrorMessage("");

        const incomingNewIds = list
          .filter((o) => String(o.fulfillmentStatus || "NEW").toUpperCase() === "NEW")
          .map((o) => o.id);

        if (knownOrderIdsRef.current !== null && soundEnabled) {
          const hasBrandNew = incomingNewIds.some((id) => !knownOrderIdsRef.current.has(id));
          if (hasBrandNew) {
            playNewOrderChime();
          }
        }
        knownOrderIdsRef.current = new Set(incomingNewIds);
      } catch (error) {
        if (!silent) {
          setErrorMessage(getErrorMessage(error, "Failed to load kitchen queue."));
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [showCompleted, soundEnabled]
  );

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  useEffect(() => {
    if (!autoRefresh) {
      return undefined;
    }
    const timer = window.setInterval(() => {
      loadOrders({ silent: true });
    }, POLL_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [autoRefresh, loadOrders]);

  useEffect(() => {
    const tick = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(tick);
  }, []);

  const updateOrderStatus = async (order, nextStatus, successLabel) => {
    setBusyOrderId(order.id);
    try {
      await kitchenApi.updateStatus(order.id, nextStatus);
      await loadOrders({ silent: true });
      const q = formatQueueNumber(order.queueNumber) || order.orderNumber;
      toast.success(`${q} → ${successLabel}`, "Kitchen Updated");
    } catch (error) {
      toast.error(getErrorMessage(error, "Failed to update order status."), "Update Failed");
    } finally {
      setBusyOrderId(null);
    }
  };

  const grouped = useMemo(() => {
    const buckets = { NEW: [], PREPARING: [], READY: [], COMPLETED: [] };
    for (const order of orders) {
      const status = String(order.fulfillmentStatus || "NEW").toUpperCase();
      if (buckets[status]) {
        buckets[status].push(order);
      }
    }
    return buckets;
  }, [orders]);

  const activeCount = grouped.NEW.length + grouped.PREPARING.length + grouped.READY.length;

  return (
    <section className="space-y-5">
      <PageHeader
        title="Kitchen & Barista Display"
        subtitle={`${activeCount} active ${activeCount === 1 ? "ticket" : "tickets"} in queue · Auto-updates every 4 seconds`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSoundEnabled((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                soundEnabled
                  ? "border-brownpos-200 bg-brownpos-50 text-brownpos-800"
                  : "border-slate-200 bg-white text-slate-500"
              }`}
            >
              {soundEnabled ? <Bell className="h-3.5 w-3.5" /> : <BellOff className="h-3.5 w-3.5" />}
              {soundEnabled ? "Chime On" : "Muted"}
            </button>

            <button
              type="button"
              onClick={() => setAutoRefresh((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                autoRefresh
                  ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                  : "border-slate-200 bg-white text-slate-600"
              }`}
            >
              {autoRefresh ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {autoRefresh ? "Live Sync" : "Paused"}
            </button>

            <button
              type="button"
              onClick={() => setShowCompleted((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                showCompleted
                  ? "border-slate-400 bg-slate-800 text-white"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {showCompleted ? "Hide Completed" : "Show Completed Today"}
            </button>

            <Button variant="secondary" size="sm" onClick={() => loadOrders()} disabled={refreshing}>
              <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
              Refresh
            </Button>
          </div>
        }
      />

      <ErrorMessage message={errorMessage} />

      {loading ? (
        <Loading text="Loading live kitchen queue..." />
      ) : (
        <>
          {/* Mobile / Tablet Status Tabs (< lg) */}
          <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-brownpos-200/80 bg-white p-1.5 lg:hidden">
            {[
              { id: "NEW", label: "New", count: grouped.NEW.length, activeCls: "bg-amber-600 text-white" },
              { id: "PREPARING", label: "Preparing", count: grouped.PREPARING.length, activeCls: "bg-sky-600 text-white" },
              { id: "READY", label: "Ready", count: grouped.READY.length, activeCls: "bg-emerald-600 text-white" }
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMobileTab(tab.id)}
                className={`flex items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-xs font-bold transition ${
                  mobileTab === tab.id
                    ? tab.activeCls
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold ${
                    mobileTab === tab.id ? "bg-white/25 text-white" : "bg-slate-200 text-slate-700"
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            ))}
          </div>

          <div className="grid gap-5 lg:grid-cols-3">
            {/* Column 1: NEW */}
            <div className={`space-y-3 rounded-2xl border border-amber-200/80 bg-amber-50/35 p-4 ${mobileTab === "NEW" ? "block" : "hidden lg:block"}`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
                    <Coffee className="h-4 w-4" />
                  </div>
                  <h2 className="text-sm font-extrabold uppercase tracking-wide text-amber-900">
                    New Orders
                  </h2>
                </div>
                <span className="rounded-full bg-amber-600 px-2.5 py-0.5 text-xs font-extrabold text-white">
                  {grouped.NEW.length}
                </span>
              </div>

              <div className="space-y-3">
                {grouped.NEW.map((order) => (
                  <KitchenTicketCard
                    key={order.id}
                    order={order}
                    nowMs={nowMs}
                    busy={busyOrderId === order.id}
                    accentClass="border-amber-200"
                    actionLabel="Start Preparing"
                    onAdvance={() => updateOrderStatus(order, "PREPARING", "Preparing")}
                  />
                ))}
                {grouped.NEW.length === 0 && (
                  <EmptyState
                    title="No new orders"
                    description="Incoming POS orders appear here immediately."
                  />
                )}
              </div>
            </div>

            {/* Column 2: PREPARING */}
            <div className={`space-y-3 rounded-2xl border border-sky-200/80 bg-sky-50/35 p-4 ${mobileTab === "PREPARING" ? "block" : "hidden lg:block"}`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-100 text-sky-800">
                    <ChefHat className="h-4 w-4" />
                  </div>
                  <h2 className="text-sm font-extrabold uppercase tracking-wide text-sky-900">
                    Preparing
                  </h2>
                </div>
                <span className="rounded-full bg-sky-600 px-2.5 py-0.5 text-xs font-extrabold text-white">
                  {grouped.PREPARING.length}
                </span>
              </div>

              <div className="space-y-3">
                {grouped.PREPARING.map((order) => (
                  <KitchenTicketCard
                    key={order.id}
                    order={order}
                    nowMs={nowMs}
                    busy={busyOrderId === order.id}
                    accentClass="border-sky-200"
                    actionLabel="Mark Ready for Pickup"
                    onAdvance={() => updateOrderStatus(order, "READY", "Ready")}
                  />
                ))}
                {grouped.PREPARING.length === 0 && (
                  <EmptyState
                    title="Nothing preparing"
                    description="Tap 'Start Preparing' on any new order to move it here."
                  />
                )}
              </div>
            </div>

            {/* Column 3: READY */}
            <div className={`space-y-3 rounded-2xl border border-emerald-200/80 bg-emerald-50/35 p-4 ${mobileTab === "READY" ? "block" : "hidden lg:block"}`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-100 text-emerald-800">
                    <UtensilsCrossed className="h-4 w-4" />
                  </div>
                  <h2 className="text-sm font-extrabold uppercase tracking-wide text-emerald-900">
                    Ready for Pickup
                  </h2>
                </div>
                <span className="rounded-full bg-emerald-600 px-2.5 py-0.5 text-xs font-extrabold text-white">
                  {grouped.READY.length}
                </span>
              </div>

              <div className="space-y-3">
                {grouped.READY.map((order) => (
                  <KitchenTicketCard
                    key={order.id}
                    order={order}
                    nowMs={nowMs}
                    busy={busyOrderId === order.id}
                    accentClass="border-emerald-200"
                    actionLabel="Complete & Hand Over"
                    actionVariant="secondary"
                    onAdvance={() => updateOrderStatus(order, "COMPLETED", "Completed")}
                  />
                ))}
                {grouped.READY.length === 0 && (
                  <EmptyState
                    title="No orders waiting"
                    description="Orders marked ready will appear here for pickup."
                  />
                )}
              </div>
            </div>
          </div>

          {showCompleted && (
            <section className="rounded-2xl border border-brownpos-200/80 bg-white p-5">
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-ink">Completed Today ({grouped.COMPLETED.length})</h3>
                  <p className="text-xs text-slate-500">Accidentally bumped an order? Recall it back to Ready.</p>
                </div>
              </div>

              {grouped.COMPLETED.length === 0 ? (
                <p className="py-4 text-center text-sm text-slate-500">No completed tickets today yet.</p>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {grouped.COMPLETED.slice()
                    .reverse()
                    .map((order) => (
                      <div
                        key={order.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-3"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-800">
                            {formatQueueNumber(order.queueNumber) || order.orderNumber}{" "}
                            <span className="font-normal text-slate-500">
                              · {formatOrderType(order.orderType)}
                              {order.tableNumber ? ` T${order.tableNumber}` : ""}
                            </span>
                          </p>
                          <p className="truncate text-xs text-slate-500">
                            {(order.items || []).map((i) => `${i.quantity}x ${i.productName}`).join(", ")}
                          </p>
                        </div>
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={busyOrderId === order.id}
                          onClick={() => updateOrderStatus(order, "READY", "Recalled to Ready")}
                        >
                          <RotateCcw className="mr-1 h-3.5 w-3.5" />
                          Recall
                        </Button>
                      </div>
                    ))}
                </div>
              )}
            </section>
          )}
        </>
      )}
    </section>
  );
}

export default KitchenDisplayPage;
