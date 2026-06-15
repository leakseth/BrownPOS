import { useEffect, useMemo, useState } from "react";
import { formatCurrency } from "../utils/format";
import Button from "./Button";
import ErrorMessage from "./ErrorMessage";
import Input from "./Input";
import Modal from "./Modal";

function CloseCashSessionModal({ isOpen, session, loading = false, errorMessage = "", onClose, onConfirm }) {
  const [closingAmount, setClosingAmount] = useState("");
  const [closingNote, setClosingNote] = useState("");
  const [localError, setLocalError] = useState("");

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    setClosingAmount(session?.expectedAmount != null ? String(session.expectedAmount) : "");
    setClosingNote("");
    setLocalError("");
  }, [isOpen, session?.id, session?.expectedAmount]);

  const expectedAmount = Number(session?.expectedAmount || 0);
  const countedAmount = Number(closingAmount || 0);
  const difference = useMemo(() => {
    if (!Number.isFinite(countedAmount)) {
      return 0;
    }
    return countedAmount - expectedAmount;
  }, [countedAmount, expectedAmount]);

  const submit = async () => {
    const amount = Number(closingAmount);
    if (!Number.isFinite(amount) || amount < 0) {
      setLocalError("Counted closing amount must be positive or zero.");
      return;
    }
    setLocalError("");
    await onConfirm?.({
      closingAmount: amount,
      closingNote: closingNote.trim() || null
    });
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Close Cash Session" maxWidth="max-w-lg">
      <div className="space-y-4">
        <div className="rounded-md bg-slate-50 p-3 text-xs text-slate-700">
          <p>
            <span className="font-semibold">Session:</span> {session?.sessionNumber || "-"}
          </p>
          <p>
            <span className="font-semibold">Expected Amount:</span> {formatCurrency(expectedAmount)}
          </p>
        </div>

        <Input
          label="Counted Closing Amount"
          type="number"
          min={0}
          step="0.01"
          value={closingAmount}
          onChange={(event) => setClosingAmount(event.target.value)}
        />

        <div className="rounded-md bg-slate-50 p-3 text-sm">
          <p className="flex justify-between">
            <span>Expected</span>
            <span>{formatCurrency(expectedAmount)}</span>
          </p>
          <p className="mt-1 flex justify-between">
            <span>Counted</span>
            <span>{formatCurrency(countedAmount)}</span>
          </p>
          <p className="mt-1 flex justify-between font-semibold">
            <span>Difference</span>
            <span>{formatCurrency(difference)}</span>
          </p>
        </div>

        <label className="block text-sm">
          <span className="mb-1 block font-medium text-slate-700">Closing Note (Optional)</span>
          <textarea
            value={closingNote}
            onChange={(event) => setClosingNote(event.target.value)}
            rows={3}
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-brownpos-500 focus:outline-none"
            placeholder="Enter closing note"
          />
        </label>

        <ErrorMessage message={localError || errorMessage} />

        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={loading}>
            {loading ? "Closing..." : "Close Session"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export default CloseCashSessionModal;

