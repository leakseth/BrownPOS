import { useEffect, useState } from "react";
import Button from "./Button";
import ErrorMessage from "./ErrorMessage";
import Input from "./Input";
import Modal from "./Modal";

function OpenCashSessionModal({ isOpen, onClose, loading = false, errorMessage = "", onConfirm }) {
  const [openingAmount, setOpeningAmount] = useState("0");
  const [openingNote, setOpeningNote] = useState("");
  const [localError, setLocalError] = useState("");

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    setOpeningAmount("0");
    setOpeningNote("");
    setLocalError("");
  }, [isOpen]);

  const submit = async () => {
    const amount = Number(openingAmount);
    if (!Number.isFinite(amount) || amount < 0) {
      setLocalError("Opening amount must be positive or zero.");
      return;
    }
    setLocalError("");
    await onConfirm?.({
      openingAmount: amount,
      openingNote: openingNote.trim() || null
    });
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Open Cash Session" maxWidth="max-w-lg">
      <div className="space-y-4">
        <Input
          label="Opening Cash Amount"
          type="number"
          min={0}
          step="0.01"
          value={openingAmount}
          onChange={(event) => setOpeningAmount(event.target.value)}
        />

        <label className="block text-sm">
          <span className="mb-1 block font-medium text-slate-700">Opening Note (Optional)</span>
          <textarea
            value={openingNote}
            onChange={(event) => setOpeningNote(event.target.value)}
            rows={3}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 transition focus:border-brownpos-500 focus:outline-none focus:ring-2 focus:ring-brownpos-200/70"
            placeholder="Enter note for this session"
          />
        </label>

        <ErrorMessage message={localError || errorMessage} />

        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={loading}>
            {loading ? "Opening..." : "Open Session"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export default OpenCashSessionModal;

