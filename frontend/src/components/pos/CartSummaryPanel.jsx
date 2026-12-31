import { useState } from "react";
import {
  Bike,
  Coffee,
  Minus,
  PauseCircle,
  Plus,
  ShoppingBag,
  StickyNote,
  Trash2,
  UtensilsCrossed
} from "lucide-react";
import Button from "../Button";
import EmptyState from "../EmptyState";
import Input from "../Input";
import { formatCurrency, formatKhrEquivalent } from "../../utils/format";

const ORDER_TYPE_OPTIONS = [
  { value: "TAKEAWAY", label: "Takeaway", icon: Coffee },
  { value: "DINE_IN", label: "Dine-in", icon: UtensilsCrossed },
  { value: "DELIVERY", label: "Delivery", icon: Bike }
];

function CartSummaryPanel({
  cart,
  currencyCode,
  exchangeRateKhr,
  orderType,
  tableNumber,
  orderNote,
  activeHeldLabel,
  holdingOrder,
  subtotalAmount,
  taxRate,
  discountType,
  discountAmount,
  taxAmount,
  discountValue,
  totalAmount,
  onOrderTypeChange,
  onTableNumberChange,
  onOrderNoteChange,
  onUpdateQuantity,
  onUpdateItemNote,
  onRemoveItem,
  onClearCart,
  onHoldOrder,
  onTaxRateChange,
  onDiscountTypeChange,
  onDiscountChange
}) {
  const [editingNoteProductId, setEditingNoteProductId] = useState(null);
  const [showHoldLabelBox, setShowHoldLabelBox] = useState(false);
  const [holdLabelInput, setHoldLabelInput] = useState("");

  const totalItemsCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  const handleConfirmHold = async () => {
    await onHoldOrder(holdLabelInput.trim());
    setHoldLabelInput("");
    setShowHoldLabelBox(false);
  };

  return (
    <div className="rounded-2xl border border-brownpos-200/80 bg-white p-4">
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-brownpos-50 text-brownpos-700">
            <ShoppingBag className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-ink">Current Order</h2>
              {activeHeldLabel && (
                <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700 ring-1 ring-amber-200">
                  Resumed: {activeHeldLabel}
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-500">
              {totalItemsCount} {totalItemsCount === 1 ? "item" : "items"} in cart
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setShowHoldLabelBox((prev) => !prev)}
            disabled={!cart.length || holdingOrder}
          >
            <PauseCircle className="mr-1 h-3.5 w-3.5" />
            Hold
          </Button>
          <Button variant="secondary" size="sm" onClick={onClearCart} disabled={!cart.length}>
            Clear
          </Button>
        </div>
      </div>

      {showHoldLabelBox && cart.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-amber-200 bg-amber-50/70 p-2.5">
          <input
            type="text"
            value={holdLabelInput}
            onChange={(event) => setHoldLabelInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                handleConfirmHold();
              }
            }}
            placeholder={tableNumber ? `Table ${tableNumber}` : "Tab name (optional, e.g. Table 5 or John)"}
            className="h-9 flex-1 rounded-xl border border-amber-300 bg-white px-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-brownpos-500 focus:outline-none"
          />
          <Button size="sm" onClick={handleConfirmHold} disabled={holdingOrder}>
            {holdingOrder ? "Saving..." : "Park Order"}
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setShowHoldLabelBox(false)}>
            Cancel
          </Button>
        </div>
      )}

      {/* Order Type Selector + Optional Table Number */}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <div className="grid flex-1 grid-cols-3 gap-1.5 rounded-xl bg-slate-100 p-1">
          {ORDER_TYPE_OPTIONS.map((option) => {
            const Icon = option.icon;
            const active = orderType === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => onOrderTypeChange(option.value)}
                className={`flex items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-semibold transition ${
                  active
                    ? "bg-white text-brownpos-800 ring-1 ring-brownpos-200"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{option.label}</span>
              </button>
            );
          })}
        </div>

        {orderType === "DINE_IN" && (
          <input
            type="text"
            value={tableNumber}
            onChange={(event) => onTableNumberChange(event.target.value)}
            placeholder="Table #"
            aria-label="Table number"
            maxLength={30}
            className="h-9 w-24 rounded-xl border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-900 placeholder:text-slate-400 focus:border-brownpos-500 focus:outline-none focus:ring-2 focus:ring-brownpos-200/70"
          />
        )}
      </div>

      <div className="mt-3 max-h-64 space-y-2 overflow-y-auto pr-1">
        {cart.map((item) => {
          const itemKey = item.lineKey || String(item.productId);
          const isEditingNote = editingNoteProductId === itemKey;
          return (
            <div
              key={itemKey}
              className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-slate-800">{item.name}</p>
                  <p className="text-xs text-slate-500">
                    {formatCurrency(item.price, currencyCode)} each
                  </p>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-label={`Decrease quantity for ${item.name}`}
                    onClick={() => onUpdateQuantity(itemKey, -1)}
                    className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-100"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="w-6 text-center text-sm font-bold text-slate-900">{item.quantity}</span>
                  <button
                    type="button"
                    aria-label={`Increase quantity for ${item.name}`}
                    onClick={() => onUpdateQuantity(itemKey, 1)}
                    className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-100"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="flex items-center gap-1 pl-1">
                  <span className="min-w-[4.25rem] text-right text-sm font-bold text-slate-900">
                    {formatCurrency(item.quantity * Number(item.price), currencyCode)}
                  </span>
                  <button
                    type="button"
                    title="Add item note (e.g. less sweet, no ice)"
                    aria-label={`Note for ${item.name}`}
                    onClick={() =>
                      setEditingNoteProductId(isEditingNote ? null : itemKey)
                    }
                    className={`rounded-lg p-1.5 transition ${
                      item.itemNote || isEditingNote
                        ? "bg-amber-50 text-amber-700"
                        : "text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                    }`}
                  >
                    <StickyNote className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Remove ${item.name}`}
                    onClick={() => onRemoveItem(itemKey)}
                    className="rounded-lg p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {item.modifiersSummary && (
                <p className="mt-1.5 rounded-lg bg-brownpos-50/80 px-2 py-0.5 text-[11px] font-medium text-brownpos-800">
                  {item.modifiersSummary}
                </p>
              )}

              {item.itemNote && !isEditingNote && (
                <button
                  type="button"
                  onClick={() => setEditingNoteProductId(itemKey)}
                  className="mt-1.5 inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800 hover:bg-amber-100"
                >
                  <StickyNote className="h-3 w-3" />
                  {item.itemNote}
                </button>
              )}

              {isEditingNote && (
                <div className="mt-2 flex items-center gap-1.5">
                  <input
                    type="text"
                    value={item.itemNote || ""}
                    onChange={(event) => onUpdateItemNote(itemKey, event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault();
                        setEditingNoteProductId(null);
                      }
                    }}
                    placeholder="e.g. 50% sugar, less ice, oat milk"
                    maxLength={255}
                    autoFocus
                    className="h-8 flex-1 rounded-lg border border-amber-300 bg-white px-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-brownpos-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setEditingNoteProductId(null)}
                    className="rounded-lg bg-brownpos-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-brownpos-700"
                  >
                    Done
                  </button>
                </div>
              )}
            </div>
          );
        })}

        {!cart.length && (
          <EmptyState
            title="Cart is empty"
            description="Tap any product on the left to add it to the order."
          />
        )}
      </div>

      {/* Discount ($ or %) & Tax Rate */}
      <div className="mt-4 grid grid-cols-2 gap-2.5">
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-700">Discount</span>
            <div className="inline-flex overflow-hidden rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => onDiscountTypeChange("FIXED")}
                className={`rounded-md px-2 py-0.5 transition ${
                  discountType === "FIXED"
                    ? "bg-white text-brownpos-800"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                {currencyCode === "KHR" ? "៛" : "$"}
              </button>
              <button
                type="button"
                onClick={() => onDiscountTypeChange("PERCENT")}
                className={`rounded-md px-2 py-0.5 transition ${
                  discountType === "PERCENT"
                    ? "bg-white text-brownpos-800"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                %
              </button>
            </div>
          </div>
          <input
            type="number"
            min="0"
            max={discountType === "PERCENT" ? 100 : undefined}
            step="0.01"
            value={discountAmount}
            onChange={(event) => onDiscountChange(event.target.value)}
            placeholder={discountType === "PERCENT" ? "0%" : "0.00"}
            className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 transition focus:border-brownpos-500 focus:outline-none focus:ring-2 focus:ring-brownpos-200/70"
          />
        </div>

        <Input
          label="Tax Rate (%)"
          type="number"
          min="0"
          step="0.01"
          value={taxRate}
          onChange={(event) => onTaxRateChange(event.target.value)}
        />
      </div>

      {/* Optional Order Note */}
      <div className="mt-2.5">
        <input
          type="text"
          value={orderNote}
          onChange={(event) => onOrderNoteChange(event.target.value)}
          placeholder="Order note (optional, e.g. Grab driver #12, allergy info)"
          maxLength={255}
          className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-xs text-slate-800 placeholder:text-slate-400 transition focus:border-brownpos-500 focus:bg-white focus:outline-none"
        />
      </div>

      <div className="mt-3 space-y-1.5 rounded-xl bg-[#f9f5f0] p-3.5 text-sm">
        <div className="flex justify-between text-slate-600">
          <span>Subtotal</span>
          <span className="font-medium text-slate-800">{formatCurrency(subtotalAmount, currencyCode)}</span>
        </div>
        <div className="flex justify-between text-slate-600">
          <span>Tax</span>
          <span className="font-medium text-slate-800">{formatCurrency(taxAmount, currencyCode)}</span>
        </div>
        <div className="flex justify-between text-slate-600">
          <span>
            Discount
            {discountType === "PERCENT" && Number(discountAmount || 0) > 0
              ? ` (${Number(discountAmount)}%)`
              : ""}
          </span>
          <span className="font-medium text-slate-800">-{formatCurrency(discountValue, currencyCode)}</span>
        </div>
        <div className="flex items-center justify-between border-t border-brownpos-200/70 pt-2.5">
          <span className="text-sm font-bold uppercase tracking-wide text-brownpos-800">Total Due</span>
          <div className="text-right">
            <span className="block text-xl font-extrabold text-ink">
              {formatCurrency(totalAmount, currencyCode)}
            </span>
            {formatKhrEquivalent(totalAmount, exchangeRateKhr, currencyCode) && (
              <span className="block text-xs font-semibold text-brownpos-700">
                ≈ {formatKhrEquivalent(totalAmount, exchangeRateKhr, currencyCode)}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default CartSummaryPanel;
