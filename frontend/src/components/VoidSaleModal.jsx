import { useEffect, useMemo, useState } from "react";
import { buildVoidSalePayload } from "../api/saleApi";
import { formatSaleStatus } from "../utils/formatters";
import Button from "./Button";
import ErrorMessage from "./ErrorMessage";
import Modal from "./Modal";

function getBlockedReason(sale) {
  const status = String(sale?.status || "").toUpperCase();
  if (status === "VOIDED") {
    return "Sale is already voided.";
  }
  if (status === "REFUNDED" || status === "PARTIALLY_REFUNDED") {
    return "Refunded sale cannot be voided.";
  }
  return "";
}

function VoidSaleModal({ isOpen, sale, loading = false, errorMessage = "", onConfirm, onClose }) {
  const [reason, setReason] = useState("");
  const [returnStock, setReturnStock] = useState(true);
  const [localError, setLocalError] = useState("");

  const blockedReason = useMemo(() => getBlockedReason(sale), [sale]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    setReason("");
    setReturnStock(true);
    setLocalError("");
  }, [isOpen, sale?.id]);

  const submit = async () => {
    try {
      setLocalError("");
      const payload = buildVoidSalePayload({ reason, returnStock });
      await onConfirm?.(payload);
    } catch (error) {
      setLocalError(error?.message || "Failed to validate void request.");
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Void Sale" maxWidth="max-w-lg">
      <div className="space-y-4">
        <div className="rounded-md bg-slate-50 p-3 text-xs text-slate-700">
          <p>
            <span className="font-semibold">Order:</span> {sale?.orderNumber || "-"}
          </p>
          <p>
            <span className="font-semibold">Status:</span> {formatSaleStatus(sale?.status)}
          </p>
        </div>

        <label className="block text-sm">
          <span className="mb-1 block font-medium text-slate-700">
            Reason <span className="text-red-600">*</span>
          </span>
          <textarea
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            rows={4}
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-brownpos-500 focus:outline-none"
            placeholder="Customer requested cancellation"
          />
        </label>

        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={returnStock}
            onChange={(event) => setReturnStock(event.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-brownpos-600"
          />
          Return stock to inventory
        </label>

        <ErrorMessage message={blockedReason || localError || errorMessage} />

        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button variant="danger" onClick={submit} disabled={loading || Boolean(blockedReason)}>
            {loading ? "Voiding..." : "Confirm Void"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export default VoidSaleModal;
