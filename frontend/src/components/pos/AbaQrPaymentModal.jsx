import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  CheckCircle2,
  Clock,
  Copy,
  QrCode,
  RefreshCw,
  ShieldCheck,
  ShoppingCart,
  Sparkles
} from "lucide-react";
import Modal from "../Modal";
import Button from "../Button";
import StatusBadge from "../StatusBadge";
import KhqrCard from "./KhqrCard";
import { useStoreSettings } from "../../context/StoreSettingsContext";
import { formatCurrency, formatKhrEquivalent } from "../../utils/format";
import { formatPaymentStatus } from "../../utils/formatters";

function resolveQrImageSrc(qrImageUrl) {
  const value = String(qrImageUrl || "").trim();
  if (!value) {
    return "";
  }
  if (value.startsWith("data:image/") || value.startsWith("http://") || value.startsWith("https://")) {
    return value;
  }
  return `data:image/png;base64,${value}`;
}

function formatCountdown(seconds) {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = String(Math.floor(safe / 60)).padStart(2, "0");
  const secs = String(safe % 60).padStart(2, "0");
  return `${mins}:${secs}`;
}

function AbaQrPaymentModal({
  isOpen,
  line,
  currencyCode,
  exchangeRateKhr,
  canCompleteSale,
  checkoutLoading,
  onClose,
  onGenerateQr,
  onCheckStatus,
  onSimulateMockPaid,
  onConfirmManualKhqr,
  onUpdateReferenceNumber,
  onCompleteSale
}) {
  const { settings } = useStoreSettings();
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [copiedQr, setCopiedQr] = useState(false);
  const [useStaticFallback, setUseStaticFallback] = useState(false);

  const normalizedMode = String(line?.sandboxMode || "").toLowerCase();
  const isMock = normalizedMode === "mock";
  const isDirectKhqr = normalizedMode === "khqr_direct";
  const isManualKhqr = normalizedMode === "khqr_manual";
  const isRealStoreKhqr = isDirectKhqr || isManualKhqr;

  const normalizedStatus = isManualKhqr
    ? line?.confirmed
      ? "PAID"
      : "PENDING"
    : String(line?.sandboxStatus || "PENDING").toUpperCase();
  const isPaid = normalizedStatus === "PAID" && Boolean(line?.confirmed);

  useEffect(() => {
    if (!isOpen || !line?.sandboxExpiresAt || isPaid || isManualKhqr) {
      return undefined;
    }
    setNowMs(Date.now());
    const interval = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(interval);
  }, [isOpen, line?.sandboxExpiresAt, isPaid, isManualKhqr]);

  const remainingSeconds = useMemo(() => {
    if (!line?.sandboxExpiresAt || isManualKhqr) {
      return null;
    }
    const expiresAtMs = new Date(line.sandboxExpiresAt).getTime();
    if (!Number.isFinite(expiresAtMs)) {
      return null;
    }
    return Math.max(0, Math.floor((expiresAtMs - nowMs) / 1000));
  }, [line?.sandboxExpiresAt, nowMs, isManualKhqr]);

  const isExpired =
    !isManualKhqr &&
    (normalizedStatus === "EXPIRED" || (remainingSeconds !== null && remainingSeconds === 0 && !isPaid));
  const isLowTime = remainingSeconds !== null && remainingSeconds > 0 && remainingSeconds <= 60 && !isPaid;

  // Reset static fallback toggle whenever the modal opens for a new transaction/line
  useEffect(() => {
    if (isOpen) {
      setUseStaticFallback(false);
    }
  }, [isOpen, line?.id, line?.sandboxTransactionId]);

  const hasStaticFallback = isRealStoreKhqr && Boolean(String(settings?.khqrStaticPayload || "").trim());
  const activeQrText =
    useStaticFallback && hasStaticFallback
      ? String(settings.khqrStaticPayload).trim()
      : line?.sandboxQrText || "";

  // Use the official ABA PayWay template PNG when returned by live sandbox/production;
  // render our authentic scannable KHQR card for direct store KHQR, manual KHQR, mock mode, or raw qrText.
  const useLiveOfficialQrImage = !isMock && !isRealStoreKhqr && Boolean(line?.sandboxQrImageUrl);
  const useKhqrCard = !useLiveOfficialQrImage && Boolean(activeQrText);
  const displayMerchantName =
    String(settings?.khqrMerchantName || "").trim() ||
    String(settings?.shopName || "").trim() ||
    "BrownPOS Cafe";

  const handleCopyQrText = async () => {
    if (!activeQrText) {
      return;
    }
    try {
      await navigator.clipboard.writeText(activeQrText);
      setCopiedQr(true);
      window.setTimeout(() => setCopiedQr(false), 2000);
    } catch {
      // Ignore clipboard permission errors.
    }
  };

  if (!line) {
    return null;
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isManualKhqr ? "Store KHQR Payment" : "ABA PayWay KHQR"}
      subtitle={
        isRealStoreKhqr
          ? "Scan with ABA Mobile, Bakong, ACLEDA, or any KHQR banking app"
          : isMock
            ? "Local Mock Simulator — Safe offline testing"
            : "Ask customer to scan with ABA Mobile or any KHQR app"
      }
      maxWidth="max-w-[480px]"
    >
      <div className="space-y-3">
        {/* Compact Status & Countdown Strip */}
        <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold text-white ${
                isRealStoreKhqr ? "bg-[#E1232E]" : "bg-[#003B5C]"
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              {isRealStoreKhqr ? "Scannable KHQR" : isMock ? "Mock Mode" : "PayWay Verified"}
            </span>
            <StatusBadge
              value={isExpired ? "EXPIRED" : normalizedStatus}
              label={formatPaymentStatus(isExpired ? "EXPIRED" : normalizedStatus)}
              size="sm"
            />
          </div>

          {remainingSeconds !== null && !isPaid && (
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-xs font-bold ${
                isExpired
                  ? "bg-red-100 text-red-700"
                  : isLowTime
                    ? "bg-amber-100 text-amber-800"
                    : "bg-slate-200/80 text-slate-700"
              }`}
            >
              <Clock className="h-3 w-3" />
              {isExpired ? "Expired" : formatCountdown(remainingSeconds)}
            </span>
          )}
        </div>

        {/* Centerpiece: Paid Confirmation OR Authentic KHQR Standee Card */}
        {isPaid ? (
          <div className="flex flex-col items-center rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-600 text-white">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <h2 className="mt-3 text-lg font-extrabold text-emerald-900">Payment Confirmed!</h2>
            <p className="mt-1 text-2xl font-black text-emerald-800">
              {formatCurrency(Number(line.amount || 0), currencyCode)}
            </p>
            {formatKhrEquivalent(Number(line.amount || 0), exchangeRateKhr, currencyCode) && (
              <p className="text-xs font-semibold text-emerald-700">
                ≈ {formatKhrEquivalent(Number(line.amount || 0), exchangeRateKhr, currencyCode)}
              </p>
            )}
            <p className="mt-2 text-xs text-emerald-700">
              Reference{" "}
              <span className="font-mono font-semibold">
                {line.referenceNumber || line.sandboxTransactionId || "CONFIRMED"}
              </span>{" "}
              verified as PAID.
            </p>
            {canCompleteSale && (
              <Button
                size="lg"
                onClick={onCompleteSale}
                disabled={checkoutLoading}
                className="mt-4 w-full bg-emerald-600 hover:bg-emerald-700"
              >
                <ShoppingCart className="mr-2 h-4 w-4" />
                {checkoutLoading ? "Completing Sale..." : "Complete Sale & Print Receipt"}
              </Button>
            )}
          </div>
        ) : (
          <div className="flex flex-col items-center rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3.5">
            {line.generatingQr ? (
              <div className="flex h-72 flex-col items-center justify-center gap-3 text-slate-500">
                <RefreshCw className="h-8 w-8 animate-spin text-[#005A8D]" />
                <p className="text-sm font-medium">Generating KHQR code...</p>
              </div>
            ) : useKhqrCard ? (
              <>
                {hasStaticFallback && !isExpired && (
                  <div className="mb-2.5 inline-flex rounded-xl border border-slate-200 bg-white p-0.5 text-[11px] font-semibold">
                    <button
                      type="button"
                      onClick={() => setUseStaticFallback(false)}
                      className={`rounded-lg px-2.5 py-1 transition ${
                        !useStaticFallback ? "bg-[#E1232E] text-white" : "text-slate-600 hover:text-ink"
                      }`}
                    >
                      Dynamic Amount
                    </button>
                    <button
                      type="button"
                      onClick={() => setUseStaticFallback(true)}
                      className={`rounded-lg px-2.5 py-1 transition ${
                        useStaticFallback ? "bg-[#E1232E] text-white" : "text-slate-600 hover:text-ink"
                      }`}
                    >
                      Original Static QR
                    </button>
                  </div>
                )}
                <KhqrCard
                  qrText={activeQrText}
                  merchantName={displayMerchantName}
                  amount={Number(line.amount || 0)}
                  currencyCode={currencyCode}
                  exchangeRateKhr={exchangeRateKhr}
                  isMock={isMock}
                  isExpired={isExpired}
                  size="md"
                  surfaceClass="bg-slate-50"
                />
              </>
            ) : useLiveOfficialQrImage ? (
              <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-2.5">
                <img
                  src={resolveQrImageSrc(line.sandboxQrImageUrl)}
                  alt="ABA PayWay Scannable KHQR Code"
                  className={`max-h-80 w-auto rounded-xl transition ${isExpired ? "opacity-30 grayscale" : ""}`}
                />
                {isExpired && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center rounded-2xl bg-white/80 p-4 text-center">
                    <p className="text-sm font-bold text-red-700">QR Code Expired</p>
                    <p className="mt-1 text-xs text-slate-600">Generate a fresh QR code to continue.</p>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex h-56 flex-col items-center justify-center gap-2 text-center text-slate-500">
                <QrCode className="h-10 w-10 text-slate-300" />
                <p className="text-sm font-medium text-slate-600">Ready to generate dynamic KHQR</p>
                <p className="text-xs text-slate-400">Tap Generate QR below to request a payment code.</p>
              </div>
            )}

            {isRealStoreKhqr && !isExpired && (
              <p className="mt-2.5 text-center text-xs text-slate-600">
                After customer pays, verify your ABA/Bakong notification then tap{" "}
                <span className="font-semibold text-emerald-700">Confirm Paid</span>.
              </p>
            )}

            {!isManualKhqr && !isRealStoreKhqr && line.sandboxTransactionId && !isExpired && (
              <div className="mt-2.5 flex items-center gap-2 text-xs text-slate-500">
                <span className="h-2 w-2 animate-pulse rounded-full bg-amber-500" />
                <span>Auto-checking payment status every 4 seconds...</span>
              </div>
            )}

            {isMock && (
              <p className="mt-2 text-center text-[11px] text-amber-800">
                Demo QR only — add your Bakong ID or ABA QR in{" "}
                <Link to="/store-settings" onClick={onClose} className="font-semibold underline hover:text-amber-950">
                  Store Settings
                </Link>{" "}
                to scan with real ABA Mobile.
              </p>
            )}
          </div>
        )}

        {/* Reference Input (Manual KHQR) OR Transaction Metadata */}
        {isManualKhqr && !isPaid ? (
          <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5">
            <label className="block">
              <span className="text-[11px] font-semibold text-slate-600">ABA / Bakong Reference (Optional)</span>
              <input
                type="text"
                value={line.referenceNumber || ""}
                onChange={(event) => onUpdateReferenceNumber?.(event.target.value)}
                placeholder="Auto-filled on confirm or enter ABA ref..."
                className="mt-1 h-9 w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-xs text-slate-900 focus:border-brownpos-500 focus:outline-none focus:ring-2 focus:ring-brownpos-200/70"
              />
            </label>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-x-3 gap-y-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs">
            <div>
              <p className="text-[11px] text-slate-400">Transaction ID</p>
              <p className="mt-0.5 truncate font-mono font-semibold text-slate-800">
                {line.sandboxTransactionId || "-"}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-400">Reference</p>
              <p className="mt-0.5 truncate font-mono text-slate-700">{line.referenceNumber || "-"}</p>
            </div>
            {line.sandboxMessage && (
              <div className="col-span-2 flex items-center justify-between border-t border-slate-100 pt-1.5 text-[11px] text-slate-500">
                <span className="truncate">{line.sandboxMessage}</span>
                <span className="ml-2 shrink-0 text-slate-400">
                  {line.sandboxLastCheckedAt ? new Date(line.sandboxLastCheckedAt).toLocaleTimeString() : ""}
                </span>
              </div>
            )}
          </div>
        )}

        {/* Action Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
          <div className="flex flex-wrap items-center gap-2">
            {!isManualKhqr && (!line.sandboxTransactionId || isExpired || normalizedStatus === "FAILED") && !isPaid && (
              <Button
                size="sm"
                onClick={onGenerateQr}
                disabled={line.generatingQr}
                className="bg-[#005A8D] hover:bg-[#004770]"
              >
                <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${line.generatingQr ? "animate-spin" : ""}`} />
                {line.sandboxTransactionId ? "Regenerate QR" : "Generate QR"}
              </Button>
            )}

            {!isManualKhqr && line.sandboxTransactionId && !isPaid && !isDirectKhqr && (
              <Button
                size="sm"
                variant="secondary"
                onClick={onCheckStatus}
                disabled={line.checkingStatus}
              >
                <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${line.checkingStatus ? "animate-spin" : ""}`} />
                {line.checkingStatus ? "Checking..." : "Check Now"}
              </Button>
            )}

            {isManualKhqr && !isPaid && (
              <Button
                size="sm"
                onClick={onConfirmManualKhqr}
                className="bg-emerald-600 hover:bg-emerald-700"
              >
                <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
                Confirm Paid
              </Button>
            )}

            {(isMock || isDirectKhqr) && line.sandboxTransactionId && !isPaid && (
              <Button
                size="sm"
                onClick={onSimulateMockPaid}
                disabled={line.simulatingPaid}
                className="bg-emerald-600 hover:bg-emerald-700"
              >
                {isDirectKhqr ? (
                  <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
                ) : (
                  <Sparkles className="mr-1.5 h-3.5 w-3.5" />
                )}
                {line.simulatingPaid ? "Confirming..." : isDirectKhqr ? "Confirm Paid" : "Simulate Paid"}
              </Button>
            )}

            {line.sandboxQrText && (
              <Button size="sm" variant="ghost" onClick={handleCopyQrText}>
                <Copy className="mr-1.5 h-3.5 w-3.5" />
                {copiedQr ? "Copied" : "Copy"}
              </Button>
            )}
          </div>

          <Button size="sm" variant="secondary" onClick={onClose}>
            {isPaid ? "Done" : "Close"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export default AbaQrPaymentModal;
