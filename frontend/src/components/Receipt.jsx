import { useState } from "react";
import { Printer } from "lucide-react";
import Button from "./Button";
import { formatDateTime, formatKhrEquivalent } from "../utils/format";
import {
  formatOrderType,
  formatPaymentMethod,
  formatPaymentStatus,
  formatQueueNumber,
  formatSaleStatus
} from "../utils/formatters";

function formatCurrencyWithCode(value, currencyCode = "USD") {
  const amount = Number(value || 0);
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currencyCode || "USD"
  }).format(amount);
}

function Receipt({ sale, storeSettings, onClose }) {
  const [printFormat, setPrintFormat] = useState("thermal");

  if (!sale) {
    return null;
  }

  const shopName = storeSettings?.shopName || "BrownPOS";
  const shopPhone = storeSettings?.phone || "-";
  const shopAddress = storeSettings?.address || "-";
  const footerText = storeSettings?.receiptFooterMessage || "Thank you for your purchase!";
  const currencyCode = storeSettings?.currency || "USD";
  const exchangeRateKhr = storeSettings?.exchangeRateKhr || 4100;
  const totalKhr = formatKhrEquivalent(sale.total, exchangeRateKhr, currencyCode);
  const changeKhr =
    Number(sale.changeAmount || 0) > 0
      ? formatKhrEquivalent(sale.changeAmount, exchangeRateKhr, currencyCode)
      : "";
  const queueLabel = formatQueueNumber(sale.queueNumber);
  const orderTypeLabel = formatOrderType(sale.orderType);

  const paymentRows = sale.paymentTransactions || [];

  const onPrint = () => {
    window.print();
  };

  const resolveAbaMode = (payment) => {
    if (String(payment?.paymentMethod || "").toUpperCase() !== "ABA_QR") {
      return null;
    }
    return payment?.externalTransactionId ? "Dynamic QR" : "Manual";
  };

  const isThermal = printFormat === "thermal";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[1px]">
      <style>{`
        @media print {
          ${isThermal ? "@page { size: 80mm auto; margin: 2mm; }" : "@page { margin: 12mm; }"}
          body * {
            visibility: hidden;
          }
          #receipt-print-area, #receipt-print-area * {
            visibility: visible;
          }
          #receipt-print-area {
            position: absolute;
            left: 0;
            top: 0;
            width: ${isThermal ? "76mm" : "100%"};
            max-width: ${isThermal ? "76mm" : "100%"};
            border: none !important;
            border-radius: 0 !important;
            box-shadow: none !important;
          }
          .no-print {
            display: none !important;
          }
        }
      `}</style>

      <div
        className={`max-h-[95vh] w-full overflow-y-auto rounded-2xl border border-slate-200 bg-white ${
          isThermal ? "max-w-md" : "max-w-2xl"
        }`}
      >
        <div className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3.5">
          <div>
            <h3 className="text-base font-bold text-ink">Receipt Preview</h3>
            <p className="text-xs text-slate-500">Order {sale.orderNumber}</p>
          </div>
          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-0.5 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setPrintFormat("thermal")}
              className={`rounded-lg px-2.5 py-1 transition ${
                isThermal ? "bg-white text-brownpos-800" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              80mm Thermal
            </button>
            <button
              type="button"
              onClick={() => setPrintFormat("standard")}
              className={`rounded-lg px-2.5 py-1 transition ${
                !isThermal ? "bg-white text-brownpos-800" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Standard
            </button>
          </div>
        </div>

        {isThermal ? (
          <div
            id="receipt-print-area"
            className="mx-auto w-full max-w-[330px] bg-white px-4 py-5 font-mono text-[12px] leading-relaxed text-slate-900"
          >
            <div className="text-center">
              <p className="text-base font-extrabold tracking-tight">{shopName}</p>
              {shopPhone && shopPhone !== "-" && <p className="text-[11px] text-slate-700">{shopPhone}</p>}
              {shopAddress && shopAddress !== "-" && (
                <p className="text-[11px] text-slate-700">{shopAddress}</p>
              )}
              {sale.offlinePending && (
                <p className="mt-1 inline-block rounded border border-amber-400 bg-amber-50 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-800">
                  Offline Receipt · Pending Sync
                </p>
              )}
            </div>

            {(queueLabel || orderTypeLabel) && (
              <div className="my-3 border-y border-dashed border-slate-400 py-2 text-center">
                {queueLabel && (
                  <p className="text-2xl font-black tracking-wider text-slate-900">
                    QUEUE {queueLabel}
                  </p>
                )}
                <p className="text-[11px] font-bold uppercase tracking-widest text-slate-700">
                  {orderTypeLabel}
                  {sale.tableNumber ? ` · TABLE ${sale.tableNumber}` : ""}
                </p>
              </div>
            )}

            <div className="space-y-0.5 text-[11px]">
              <p className="flex justify-between">
                <span>Order:</span>
                <span className="font-semibold">{sale.orderNumber}</span>
              </p>
              <p className="flex justify-between">
                <span>Date:</span>
                <span>{formatDateTime(sale.saleDate)}</span>
              </p>
              <p className="flex justify-between">
                <span>Cashier:</span>
                <span>{sale.cashierName || "-"}</span>
              </p>
              <p className="flex justify-between">
                <span>Customer:</span>
                <span>{sale.customerName || "Walk-in"}</span>
              </p>
              {sale.status && String(sale.status).toUpperCase() !== "COMPLETED" && (
                <p className="flex justify-between font-bold">
                  <span>Status:</span>
                  <span>{formatSaleStatus(sale.status)}</span>
                </p>
              )}
            </div>

            <div className="my-2.5 border-t border-dashed border-slate-400 pt-2">
              <div className="mb-1 flex justify-between text-[11px] font-bold uppercase">
                <span>Item</span>
                <span>Amt</span>
              </div>
              <div className="space-y-1.5">
                {(sale.items || []).map((item) => (
                  <div key={item.id || `${item.productId}-${item.productName}`}>
                    <div className="flex justify-between gap-2">
                      <span className="font-semibold">
                        {item.quantity}x {item.productName}
                      </span>
                      <span className="shrink-0">
                        {formatCurrencyWithCode(item.lineTotal, currencyCode)}
                      </span>
                    </div>
                    {item.modifiersSummary && (
                      <p className="pl-3 text-[11px] text-slate-700">+ {item.modifiersSummary}</p>
                    )}
                    {item.itemNote && (
                      <p className="pl-3 text-[11px] italic text-slate-700">↳ {item.itemNote}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {sale.note && (
              <div className="my-2 border-t border-dashed border-slate-300 pt-1.5 text-[11px]">
                <span className="font-bold">Note:</span> {sale.note}
              </div>
            )}

            <div className="my-2.5 space-y-0.5 border-t border-dashed border-slate-400 pt-2 text-[11px]">
              <p className="flex justify-between">
                <span>Subtotal</span>
                <span>{formatCurrencyWithCode(sale.subtotal, currencyCode)}</span>
              </p>
              {Number(sale.tax || 0) > 0 && (
                <p className="flex justify-between">
                  <span>Tax</span>
                  <span>{formatCurrencyWithCode(sale.tax, currencyCode)}</span>
                </p>
              )}
              {Number(sale.discount || 0) > 0 && (
                <p className="flex justify-between">
                  <span>Discount</span>
                  <span>-{formatCurrencyWithCode(sale.discount, currencyCode)}</span>
                </p>
              )}
              <p className="mt-1 flex justify-between border-t border-slate-900 pt-1.5 text-sm font-black">
                <span>TOTAL</span>
                <span>{formatCurrencyWithCode(sale.total, currencyCode)}</span>
              </p>
              {totalKhr && (
                <p className="flex justify-between text-[11px] font-bold">
                  <span>TOTAL (KHR)</span>
                  <span>{totalKhr}</span>
                </p>
              )}
              <p className="flex justify-between pt-1">
                <span>Paid</span>
                <span>{formatCurrencyWithCode(sale.paidAmount, currencyCode)}</span>
              </p>
              <p className="flex justify-between font-bold">
                <span>Change</span>
                <span>
                  {formatCurrencyWithCode(sale.changeAmount, currencyCode)}
                  {changeKhr ? ` (${changeKhr})` : ""}
                </span>
              </p>
              {Number(sale.refundedTotal || 0) > 0 && (
                <p className="flex justify-between font-bold">
                  <span>Refunded</span>
                  <span>{formatCurrencyWithCode(sale.refundedTotal, currencyCode)}</span>
                </p>
              )}
            </div>

            <div className="my-2.5 border-t border-dashed border-slate-400 pt-2 text-[11px]">
              <p className="mb-1 font-bold uppercase">Payment</p>
              {paymentRows.map((payment) => (
                <div key={payment.id || `${payment.paymentMethod}-${payment.amount}`} className="mb-1">
                  <p className="flex justify-between">
                    <span>
                      {formatPaymentMethod(payment.paymentMethod)}
                      {resolveAbaMode(payment) ? ` (${resolveAbaMode(payment)})` : ""}
                    </span>
                    <span>{formatCurrencyWithCode(payment.amount, currencyCode)}</span>
                  </p>
                  {(payment.referenceNumber || payment.transactionReference) && (
                    <p className="text-[10px] text-slate-700">
                      Ref: {payment.referenceNumber || payment.transactionReference}
                    </p>
                  )}
                </div>
              ))}
              {paymentRows.length === 0 && (
                <p className="flex justify-between">
                  <span>{formatPaymentMethod(sale.paymentMethod)}</span>
                  <span>{formatCurrencyWithCode(sale.total, currencyCode)}</span>
                </p>
              )}
            </div>

            <div className="mt-3 border-t border-dashed border-slate-400 pt-2.5 text-center text-[11px]">
              <p>{footerText}</p>
              {totalKhr && (
                <p className="mt-1 text-[10px] text-slate-600">
                  Rate: 1 USD = {Number(exchangeRateKhr).toLocaleString()} ៛
                </p>
              )}
            </div>
          </div>
        ) : (
          <div id="receipt-print-area" className="space-y-4 p-5 text-sm">
            <div className="text-center">
              <p className="text-lg font-bold text-ink">{shopName}</p>
              <p className="text-xs text-slate-600">{shopPhone}</p>
              <p className="text-xs text-slate-600">{shopAddress}</p>
              {(queueLabel || orderTypeLabel) && (
                <div className="mt-2 inline-flex items-center gap-2 rounded-full bg-brownpos-50 px-3 py-1 text-xs font-bold text-brownpos-800">
                  {queueLabel && <span>Queue {queueLabel}</span>}
                  <span>·</span>
                  <span>
                    {orderTypeLabel}
                    {sale.tableNumber ? ` (Table ${sale.tableNumber})` : ""}
                  </span>
                </div>
              )}
            </div>

            <div className="grid gap-1 rounded-xl bg-slate-50 p-3 text-xs text-slate-700 md:grid-cols-2">
              <p>
                <span className="font-semibold">Order:</span> {sale.orderNumber}
              </p>
              <p>
                <span className="font-semibold">Date:</span> {formatDateTime(sale.saleDate)}
              </p>
              <p>
                <span className="font-semibold">Cashier:</span> {sale.cashierName || "-"}
              </p>
              <p>
                <span className="font-semibold">Customer:</span> {sale.customerName || "Walk-in Customer"}
              </p>
              <p>
                <span className="font-semibold">Status:</span> {formatSaleStatus(sale.status)}
              </p>
            </div>

            <div className="overflow-hidden rounded-xl border border-slate-200">
              <table className="w-full text-xs">
                <thead className="bg-[#f6f1ea] uppercase text-slate-600">
                  <tr>
                    <th className="px-3 py-2 text-left">Item</th>
                    <th className="px-3 py-2 text-right">Qty</th>
                    <th className="px-3 py-2 text-right">Unit</th>
                    <th className="px-3 py-2 text-right">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {(sale.items || []).map((item) => (
                    <tr key={item.id || `${item.productId}-${item.productName}`} className="border-t border-slate-100">
                      <td className="px-3 py-2">
                        <p className="font-medium text-slate-800">{item.productName}</p>
                        {item.modifiersSummary && (
                          <p className="text-[11px] font-medium text-brownpos-700">{item.modifiersSummary}</p>
                        )}
                        {item.itemNote && (
                          <p className="text-[11px] italic text-amber-700">Note: {item.itemNote}</p>
                        )}
                      </td>
                      <td className="px-3 py-2 text-right">{item.quantity}</td>
                      <td className="px-3 py-2 text-right">{formatCurrencyWithCode(item.price, currencyCode)}</td>
                      <td className="px-3 py-2 text-right">{formatCurrencyWithCode(item.lineTotal, currencyCode)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {sale.note && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
                <span className="font-semibold">Order Note:</span> {sale.note}
              </div>
            )}

            <div className="space-y-1 rounded-xl bg-slate-50 p-3 text-xs">
              <p className="flex justify-between">
                <span>Subtotal</span>
                <span>{formatCurrencyWithCode(sale.subtotal, currencyCode)}</span>
              </p>
              <p className="flex justify-between">
                <span>Tax</span>
                <span>{formatCurrencyWithCode(sale.tax, currencyCode)}</span>
              </p>
              <p className="flex justify-between">
                <span>Discount</span>
                <span>{formatCurrencyWithCode(sale.discount, currencyCode)}</span>
              </p>
              <p className="flex justify-between border-t border-slate-200 pt-2 text-sm font-semibold text-ink">
                <span>Total</span>
                <span>{formatCurrencyWithCode(sale.total, currencyCode)}</span>
              </p>
              {totalKhr && (
                <p className="flex justify-between text-[11px] text-slate-600">
                  <span>Total (KHR @ {Number(exchangeRateKhr).toLocaleString()} ៛)</span>
                  <span className="font-semibold text-slate-800">{totalKhr}</span>
                </p>
              )}
              <p className="flex justify-between">
                <span>Total Paid</span>
                <span>{formatCurrencyWithCode(sale.paidAmount, currencyCode)}</span>
              </p>
              <p className="flex justify-between">
                <span>Change</span>
                <span>
                  {formatCurrencyWithCode(sale.changeAmount, currencyCode)}
                  {changeKhr ? ` (${changeKhr})` : ""}
                </span>
              </p>
              {Number(sale.refundedTotal || 0) > 0 && (
                <p className="flex justify-between">
                  <span>Refunded Total</span>
                  <span>{formatCurrencyWithCode(sale.refundedTotal, currencyCode)}</span>
                </p>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 p-3 text-xs">
              <p className="mb-2 font-semibold text-slate-700">Payment Methods</p>
              <div className="space-y-1">
                {paymentRows.map((payment) => (
                  <div key={payment.id || `${payment.paymentMethod}-${payment.amount}`} className="rounded-lg border border-slate-100 p-2">
                    <p className="flex justify-between">
                      <span>{formatPaymentMethod(payment.paymentMethod)}</span>
                      <span>{formatCurrencyWithCode(payment.amount, currencyCode)}</span>
                    </p>
                    {resolveAbaMode(payment) && (
                      <p className="mt-1 text-[11px] text-slate-600">
                        ABA Mode: {resolveAbaMode(payment)}
                      </p>
                    )}
                    <p className="mt-1 text-[11px] text-slate-600">
                      Provider: {payment.provider || "-"}
                    </p>
                    <p className="text-[11px] text-slate-600">
                      Reference: {payment.referenceNumber || payment.transactionReference || "-"}
                    </p>
                    {payment.externalTransactionId && (
                      <p className="text-[11px] text-slate-600">
                        External Transaction ID: {payment.externalTransactionId}
                      </p>
                    )}
                    <p className="text-[11px] text-slate-600">
                      Status: {formatPaymentStatus(payment.paymentStatus || payment.status)}
                    </p>
                  </div>
                ))}
                {paymentRows.length === 0 && (
                  <p className="flex justify-between">
                    <span>{formatPaymentMethod(sale.paymentMethod)}</span>
                    <span>{formatCurrencyWithCode(sale.total, currencyCode)}</span>
                  </p>
                )}
              </div>
            </div>

            <p className="text-center text-xs text-slate-600">{footerText}</p>
          </div>
        )}

        <div className="no-print flex justify-end gap-2 border-t border-slate-200 px-5 py-3.5">
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
          <Button onClick={onPrint}>
            <Printer className="mr-1.5 h-4 w-4" />
            Print {isThermal ? "80mm Receipt" : "Receipt"}
          </Button>
        </div>
      </div>
    </div>
  );
}

export default Receipt;
