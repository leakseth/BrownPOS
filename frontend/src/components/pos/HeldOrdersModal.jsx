import { Clock, Play, ShoppingBag, Trash2, UtensilsCrossed } from "lucide-react";
import Button from "../Button";
import EmptyState from "../EmptyState";
import Modal from "../Modal";
import { formatCurrency, formatDateTime, formatKhrEquivalent } from "../../utils/format";
import { formatOrderType } from "../../utils/formatters";

function HeldOrdersModal({
  isOpen,
  heldOrders = [],
  loading = false,
  deletingId = null,
  currencyCode = "USD",
  exchangeRateKhr = 4100,
  onClose,
  onResume,
  onDelete
}) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Held Orders & Open Tabs"
      subtitle="Resume any parked order to continue checkout or cancel it."
      maxWidth="max-w-2xl"
    >
      <div className="space-y-3">
        {loading ? (
          <p className="py-8 text-center text-sm text-slate-500">Loading held orders...</p>
        ) : heldOrders.length === 0 ? (
          <EmptyState
            title="No held orders"
            description="Tap 'Hold' in the cart whenever a customer wants to pause or keep an open tab."
          />
        ) : (
          <div className="max-h-[60vh] space-y-2.5 overflow-y-auto pr-1">
            {heldOrders.map((order) => {
              const khr = formatKhrEquivalent(order.estimatedTotal, exchangeRateKhr, currencyCode);
              const items = order.items || [];
              return (
                <div
                  key={order.id}
                  className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 transition hover:border-brownpos-300 hover:bg-white"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-bold text-ink">{order.label}</h3>
                        <span className="inline-flex items-center gap-1 rounded-full bg-brownpos-50 px-2.5 py-0.5 text-[11px] font-semibold text-brownpos-700">
                          <UtensilsCrossed className="h-3 w-3" />
                          {formatOrderType(order.orderType)}
                          {order.tableNumber ? ` · Table ${order.tableNumber}` : ""}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                          <ShoppingBag className="h-3 w-3" />
                          {order.totalItems} {order.totalItems === 1 ? "item" : "items"}
                        </span>
                      </div>
                      <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
                        <Clock className="h-3.5 w-3.5" />
                        <span>{formatDateTime(order.updatedAt || order.createdAt)}</span>
                        <span>·</span>
                        <span>{order.customerName || "Walk-in Customer"}</span>
                        {order.createdByName && (
                          <>
                            <span>·</span>
                            <span>by {order.createdByName}</span>
                          </>
                        )}
                      </p>
                    </div>

                    <div className="text-right">
                      <p className="text-base font-extrabold text-ink">
                        {formatCurrency(order.estimatedTotal, currencyCode)}
                      </p>
                      {khr && <p className="text-[11px] font-medium text-brownpos-700">≈ {khr}</p>}
                    </div>
                  </div>

                  {items.length > 0 && (
                    <div className="mt-3 space-y-1 rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-xs">
                      {items.map((item, idx) => (
                        <div key={`${item.productId}-${idx}`} className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <span className="font-semibold text-slate-800">
                              {item.quantity}x {item.name}
                            </span>
                            {item.modifiersSummary && (
                              <p className="text-[11px] font-medium text-brownpos-700">
                                {item.modifiersSummary}
                              </p>
                            )}
                            {item.itemNote && (
                              <p className="text-[11px] italic text-amber-700">
                                Note: {item.itemNote}
                              </p>
                            )}
                          </div>
                          <span className="shrink-0 font-medium text-slate-600">
                            {formatCurrency(
                              (Number(item.price || 0) + Number(item.modifiersPriceDelta || 0)) *
                                Number(item.quantity || 1),
                              currencyCode
                            )}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {order.note && (
                    <p className="mt-2 text-xs text-slate-600">
                      <span className="font-semibold">Note:</span> {order.note}
                    </p>
                  )}

                  <div className="mt-3 flex items-center justify-end gap-2">
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={deletingId === order.id}
                      onClick={() => onDelete(order)}
                      className="text-red-600 hover:bg-red-50 hover:text-red-700"
                    >
                      <Trash2 className="mr-1 h-3.5 w-3.5" />
                      {deletingId === order.id ? "Removing..." : "Delete"}
                    </Button>
                    <Button size="sm" onClick={() => onResume(order)}>
                      <Play className="mr-1 h-3.5 w-3.5" />
                      Resume Order
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="flex justify-end border-t border-slate-100 pt-3">
          <Button variant="secondary" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export default HeldOrdersModal;
