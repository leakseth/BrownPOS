import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, Clock, Coffee, HandCoins, QrCode, ShieldCheck, ShoppingBag } from "lucide-react";
import { useStoreSettings } from "../context/StoreSettingsContext";
import KhqrCard from "../components/pos/KhqrCard";
import { readCustomerDisplayState, subscribeCustomerDisplay } from "../utils/customerDisplayChannel";
import { formatCurrency, formatKhrEquivalent } from "../utils/format";
import { formatOrderType, formatQueueNumber } from "../utils/formatters";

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

function CustomerDisplayPage() {
  const { settings } = useStoreSettings();
  const [displayState, setDisplayState] = useState(() => readCustomerDisplayState() || { mode: "IDLE" });
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const unsubscribe = subscribeCustomerDisplay((nextState) => {
      setDisplayState(nextState || { mode: "IDLE" });
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  // Return from COMPLETED screen back to IDLE after 10 seconds
  useEffect(() => {
    if (displayState?.mode !== "COMPLETED") {
      return undefined;
    }
    const timer = window.setTimeout(() => {
      setDisplayState((prev) => (prev?.mode === "COMPLETED" ? { mode: "IDLE" } : prev));
    }, 10000);
    return () => window.clearTimeout(timer);
  }, [displayState?.mode, displayState?.updatedAt]);

  const shopName = displayState?.shopName || settings?.shopName || "BrownPOS Cafe";
  const currencyCode = displayState?.currencyCode || settings?.currency || "USD";
  const exchangeRateKhr = displayState?.exchangeRateKhr || settings?.exchangeRateKhr || 4100;

  const mode = displayState?.mode || "IDLE";
  const items = displayState?.items || [];
  const totalAmount = Number(displayState?.totalAmount || 0);
  const totalKhr = formatKhrEquivalent(totalAmount, exchangeRateKhr, currencyCode);

  const abaQr = displayState?.abaQr || null;
  const qrRemainingSeconds = useMemo(() => {
    if (!abaQr?.expiresAt) {
      return null;
    }
    const expMs = new Date(abaQr.expiresAt).getTime();
    if (!Number.isFinite(expMs)) {
      return null;
    }
    return Math.max(0, Math.floor((expMs - nowMs) / 1000));
  }, [abaQr?.expiresAt, nowMs]);

  const currentClock = new Date(nowMs).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit"
  });

  return (
    <div className="flex min-h-screen flex-col bg-[#f8f5f0] text-ink">
      {/* Top Cafe Header Bar */}
      <header className="flex items-center justify-between border-b border-brownpos-200/80 bg-ink px-6 py-4 text-white">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brownpos-600/30 ring-1 ring-brownpos-300/40">
            <HandCoins className="h-5 w-5 text-brownpos-300" />
          </div>
          <div>
            <h1 className="text-lg font-extrabold tracking-tight">{shopName}</h1>
            <p className="text-xs text-slate-300">Customer Counter Display</p>
          </div>
        </div>

        <div className="flex items-center gap-4 text-right">
          {currencyCode === "USD" && Number(exchangeRateKhr) > 0 && (
            <div className="hidden rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs sm:block">
              <span className="text-slate-300">Exchange Rate: </span>
              <span className="font-bold text-brownpos-200">
                $1 = {Number(exchangeRateKhr).toLocaleString()} ៛
              </span>
            </div>
          )}
          <div className="font-mono text-lg font-bold text-white">{currentClock}</div>
        </div>
      </header>

      {/* Main Counter Content */}
      <main className="flex flex-1 flex-col p-6 lg:p-8">
        {mode === "IDLE" && (
          <div className="mx-auto flex max-w-2xl flex-1 flex-col items-center justify-center text-center">
            <div className="flex h-20 w-20 items-center justify-center rounded-3xl border border-brownpos-200 bg-white text-brownpos-700">
              <Coffee className="h-10 w-10" />
            </div>
            <h2 className="mt-6 text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
              Welcome to {shopName}
            </h2>
            <p className="mt-3 text-base text-slate-600">
              Your order items, live totals, and KHQR payment code will appear here automatically.
            </p>
            <div className="mt-8 inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-4 py-1.5 text-xs font-semibold text-emerald-700">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              Connected to POS Counter
            </div>
          </div>
        )}

        {mode === "COMPLETED" && (
          <div className="mx-auto flex max-w-2xl flex-1 flex-col items-center justify-center text-center">
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-emerald-600 text-white">
              <CheckCircle2 className="h-11 w-11" />
            </div>
            <h2 className="mt-5 text-3xl font-extrabold text-emerald-900">Thank You!</h2>
            <p className="mt-1 text-base text-slate-600">Your payment has been confirmed.</p>

            {displayState?.completedSale?.queueNumber && (
              <div className="mt-6 rounded-2xl border border-brownpos-200 bg-white px-10 py-6">
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-slate-500">
                  Your Queue Number
                </p>
                <p className="mt-1 text-6xl font-black tracking-wider text-ink">
                  {formatQueueNumber(displayState.completedSale.queueNumber)}
                </p>
                <p className="mt-2 text-sm font-semibold text-brownpos-700">
                  {formatOrderType(displayState.completedSale.orderType)}
                  {displayState.completedSale.tableNumber
                    ? ` · Table ${displayState.completedSale.tableNumber}`
                    : ""}
                </p>
              </div>
            )}

            <div className="mt-6 grid w-full max-w-md grid-cols-2 gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-sm">
              <div className="text-left">
                <p className="text-xs text-slate-500">Total Paid</p>
                <p className="mt-0.5 text-lg font-extrabold text-ink">
                  {formatCurrency(displayState?.completedSale?.paidAmount || 0, currencyCode)}
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs text-slate-500">Change Due</p>
                <p className="mt-0.5 text-lg font-extrabold text-emerald-700">
                  {formatCurrency(displayState?.completedSale?.changeAmount || 0, currencyCode)}
                </p>
                {Number(displayState?.completedSale?.changeAmount || 0) > 0 &&
                  formatKhrEquivalent(displayState.completedSale.changeAmount, exchangeRateKhr, currencyCode) && (
                    <p className="text-xs font-semibold text-slate-500">
                      ≈ {formatKhrEquivalent(displayState.completedSale.changeAmount, exchangeRateKhr, currencyCode)}
                    </p>
                  )}
              </div>
            </div>
          </div>
        )}

        {(mode === "ORDERING" || mode === "ABA_QR") && (
          <div className={`mx-auto grid w-full max-w-6xl flex-1 gap-6 ${mode === "ABA_QR" ? "lg:grid-cols-[1.1fr_1fr]" : "lg:grid-cols-[1.45fr_1fr]"}`}>
            {/* Left: Live Cart Items */}
            <section className="flex flex-col rounded-2xl border border-brownpos-200/80 bg-white p-6">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brownpos-50 text-brownpos-700">
                    <ShoppingBag className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-extrabold text-ink">Your Order</h2>
                    <p className="text-xs text-slate-500">
                      {formatOrderType(displayState?.orderType)}
                      {displayState?.tableNumber ? ` · Table ${displayState.tableNumber}` : ""}
                    </p>
                  </div>
                </div>
                <span className="rounded-full bg-brownpos-50 px-3 py-1 text-xs font-bold text-brownpos-800">
                  {items.reduce((sum, i) => sum + Number(i.quantity || 0), 0)} items
                </span>
              </div>

              <div className="mt-4 flex-1 space-y-2.5 overflow-y-auto pr-1">
                {items.map((item, idx) => (
                  <div
                    key={item.lineKey || `${item.productId}-${idx}`}
                    className="flex items-start justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 px-4 py-3"
                  >
                    <div className="flex items-start gap-3">
                      <span className="flex h-7 min-w-[1.75rem] items-center justify-center rounded-lg bg-ink px-1.5 text-xs font-extrabold text-white">
                        {item.quantity}x
                      </span>
                      <div>
                        <p className="text-base font-bold text-slate-900">{item.name}</p>
                        {item.modifiersSummary && (
                          <p className="mt-0.5 text-xs font-semibold text-brownpos-700">
                            {item.modifiersSummary}
                          </p>
                        )}
                        {item.itemNote && (
                          <p className="mt-0.5 text-xs italic text-amber-700">Note: {item.itemNote}</p>
                        )}
                      </div>
                    </div>
                    <span className="shrink-0 text-base font-extrabold text-ink">
                      {formatCurrency(Number(item.price || 0) * Number(item.quantity || 1), currencyCode)}
                    </span>
                  </div>
                ))}
              </div>
            </section>

            {/* Right: Totals OR Large Scannable ABA KHQR */}
            {mode === "ABA_QR" && abaQr ? (
              <section className="flex flex-col items-center justify-between rounded-2xl border border-slate-200 bg-slate-50/70 p-6 text-center">
                <div className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-2.5">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#003B5C]">
                    <ShieldCheck className="h-4 w-4 text-[#E1232E]" />
                    Scan to Pay · KHQR
                  </span>
                  {qrRemainingSeconds !== null && abaQr.status !== "PAID" && (
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-xs font-bold ${
                        qrRemainingSeconds === 0
                          ? "bg-red-100 text-red-700"
                          : qrRemainingSeconds <= 60
                            ? "bg-amber-100 text-amber-800"
                            : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      <Clock className="h-3.5 w-3.5" />
                      {qrRemainingSeconds === 0 ? "Expired" : formatCountdown(qrRemainingSeconds)}
                    </span>
                  )}
                </div>

                <div className="my-5 flex w-full flex-1 flex-col items-center justify-center">
                  {String(abaQr.status || "").toUpperCase() === "PAID" ? (
                    <div className="flex flex-col items-center">
                      <div className="flex h-20 w-20 items-center justify-center rounded-full bg-emerald-600 text-white">
                        <CheckCircle2 className="h-11 w-11" />
                      </div>
                      <p className="mt-3 text-xl font-extrabold text-emerald-800">Payment Received!</p>
                    </div>
                  ) : !["mock", "khqr_direct", "khqr_manual"].includes(String(abaQr.mode || "").toLowerCase()) && abaQr.qrImageUrl ? (
                    <div className="rounded-2xl border border-slate-200 bg-white p-3">
                      <img
                        src={resolveQrImageSrc(abaQr.qrImageUrl)}
                        alt="ABA PayWay KHQR Code"
                        className="max-h-96 w-auto rounded-lg"
                      />
                    </div>
                  ) : abaQr.qrText ? (
                    <KhqrCard
                      qrText={abaQr.qrText}
                      merchantName={abaQr.merchantName || shopName}
                      amount={Number(abaQr.amount || totalAmount)}
                      currencyCode={currencyCode}
                      exchangeRateKhr={exchangeRateKhr}
                      isMock={String(abaQr.mode || "").toLowerCase() === "mock"}
                      isExpired={qrRemainingSeconds !== null && qrRemainingSeconds === 0}
                      size="lg"
                      surfaceClass="bg-slate-50"
                    />
                  ) : abaQr.qrImageUrl ? (
                    <div className="rounded-2xl border border-slate-200 bg-white p-3">
                      <img
                        src={resolveQrImageSrc(abaQr.qrImageUrl)}
                        alt="ABA PayWay KHQR Code"
                        className="max-h-80 w-auto rounded-lg"
                      />
                    </div>
                  ) : (
                    <div className="flex h-56 w-56 flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white text-slate-400">
                      <QrCode className="h-12 w-12" />
                      <p className="mt-2 text-xs font-medium">Generating QR code...</p>
                    </div>
                  )}
                </div>

                <p className="text-xs font-medium text-slate-500">
                  Open ABA Mobile, Bakong, or any KHQR banking app and scan the code above.
                </p>
              </section>
            ) : (
              <section className="flex flex-col justify-between rounded-2xl border border-brownpos-200/80 bg-white p-6">
                <div className="space-y-3 text-base">
                  <h3 className="border-b border-slate-100 pb-3 text-base font-extrabold text-ink">
                    Order Summary
                  </h3>
                  <div className="flex justify-between text-slate-600">
                    <span>Subtotal</span>
                    <span className="font-semibold text-slate-900">
                      {formatCurrency(displayState?.subtotalAmount || 0, currencyCode)}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Tax</span>
                    <span className="font-semibold text-slate-900">
                      {formatCurrency(displayState?.taxAmount || 0, currencyCode)}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Discount</span>
                    <span className="font-semibold text-slate-900">
                      -{formatCurrency(displayState?.discountValue || 0, currencyCode)}
                    </span>
                  </div>
                </div>

                <div className="mt-6 rounded-2xl bg-ink p-6 text-white">
                  <p className="text-xs font-bold uppercase tracking-[0.2em] text-brownpos-300">
                    Total Due
                  </p>
                  <p className="mt-2 text-4xl font-black tracking-tight sm:text-5xl">
                    {formatCurrency(totalAmount, currencyCode)}
                  </p>
                  {totalKhr && (
                    <p className="mt-2 text-lg font-bold text-brownpos-200">≈ {totalKhr}</p>
                  )}
                </div>
              </section>
            )}
          </div>
        )}
      </main>
    </div>
  );
}

export default CustomerDisplayPage;
