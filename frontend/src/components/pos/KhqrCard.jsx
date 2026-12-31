import { useEffect, useMemo, useState } from "react";
import QRCode from "qrcode";
import { QrCode, RefreshCw } from "lucide-react";
import { formatCurrency, formatKhrEquivalent } from "../../utils/format";
import { parseKhqrDetails } from "../../utils/khqr";

function formatKhqrAmountNumber(amount, currencyCode) {
  const num = Number(amount || 0);
  if (!Number.isFinite(num)) {
    return "0.00";
  }
  const normalized = String(currencyCode || "USD").toUpperCase();
  if (normalized === "KHR") {
    return Math.round(num).toLocaleString("en-US");
  }
  return num.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

function KhqrCard({
  qrText = "",
  merchantName = "BrownPOS Cafe",
  amount = 0,
  currencyCode = "USD",
  exchangeRateKhr = 4100,
  isMock = false,
  isExpired = false,
  size = "md",
  surfaceClass = "bg-slate-50"
}) {
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [qrError, setQrError] = useState(false);

  // Sync displayed currency & amount with what is actually encoded in the KHQR payload
  // (e.g. if the store uploaded a KHR 116 bank QR while store prices are in USD)
  const parsedQr = useMemo(() => {
    try {
      return qrText ? parseKhqrDetails(qrText) : null;
    } catch {
      return null;
    }
  }, [qrText]);

  const inputCurrency = String(currencyCode || "USD").toUpperCase();
  const displayCurrency = parsedQr?.currencyCode || inputCurrency;
  const isKhr = displayCurrency === "KHR";

  const displayAmount = useMemo(() => {
    if (parsedQr?.amount && parsedQr.amount > 0) {
      return parsedQr.amount;
    }
    const rawNum = Number(amount || 0);
    const rate = Number(exchangeRateKhr || 4100);
    if (inputCurrency === "USD" && displayCurrency === "KHR" && rate > 0) {
      return Math.round(rawNum * rate);
    }
    if (inputCurrency === "KHR" && displayCurrency === "USD" && rate > 0) {
      return Number((rawNum / rate).toFixed(2));
    }
    return rawNum;
  }, [parsedQr?.amount, amount, inputCurrency, displayCurrency, exchangeRateKhr]);

  const formattedAmount = formatKhqrAmountNumber(displayAmount, displayCurrency);
  const secondaryEquivalent = useMemo(() => {
    if (!isKhr) {
      return formatKhrEquivalent(Number(displayAmount || 0), exchangeRateKhr, "USD");
    }
    const rate = Number(exchangeRateKhr || 4100);
    if (rate > 0 && Number(displayAmount || 0) > 0) {
      const usdVal = inputCurrency === "USD" && Number(amount || 0) > 0
        ? Number(amount)
        : Number(displayAmount) / rate;
      return formatCurrency(usdVal, "USD");
    }
    return "";
  }, [isKhr, displayAmount, exchangeRateKhr, inputCurrency, amount]);

  const isLarge = size === "lg";

  useEffect(() => {
    let active = true;
    const payload = String(qrText || "").trim();

    if (!payload) {
      setQrDataUrl("");
      setQrError(false);
      return undefined;
    }

    QRCode.toDataURL(payload, {
      errorCorrectionLevel: "H",
      type: "image/png",
      margin: 1,
      width: isLarge ? 480 : 420,
      color: {
        dark: "#111827",
        light: "#FFFFFF"
      }
    })
      .then((url) => {
        if (active) {
          setQrDataUrl(url);
          setQrError(false);
        }
      })
      .catch(() => {
        if (active) {
          setQrDataUrl("");
          setQrError(true);
        }
      });

    return () => {
      active = false;
    };
  }, [qrText, isLarge]);

  return (
    <div
      className={`w-full overflow-hidden rounded-2xl border border-slate-200 bg-white text-left ${
        isLarge ? "max-w-[332px]" : "max-w-[288px]"
      }`}
    >
      {/* Signature Cambodia KHQR Red Header with diagonal corner notch */}
      <div className={`relative flex items-center justify-center bg-[#E1232E] ${isLarge ? "h-12" : "h-11"}`}>
        <div className="flex items-center gap-1 select-none" aria-label="KHQR">
          <span
            className={`font-black tracking-[0.14em] text-white ${
              isLarge ? "text-xl" : "text-lg"
            }`}
          >
            KHQR
          </span>
        </div>

        {/* Iconic bottom-right diagonal white triangle notch */}
        <svg
          className="pointer-events-none absolute bottom-0 right-0 h-5 w-5"
          viewBox="0 0 20 20"
          aria-hidden="true"
        >
          <polygon points="20,0 20,20 0,20" fill="#FFFFFF" />
        </svg>
      </div>

      {/* Merchant Name & Amount */}
      <div className={isLarge ? "px-6 pt-4 pb-3.5" : "px-5 pt-3.5 pb-3"}>
        <p className="truncate text-[11px] font-bold uppercase tracking-[0.12em] text-slate-500">
          {String(merchantName || "BrownPOS Cafe").trim()}
        </p>

        <div className="mt-1 flex items-baseline gap-1.5">
          {!isKhr && (
            <span className={`font-extrabold text-slate-900 ${isLarge ? "text-xl" : "text-lg"}`}>
              $
            </span>
          )}
          <span
            className={`font-black tracking-tight text-slate-950 ${
              isLarge ? "text-3xl" : "text-2xl"
            }`}
          >
            {formattedAmount}
          </span>
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
            {displayCurrency}
          </span>
        </div>

        {secondaryEquivalent && (
          <p className="mt-0.5 text-xs font-semibold text-slate-400">
            ≈ {secondaryEquivalent}
          </p>
        )}
      </div>

      {/* Dashed ticket divider with subtle side notches */}
      <div className="relative flex items-center">
        <span
          aria-hidden="true"
          className={`-ml-2.5 h-5 w-5 shrink-0 rounded-full border border-slate-200 ${surfaceClass}`}
        />
        <div className="mx-1 w-full border-t border-dashed border-slate-300" />
        <span
          aria-hidden="true"
          className={`-mr-2.5 h-5 w-5 shrink-0 rounded-full border border-slate-200 ${surfaceClass}`}
        />
      </div>

      {/* High-density scannable QR matrix + centered currency emblem */}
      <div className={`flex flex-col items-center justify-center ${isLarge ? "px-6 py-5" : "px-5 py-3.5"}`}>
        <div className="relative flex items-center justify-center">
          {qrDataUrl ? (
            <>
              <img
                src={qrDataUrl}
                alt={`KHQR code for ${merchantName} — ${formattedAmount} ${displayCurrency}`}
                className={`block rounded-md transition ${
                  isLarge ? "h-60 w-60" : "h-48 w-48"
                } ${isExpired ? "opacity-25 grayscale" : ""}`}
                style={{ imageRendering: "pixelated" }}
              />

              {/* Centered KHQR Currency Emblem (safe at EC Level H) */}
              {!isExpired && (
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute flex items-center justify-center rounded-full border-[4px] border-white ${
                    isLarge ? "h-12 w-12" : "h-10 w-10"
                  } ${isKhr ? "bg-[#E1232E]" : "bg-[#111827]"}`}
                >
                  <span
                    className={`font-black leading-none text-white ${
                      isLarge ? "text-xl" : "text-lg"
                    }`}
                  >
                    {isKhr ? "៛" : "$"}
                  </span>
                </div>
              )}

              {isExpired && (
                <div className="absolute inset-0 flex flex-col items-center justify-center rounded-xl bg-white/80 p-3 text-center">
                  <p className="text-sm font-extrabold text-red-700">QR Code Expired</p>
                  <p className="mt-0.5 text-[11px] font-medium text-slate-600">
                    Tap Regenerate QR to continue
                  </p>
                </div>
              )}
            </>
          ) : qrError ? (
            <div
              className={`flex flex-col items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 text-center text-slate-400 ${
                isLarge ? "h-60 w-60" : "h-52 w-52"
              }`}
            >
              <QrCode className="h-10 w-10" />
              <p className="px-3 text-xs font-medium text-slate-500">Unable to render QR matrix</p>
            </div>
          ) : (
            <div
              className={`flex flex-col items-center justify-center gap-2 rounded-xl bg-slate-50 text-slate-400 ${
                isLarge ? "h-60 w-60" : "h-52 w-52"
              }`}
            >
              <RefreshCw className="h-6 w-6 animate-spin text-[#005A8D]" />
              <p className="text-xs font-medium text-slate-500">Rendering QR...</p>
            </div>
          )}
        </div>
      </div>

      {/* Footer ABA PayWay branding bar */}
      <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/80 px-4 py-2.5">
        <div className="flex items-center gap-1.5">
          <span className="inline-flex items-center rounded bg-[#003B5C] px-1.5 py-0.5 text-[10px] font-black tracking-wider text-white">
            ABA
          </span>
          <span className="text-[11px] font-bold tracking-tight text-[#003B5C]">
            Pay<span className="text-[#E1232E]">Way</span>
          </span>
        </div>

        <span
          className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
            isMock
              ? "border border-amber-200 bg-amber-50 text-amber-700"
              : "border border-slate-200 bg-white text-slate-500"
          }`}
        >
          {isMock ? "Mock Test" : "KHQR"}
        </span>
      </div>
    </div>
  );
}

export default KhqrCard;
