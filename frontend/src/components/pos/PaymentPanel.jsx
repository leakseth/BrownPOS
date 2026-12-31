import { Link } from "react-router-dom";
import { CheckCircle2, Plus, QrCode, ShoppingCart, Trash2 } from "lucide-react";
import Button from "../Button";
import ErrorMessage from "../ErrorMessage";
import Input from "../Input";
import Select from "../Select";
import StatusBadge from "../StatusBadge";
import { formatCurrency, formatKhrEquivalent } from "../../utils/format";
import { formatPaymentMethod, formatPaymentStatus } from "../../utils/formatters";

function getQuickCashAmounts(currencyCode) {
  if (String(currencyCode || "").toUpperCase() === "KHR") {
    return [5000, 10000, 20000, 50000, 100000];
  }
  return [5, 10, 20, 50, 100];
}

function PaymentPanel({
  payments,
  paymentMethodOptions,
  abaSandboxEnabled,
  realKhqrConfigured,
  currencyCode,
  exchangeRateKhr,
  totalCents,
  totalPaidCents,
  remainingCents,
  changeCents,
  paymentError,
  checkoutValidationMessage,
  checkoutDisabled,
  checkoutLoading,
  isAbaManualMethod,
  isAbaSandboxMethod,
  toCents,
  fromCents,
  onAddPaymentLine,
  onUpdatePaymentLine,
  onRemovePaymentLine,
  onOpenAbaQrModal,
  onOpenManualKhqrModal,
  onCheckout
}) {
  const quickCashValues = getQuickCashAmounts(currencyCode);

  const computeExactForLine = (line) => {
    const otherPaidCents = payments
      .filter((item) => item.id !== line.id)
      .reduce((sum, item) => sum + toCents(item.amount), 0);
    const neededCents = Math.max(totalCents - otherPaidCents, 0);
    return fromCents(neededCents).toFixed(2);
  };

  return (
    <div className="rounded-2xl border border-brownpos-200/80 bg-white p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-bold text-ink">Payment</h3>
          <p className="text-[11px] text-slate-500">Single or split payments (Cash, Card, ABA QR).</p>
        </div>
        <Button variant="secondary" size="sm" onClick={onAddPaymentLine}>
          <Plus className="mr-1 h-3.5 w-3.5" />
          Split
        </Button>
      </div>

      <div className="space-y-3">
        {payments.map((line, index) => {
          const isCash = line.method === "CASH";
          const isAbaManual = isAbaManualMethod(line.method);
          const isAbaDynamic = abaSandboxEnabled && isAbaSandboxMethod(line.method);
          const isAbaPaid = String(line.sandboxStatus || "").toUpperCase() === "PAID" && line.confirmed;
          const exactString = computeExactForLine(line);

          return (
            <div key={line.id} className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/40 p-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Payment #{index + 1}
                </span>
                {payments.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onRemovePaymentLine(line.id)}
                    className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-red-600 transition hover:bg-red-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Remove
                  </button>
                )}
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2">
                <Select
                  label="Method"
                  value={line.method}
                  onChange={(event) => onUpdatePaymentLine(line.id, "method", event.target.value)}
                  options={paymentMethodOptions}
                  placeholder="Select method"
                />

                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-700">Amount</span>
                    {totalCents > 0 && (
                      <button
                        type="button"
                        onClick={() => onUpdatePaymentLine(line.id, "amount", exactString)}
                        className="text-[11px] font-semibold text-brownpos-600 hover:text-brownpos-800 hover:underline"
                      >
                        Exact ({formatCurrency(Number(exactString), currencyCode)})
                      </button>
                    )}
                  </div>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={line.amount}
                    onChange={(event) => onUpdatePaymentLine(line.id, "amount", event.target.value)}
                    placeholder="0.00"
                    className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-900 transition focus:border-brownpos-500 focus:outline-none focus:ring-2 focus:ring-brownpos-200/70"
                  />
                </div>
              </div>

              {isCash && totalCents > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  <button
                    type="button"
                    onClick={() => onUpdatePaymentLine(line.id, "amount", exactString)}
                    className="rounded-lg border border-brownpos-200 bg-brownpos-50 px-2.5 py-1 text-xs font-semibold text-brownpos-700 transition hover:bg-brownpos-100"
                  >
                    Exact
                  </button>
                  {quickCashValues.map((amount) => (
                    <button
                      key={amount}
                      type="button"
                      onClick={() => onUpdatePaymentLine(line.id, "amount", String(amount))}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 transition hover:border-brownpos-300 hover:bg-brownpos-50"
                    >
                      {formatCurrency(amount, currencyCode)}
                    </button>
                  ))}
                </div>
              )}

              {isAbaManual && (
                <div className="space-y-2 rounded-xl border border-amber-200 bg-amber-50/80 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-amber-800">
                      ABA / KHQR Manual
                    </p>
                    {realKhqrConfigured && (
                      <Button
                        size="sm"
                        onClick={() => onOpenManualKhqrModal?.(line.id)}
                        disabled={toCents(line.amount) <= 0}
                        className="bg-[#E1232E] hover:bg-[#c51d27]"
                      >
                        <QrCode className="mr-1.5 h-3.5 w-3.5" />
                        Show Scannable KHQR
                      </Button>
                    )}
                  </div>

                  {!realKhqrConfigured && (
                    <p className="text-[11px] text-amber-800">
                      Set your Bakong ID or ABA QR in{" "}
                      <Link to="/store-settings" className="font-semibold underline hover:text-amber-950">
                        Store Settings
                      </Link>{" "}
                      to display a real scannable KHQR with exact amount.
                    </p>
                  )}

                  <Input
                    label="ABA Reference Number"
                    value={line.referenceNumber || ""}
                    onChange={(event) => onUpdatePaymentLine(line.id, "referenceNumber", event.target.value)}
                    placeholder="Example: ABA123456789"
                  />
                  <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-amber-200 bg-white px-3 py-2 text-xs font-medium text-slate-700">
                    <input
                      type="checkbox"
                      checked={Boolean(line.confirmed)}
                      onChange={(event) => onUpdatePaymentLine(line.id, "confirmed", event.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-brownpos-600 focus:ring-brownpos-400"
                    />
                    I verified ABA payment notification was received
                  </label>
                </div>
              )}

              {isAbaDynamic && (
                <div
                  className={`space-y-2.5 rounded-xl border p-3 ${
                    isAbaPaid
                      ? "border-emerald-200 bg-emerald-50/80"
                      : "border-[#005A8D]/20 bg-[#005A8D]/[0.04]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {isAbaPaid ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      ) : (
                        <QrCode className="h-4 w-4 text-[#005A8D]" />
                      )}
                      <span className="text-xs font-bold text-slate-800">
                        ABA PayWay Dynamic QR
                        {line.sandboxMode === "mock" ? " (Mock)" : ""}
                      </span>
                    </div>
                    <StatusBadge
                      value={line.sandboxStatus || "PENDING"}
                      label={formatPaymentStatus(line.sandboxStatus || "PENDING")}
                      size="sm"
                    />
                  </div>

                  {line.sandboxTransactionId && (
                    <p className="text-[11px] text-slate-600">
                      Txn ID: <span className="font-mono font-semibold text-slate-800">{line.sandboxTransactionId}</span>
                    </p>
                  )}

                  {line.sandboxMessage && (
                    <p className="text-xs text-slate-600">{line.sandboxMessage}</p>
                  )}

                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      onClick={() => onOpenAbaQrModal(line.id)}
                      disabled={line.generatingQr || toCents(line.amount) <= 0}
                      className="bg-[#005A8D] hover:bg-[#004770]"
                    >
                      <QrCode className="mr-1.5 h-3.5 w-3.5" />
                      {line.generatingQr
                        ? "Generating QR..."
                        : line.sandboxTransactionId
                          ? isAbaPaid
                            ? "View Payment Confirmation"
                            : "Show Scannable QR Modal"
                          : "Generate & Show ABA QR"}
                    </Button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="mt-3 space-y-1.5 rounded-xl bg-slate-50 p-3 text-sm">
        <p className="flex justify-between text-slate-600">
          <span>Total Paid</span>
          <span className="font-semibold text-slate-900">{formatCurrency(fromCents(totalPaidCents), currencyCode)}</span>
        </p>
        <p className="flex justify-between text-slate-600">
          <span>Remaining</span>
          <span className={`font-semibold ${remainingCents > 0 ? "text-amber-700" : "text-emerald-700"}`}>
            {formatCurrency(fromCents(remainingCents), currencyCode)}
          </span>
        </p>
        <p className="flex justify-between text-slate-600">
          <span>Change</span>
          <span className="text-right font-bold text-ink">
            {formatCurrency(fromCents(changeCents), currencyCode)}
            {changeCents > 0 && formatKhrEquivalent(fromCents(changeCents), exchangeRateKhr, currencyCode) && (
              <span className="ml-1.5 text-xs font-semibold text-brownpos-700">
                (≈ {formatKhrEquivalent(fromCents(changeCents), exchangeRateKhr, currencyCode)})
              </span>
            )}
          </span>
        </p>
        <p className="flex justify-between border-t border-slate-200 pt-1.5 text-xs text-slate-500">
          <span>Methods</span>
          <span>{payments.map((line) => formatPaymentMethod(line.method)).join(", ")}</span>
        </p>
      </div>

      <ErrorMessage message={paymentError} className="mt-3" />
      {checkoutValidationMessage && (
        <p className="mt-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
          {checkoutValidationMessage}
        </p>
      )}

      <Button
        size="lg"
        className="mt-3 w-full py-3 text-sm font-bold"
        onClick={onCheckout}
        disabled={checkoutDisabled}
      >
        <ShoppingCart className="mr-2 h-4 w-4" />
        {checkoutLoading
          ? "Processing Checkout..."
          : `Complete Checkout · ${formatCurrency(fromCents(totalCents), currencyCode)}`}
      </Button>
    </div>
  );
}

export default PaymentPanel;
