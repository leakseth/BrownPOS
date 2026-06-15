import Button from "./Button";
import { formatDateTime } from "../utils/format";
import { formatPaymentMethod, formatPaymentStatus, formatSaleStatus } from "../utils/formatters";

function formatCurrencyWithCode(value, currencyCode = "USD") {
  const amount = Number(value || 0);
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currencyCode || "USD"
  }).format(amount);
}

function Receipt({ sale, storeSettings, onClose }) {
  if (!sale) {
    return null;
  }

  const shopName = storeSettings?.shopName || "BrownPOS";
  const shopPhone = storeSettings?.phone || "-";
  const shopAddress = storeSettings?.address || "-";
  const footerText = storeSettings?.receiptFooterMessage || "Thank you for your purchase!";
  const currencyCode = storeSettings?.currency || "USD";

  const paymentRows = sale.paymentTransactions || [];

  const onPrint = () => {
    window.print();
  };

  const resolveAbaMode = (payment) => {
    if (String(payment?.paymentMethod || "").toUpperCase() !== "ABA_QR") {
      return null;
    }
    return payment?.externalTransactionId ? "Sandbox" : "Manual";
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <style>{`
        @media print {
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
            width: 100%;
            box-shadow: none !important;
          }
          .no-print {
            display: none !important;
          }
        }
      `}</style>

      <div id="receipt-print-area" className="max-h-[95vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white shadow-soft">
        <div className="border-b border-slate-200 px-5 py-4">
          <h3 className="text-lg font-semibold text-ink">Receipt</h3>
          <p className="text-xs text-slate-500">Order {sale.orderNumber}</p>
        </div>

        <div className="space-y-4 p-5 text-sm">
          <div className="text-center">
            <p className="text-lg font-bold text-ink">{shopName}</p>
            <p className="text-xs text-slate-600">{shopPhone}</p>
            <p className="text-xs text-slate-600">{shopAddress}</p>
          </div>

          <div className="grid gap-1 rounded-lg bg-slate-50 p-3 text-xs text-slate-700 md:grid-cols-2">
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

          <div className="overflow-hidden rounded-lg border border-slate-200">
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
                    <td className="px-3 py-2">{item.productName}</td>
                    <td className="px-3 py-2 text-right">{item.quantity}</td>
                    <td className="px-3 py-2 text-right">{formatCurrencyWithCode(item.price, currencyCode)}</td>
                    <td className="px-3 py-2 text-right">{formatCurrencyWithCode(item.lineTotal, currencyCode)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="space-y-1 rounded-lg bg-slate-50 p-3 text-xs">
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
            <p className="flex justify-between">
              <span>Total Paid</span>
              <span>{formatCurrencyWithCode(sale.paidAmount, currencyCode)}</span>
            </p>
            <p className="flex justify-between">
              <span>Change</span>
              <span>{formatCurrencyWithCode(sale.changeAmount, currencyCode)}</span>
            </p>
            {Number(sale.refundedTotal || 0) > 0 && (
              <p className="flex justify-between">
                <span>Refunded Total</span>
                <span>{formatCurrencyWithCode(sale.refundedTotal, currencyCode)}</span>
              </p>
            )}
          </div>

          <div className="rounded-lg border border-slate-200 p-3 text-xs">
            <p className="mb-2 font-semibold text-slate-700">Payment Methods</p>
            <div className="space-y-1">
              {paymentRows.map((payment) => (
                <div key={payment.id || `${payment.paymentMethod}-${payment.amount}`} className="rounded-md border border-slate-100 p-2">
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

        <div className="no-print flex justify-end gap-2 border-t border-slate-200 px-5 py-4">
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
          <Button onClick={onPrint}>Print</Button>
        </div>
      </div>
    </div>
  );
}

export default Receipt;
