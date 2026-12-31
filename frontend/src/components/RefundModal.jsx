import { useEffect, useMemo, useState } from "react";
import { ShieldAlert } from "lucide-react";
import { buildRefundSalePayload } from "../api/saleApi";
import { useAuth } from "../context/AuthContext";
import { useStoreSettings } from "../context/StoreSettingsContext";
import { formatCurrency } from "../utils/format";
import { formatSaleStatus } from "../utils/formatters";
import Button from "./Button";
import ErrorMessage from "./ErrorMessage";
import Input from "./Input";
import Modal from "./Modal";

function getBlockedReason(sale) {
  const status = String(sale?.status || "").toUpperCase();
  if (status === "VOIDED") {
    return "Voided sale cannot be refunded.";
  }
  if (status === "REFUNDED") {
    return "Sale is already fully refunded.";
  }
  return "";
}

function getMaxRefundable(item) {
  const purchased = Number(item?.quantity || 0);
  const refunded = Number(item?.refundedQuantity || 0);
  return Math.max(purchased - refunded, 0);
}

function RefundModal({ isOpen, sale, loading = false, errorMessage = "", onConfirm, onClose }) {
  const { user } = useAuth();
  const { settings } = useStoreSettings();
  const currencyCode = settings?.currency || "USD";
  const needsManagerPin = Boolean(settings?.requireManagerPin) && user?.role !== "ADMIN";
  const [reason, setReason] = useState("");
  const [managerPin, setManagerPin] = useState("");
  const [quantities, setQuantities] = useState({});
  const [returnToStockMap, setReturnToStockMap] = useState({});
  const [localError, setLocalError] = useState("");

  const items = sale?.items || [];
  const blockedReason = useMemo(() => getBlockedReason(sale), [sale]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    setReason("");
    setManagerPin("");
    setLocalError("");
    setQuantities(
      Object.fromEntries(
        items.map((item) => [item.id, 0])
      )
    );
    setReturnToStockMap(
      Object.fromEntries(
        items.map((item) => [item.id, true])
      )
    );
  }, [isOpen, sale?.id, items]);

  const refundPreviewAmount = useMemo(() => {
    const itemsGrossSubtotal = items.reduce((sum, item) => {
      const quantity = Number(quantities[item.id] || 0);
      if (!Number.isInteger(quantity) || quantity <= 0) {
        return sum;
      }
      return sum + Number(item.price || 0) * quantity;
    }, 0);

    if (itemsGrossSubtotal <= 0) {
      return 0;
    }

    const saleTotal = Number(sale?.total || 0);
    const alreadyRefunded = Number(sale?.refundedTotal || 0);
    const remainingRefundable = Math.max(saleTotal - alreadyRefunded, 0);

    const willBeFullyRefunded = items.every((item) => {
      const requested = Number(quantities[item.id] || 0);
      const nextRefunded = Number(item.refundedQuantity || 0) + (Number.isInteger(requested) && requested > 0 ? requested : 0);
      return nextRefunded >= Number(item.quantity || 0);
    });

    if (willBeFullyRefunded) {
      return Number(remainingRefundable.toFixed(2));
    }

    const saleSubtotal = Number(sale?.subtotal || 0);
    if (saleSubtotal <= 0) {
      return Number(Math.min(itemsGrossSubtotal, remainingRefundable).toFixed(2));
    }

    const proportional = (itemsGrossSubtotal * saleTotal) / saleSubtotal;
    return Number(Math.min(proportional, remainingRefundable).toFixed(2));
  }, [items, quantities, sale?.total, sale?.refundedTotal, sale?.subtotal]);

  const submit = async () => {
    try {
      setLocalError("");
      if (needsManagerPin && !managerPin.trim()) {
        setLocalError("Manager PIN is required to approve this refund.");
        return;
      }
      const payloadItems = items.map((item) => ({
        saleItemId: item.id,
        quantity: Number(quantities[item.id] || 0),
        returnToStock: returnToStockMap[item.id] ?? true,
        maxQuantity: getMaxRefundable(item),
        purchasedQuantity: item.quantity,
        refundedQuantity: item.refundedQuantity
      }));

      const payload = buildRefundSalePayload(
        {
          reason,
          items: payloadItems,
          managerPin
        },
        sale
      );
      await onConfirm?.(payload);
    } catch (error) {
      setLocalError(error?.message || "Failed to validate refund request.");
    }
  };

  const updateQuantity = (itemId, value) => {
    setQuantities((prev) => ({ ...prev, [itemId]: value === "" ? "" : Number(value) }));
  };

  const toggleReturnStock = (itemId, value) => {
    setReturnToStockMap((prev) => ({ ...prev, [itemId]: value }));
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Refund Sale" maxWidth="max-w-4xl">
      <div className="space-y-4">
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
          <p>
            <span className="font-semibold">Order:</span> {sale?.orderNumber || "-"}
          </p>
          <p>
            <span className="font-semibold">Status:</span> {formatSaleStatus(sale?.status)}
          </p>
        </div>

        <div className="overflow-x-auto rounded-lg border border-slate-200">
          <table className="w-full text-sm">
            <thead className="bg-slate-100 text-left text-xs uppercase text-slate-600">
              <tr>
                <th className="px-3 py-2">Item</th>
                <th className="px-3 py-2 text-right">Purchased</th>
                <th className="px-3 py-2 text-right">Refunded</th>
                <th className="px-3 py-2 text-right">Available</th>
                <th className="px-3 py-2 text-right">Qty to Refund</th>
                <th className="px-3 py-2 text-center">Return Stock</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => {
                const maxRefundable = getMaxRefundable(item);
                return (
                  <tr key={item.id} className="border-t border-slate-100">
                    <td className="px-3 py-2">
                      <p className="font-medium text-slate-800">{item.productName}</p>
                      <p className="text-xs text-slate-500">{formatCurrency(item.price, currencyCode)} each</p>
                    </td>
                    <td className="px-3 py-2 text-right">{item.quantity}</td>
                    <td className="px-3 py-2 text-right">{item.refundedQuantity || 0}</td>
                    <td className="px-3 py-2 text-right">{maxRefundable}</td>
                    <td className="px-3 py-2 text-right">
                      <input
                        type="number"
                        min={0}
                        max={maxRefundable}
                        step={1}
                        value={quantities[item.id] ?? 0}
                        onChange={(event) => updateQuantity(item.id, event.target.value)}
                        disabled={maxRefundable <= 0}
                        className="h-9 w-24 rounded-xl border border-slate-300 bg-white px-2 text-right text-sm focus:border-brownpos-500 focus:outline-none focus:ring-2 focus:ring-brownpos-200/70 disabled:bg-slate-100"
                      />
                    </td>
                    <td className="px-3 py-2 text-center">
                      <input
                        type="checkbox"
                        checked={returnToStockMap[item.id] ?? true}
                        onChange={(event) => toggleReturnStock(item.id, event.target.checked)}
                        className="h-4 w-4 rounded border-slate-300 text-brownpos-600"
                      />
                    </td>
                  </tr>
                );
              })}
              {items.length === 0 && (
                <tr>
                  <td className="px-3 py-3 text-slate-500" colSpan={6}>
                    No sale items available for refund.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <label className="block text-sm">
          <span className="mb-1 block font-medium text-slate-700">
            Reason <span className="text-red-600">*</span>
          </span>
          <textarea
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            rows={4}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 transition focus:border-brownpos-500 focus:outline-none focus:ring-2 focus:ring-brownpos-200/70"
            placeholder="Customer returned item"
          />
        </label>

        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm">
          <p className="flex items-center justify-between font-medium text-slate-800">
            <span>Calculated Refund Amount</span>
            <span>{formatCurrency(refundPreviewAmount, currencyCode)}</span>
          </p>
          {(Number(sale?.tax || 0) > 0 || Number(sale?.discount || 0) > 0) && (
            <p className="mt-1 text-[11px] text-slate-500">
              Includes pro-rated sale tax and discount to match the original payment total.
            </p>
          )}
        </div>

        {needsManagerPin && (
          <div className="space-y-2 rounded-xl border border-amber-200 bg-amber-50/70 p-3.5">
            <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-800">
              <ShieldAlert className="h-4 w-4" />
              Manager Approval Required
            </p>
            <Input
              label="Manager PIN"
              type="password"
              inputMode="numeric"
              maxLength={6}
              value={managerPin}
              onChange={(event) => setManagerPin(event.target.value.replace(/\D/g, ""))}
              placeholder="Enter 4–6 digit Manager PIN"
              required
            />
          </div>
        )}

        <ErrorMessage message={blockedReason || localError || errorMessage} />

        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={loading || Boolean(blockedReason)}>
            {loading ? "Refunding..." : "Confirm Refund"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export default RefundModal;
