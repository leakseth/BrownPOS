import { useEffect, useMemo, useState } from "react";
import Button from "./Button";
import ErrorMessage from "./ErrorMessage";
import Input from "./Input";
import Modal from "./Modal";
import Select from "./Select";

const manualTypeOptions = [
  { value: "CASH_IN", label: "Cash In" },
  { value: "CASH_OUT", label: "Cash Out" },
  { value: "REFUND", label: "Refund" },
  { value: "ADJUSTMENT", label: "Adjustment" }
];

function CashMovementModal({
  isOpen,
  onClose,
  loading = false,
  errorMessage = "",
  currentSession,
  sessionOptions = [],
  onConfirm
}) {
  const [form, setForm] = useState({
    movementType: "CASH_IN",
    amount: "",
    reason: "",
    cashSessionId: ""
  });
  const [localError, setLocalError] = useState("");

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    setForm({
      movementType: "CASH_IN",
      amount: "",
      reason: "",
      cashSessionId: currentSession?.id ? String(currentSession.id) : ""
    });
    setLocalError("");
  }, [isOpen, currentSession?.id]);

  const combinedSessionOptions = useMemo(() => {
    const options = [...sessionOptions];
    if (currentSession?.id && !options.some((item) => Number(item.value) === Number(currentSession.id))) {
      options.unshift({
        value: String(currentSession.id),
        label: `${currentSession.sessionNumber} (${currentSession.cashierName || "Current"})`
      });
    }
    return options;
  }, [sessionOptions, currentSession]);

  const validate = () => {
    if (!form.movementType) {
      return "Movement type is required.";
    }
    const amount = Number(form.amount);
    if (form.movementType === "ADJUSTMENT") {
      if (!Number.isFinite(amount) || amount === 0) {
        return "Adjustment amount must be non-zero (positive to add, negative to deduct).";
      }
    } else if (!Number.isFinite(amount) || amount <= 0) {
      return "Amount must be greater than zero.";
    }
    if (!String(form.reason || "").trim()) {
      return "Reason is required.";
    }
    if (!form.cashSessionId && !currentSession?.id) {
      return "An open cash session is required.";
    }
    return "";
  };

  const submit = async () => {
    const validationError = validate();
    if (validationError) {
      setLocalError(validationError);
      return;
    }

    setLocalError("");
    await onConfirm?.({
      cashSessionId: form.cashSessionId ? Number(form.cashSessionId) : currentSession?.id || null,
      movementType: form.movementType,
      amount: Number(form.amount),
      description: form.reason.trim()
    });
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Add Cash Movement" maxWidth="max-w-lg">
      <div className="space-y-4">
        <Select
          label="Movement Type"
          value={form.movementType}
          onChange={(event) => setForm((prev) => ({ ...prev, movementType: event.target.value }))}
          options={manualTypeOptions}
          placeholder="Select type"
        />

        <Input
          label="Amount"
          type="number"
          min={form.movementType === "ADJUSTMENT" ? undefined : 0.01}
          step="0.01"
          value={form.amount}
          onChange={(event) => setForm((prev) => ({ ...prev, amount: event.target.value }))}
          placeholder={form.movementType === "ADJUSTMENT" ? "e.g. 5.00 or -5.00" : "Enter amount"}
          helperText={
            form.movementType === "ADJUSTMENT"
              ? "Use positive (+) to add cash or negative (-) to subtract cash."
              : undefined
          }
        />

        <Select
          label="Cash Session"
          value={form.cashSessionId}
          onChange={(event) => setForm((prev) => ({ ...prev, cashSessionId: event.target.value }))}
          options={combinedSessionOptions}
          placeholder="Use current open session"
        />

        <label className="block text-sm">
          <span className="mb-1 block font-medium text-slate-700">Reason</span>
          <textarea
            value={form.reason}
            onChange={(event) => setForm((prev) => ({ ...prev, reason: event.target.value }))}
            rows={3}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 transition focus:border-brownpos-500 focus:outline-none focus:ring-2 focus:ring-brownpos-200/70"
            placeholder="Describe this cash movement"
          />
        </label>

        <ErrorMessage message={localError || errorMessage} />

        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={loading}>
            {loading ? "Saving..." : "Create Movement"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export default CashMovementModal;
