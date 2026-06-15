import { formatCurrency, formatDateTime } from "../utils/format";

function ReceiptModal({ sale, onClose }) {
  if (!sale) return null;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl bg-white shadow-soft">
        <div className="border-b border-slate-200 p-4">
          <h3 className="text-lg font-semibold text-ink">Sale Receipt</h3>
          <p className="text-sm text-slate-500">Order #{sale.orderNumber}</p>
        </div>

        <div className="space-y-4 p-4 text-sm">
          <div>
            <p className="font-semibold">BrownPOS Demo Shop</p>
            <p>Date: {formatDateTime(sale.saleDate)}</p>
            <p>Payment: {sale.paymentMethod}</p>
            <p>Cashier: {sale.cashierName}</p>
            <p>Customer: {sale.customerName || "Walk-in Customer"}</p>
          </div>

          <div className="overflow-hidden rounded-lg border border-slate-200">
            <table className="w-full text-left">
              <thead className="bg-slate-100 text-xs uppercase text-slate-600">
                <tr>
                  <th className="px-3 py-2">Item</th>
                  <th className="px-3 py-2">Qty</th>
                  <th className="px-3 py-2">Price</th>
                  <th className="px-3 py-2">Total</th>
                </tr>
              </thead>
              <tbody>
                {sale.items?.map((item) => (
                  <tr key={item.id || `${item.productId}-${item.productName}`} className="border-t border-slate-100">
                    <td className="px-3 py-2">{item.productName}</td>
                    <td className="px-3 py-2">{item.quantity}</td>
                    <td className="px-3 py-2">{formatCurrency(item.price)}</td>
                    <td className="px-3 py-2">{formatCurrency(item.lineTotal)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="ml-auto max-w-xs space-y-1 rounded-lg bg-slate-50 p-3">
            <p className="flex justify-between">
              <span>Subtotal:</span>
              <span>{formatCurrency(sale.subtotal)}</span>
            </p>
            <p className="flex justify-between">
              <span>Tax:</span>
              <span>{formatCurrency(sale.tax)}</span>
            </p>
            <p className="flex justify-between">
              <span>Discount:</span>
              <span>{formatCurrency(sale.discount)}</span>
            </p>
            <p className="flex justify-between border-t border-slate-200 pt-2 text-base font-semibold text-ink">
              <span>Total:</span>
              <span>{formatCurrency(sale.total)}</span>
            </p>
          </div>
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-200 p-4">
          <button onClick={onClose} className="rounded-md border border-slate-300 px-4 py-2 text-sm">
            Close
          </button>
          <button
            onClick={handlePrint}
            className="rounded-md bg-brownpos-600 px-4 py-2 text-sm font-medium text-white hover:bg-brownpos-700"
          >
            Print Receipt
          </button>
        </div>
      </div>
    </div>
  );
}

export default ReceiptModal;
