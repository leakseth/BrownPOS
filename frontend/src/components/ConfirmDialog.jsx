import { TriangleAlert } from "lucide-react";
import Button from "./Button";
import Modal from "./Modal";

function ConfirmDialog({
  isOpen,
  title = "Confirm Action",
  message = "Are you sure?",
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  onConfirm,
  onCancel,
  loading = false,
  danger = true
}) {
  return (
    <Modal isOpen={isOpen} title={title} onClose={onCancel} maxWidth="max-w-md">
      <div className="flex items-start gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
        <TriangleAlert className={`mt-0.5 h-5 w-5 shrink-0 ${danger ? "text-amber-600" : "text-slate-500"}`} />
        <p className="text-sm text-slate-700">{message}</p>
      </div>
      <div className="mt-5 flex justify-end gap-2">
        <Button variant="secondary" onClick={onCancel} disabled={loading}>
          {cancelLabel}
        </Button>
        <Button variant={danger ? "danger" : "primary"} onClick={onConfirm} disabled={loading} aria-busy={loading}>
          {loading ? "Please wait..." : confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}

export default ConfirmDialog;
