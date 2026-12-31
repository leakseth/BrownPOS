import { AlertCircle, CloudUpload, Clock, RefreshCw, Trash2, WifiOff } from "lucide-react";
import Button from "../Button";
import EmptyState from "../EmptyState";
import Modal from "../Modal";
import { formatCurrency, formatDateTime } from "../../utils/format";
import { formatOrderType } from "../../utils/formatters";

function PendingOfflineOrdersModal({
  isOpen,
  pendingSales = [],
  syncing = false,
  isOffline = false,
  currencyCode = "USD",
  onClose,
  onSyncNow,
  onDiscard
}) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Offline Sync Queue"
      subtitle="Orders completed without internet are stored safely in this browser and auto-sync once back online."
      maxWidth="max-w-2xl"
    >
      <div className="space-y-4">
        {isOffline && (
          <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-semibold text-amber-800">
            <WifiOff className="h-4 w-4 shrink-0" />
            Currently offline. Orders will sync automatically as soon as your connection returns.
          </div>
        )}

        {pendingSales.length === 0 ? (
          <EmptyState
            title="All orders synced"
            description="There are no pending offline sales waiting to upload."
          />
        ) : (
          <div className="max-h-[55vh] space-y-2.5 overflow-y-auto pr-1">
            {pendingSales.map((entry) => {
              const sale = entry.receiptPreview || {};
              const failed = entry.status === "FAILED";
              return (
                <div
                  key={entry.localId}
                  className={`rounded-2xl border p-4 ${
                    failed ? "border-red-200 bg-red-50/40" : "border-slate-200 bg-slate-50/60"
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-sm font-bold text-ink">
                          {entry.localOrderNumber}
                        </span>
                        <span className="rounded-full bg-brownpos-50 px-2 py-0.5 text-[11px] font-semibold text-brownpos-700">
                          {formatOrderType(sale.orderType)}
                          {sale.tableNumber ? ` · T${sale.tableNumber}` : ""}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                            failed
                              ? "bg-red-100 text-red-700"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {failed ? "Needs Attention" : "Pending Sync"}
                        </span>
                      </div>
                      <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
                        <Clock className="h-3.5 w-3.5" />
                        <span>{formatDateTime(entry.createdAt)}</span>
                        <span>·</span>
                        <span>{(sale.items || []).length} line(s)</span>
                      </p>
                    </div>

                    <p className="text-base font-extrabold text-ink">
                      {formatCurrency(sale.total || 0, currencyCode)}
                    </p>
                  </div>

                  {entry.lastError && (
                    <p className="mt-2 flex items-start gap-1.5 rounded-xl border border-red-200 bg-white px-3 py-2 text-xs text-red-700">
                      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>{entry.lastError}</span>
                    </p>
                  )}

                  <div className="mt-3 flex justify-end">
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={syncing}
                      onClick={() => onDiscard(entry)}
                      className="text-red-600 hover:bg-red-50 hover:text-red-700"
                    >
                      <Trash2 className="mr-1 h-3.5 w-3.5" />
                      Discard
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
          <Button
            size="sm"
            onClick={onSyncNow}
            disabled={syncing || pendingSales.length === 0 || isOffline}
          >
            {syncing ? (
              <RefreshCw className="mr-1.5 h-3.5 w-3.5 animate-spin" />
            ) : (
              <CloudUpload className="mr-1.5 h-3.5 w-3.5" />
            )}
            {syncing ? "Syncing..." : `Sync All (${pendingSales.length})`}
          </Button>
          <Button variant="secondary" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export default PendingOfflineOrdersModal;
