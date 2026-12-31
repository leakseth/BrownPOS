import { useEffect, useMemo, useState } from "react";
import { ShieldAlert } from "lucide-react";
import { buildVoidSalePayload } from "../api/saleApi";
import { useAuth } from "../context/AuthContext";
import { useStoreSettings } from "../context/StoreSettingsContext";
import { formatSaleStatus } from "../utils/formatters";
import Button from "./Button";
import ErrorMessage from "./ErrorMessage";
import Input from "./Input";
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
  const { user } = useAuth();
  const { settings } = useStoreSettings();
  const needsManagerPin = Boolean(settings?.requireManagerPin) && user?.role !== "ADMIN";

  const [reason, setReason] = useState("");
  const [returnStock, setReturnStock] = useState(true);
  const [managerPin, setManagerPin] = useState("");
  const [localError, setLocalError] = useState("");

  const blockedReason = useMemo(() => getBlockedReason(sale), [sale]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    setReason("");
    setReturnStock(true);
    setManagerPin("");
    setLocalError("");
  }, [isOpen, sale?.id]);

  const submit = async () => {
    try {
      setLocalError("");
      if (needsManagerPin && !managerPin.trim()) {
        setLocalError("Manager PIN is required to void this sale.");
        return;
      }
      const payload = buildVoidSalePayload({ reason, returnStock, managerPin });
      await onConfirm?.(payload);
    } catch (error) {
      setLocalError(error?.message || "Failed to validate void request.");
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Void Sale" maxWidth="max-w-lg">
      <div className="space-y-4">
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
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
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 transition focus:border-brownpos-500 focus:outline-none focus:ring-2 focus:ring-brownpos-200/70"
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
          <Button variant="danger" onClick={submit} disabled={loading || Boolean(blockedReason)}>
            {loading ? "Voiding..." : "Confirm Void"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export default VoidSaleModal;
