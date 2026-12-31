import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { saleApi } from "../api/saleApi";
import { storeSettingApi } from "../api/storeSettingApi";
import { useStoreSettings } from "../context/StoreSettingsContext";
import Button from "../components/Button";
import ErrorMessage from "../components/ErrorMessage";
import Loading from "../components/Loading";
import PageHeader from "../components/PageHeader";
import Receipt from "../components/Receipt";
import RefundModal from "../components/RefundModal";
import StatusBadge from "../components/StatusBadge";
import VoidSaleModal from "../components/VoidSaleModal";
import { formatCurrency, formatDateTime } from "../utils/format";
import {
  formatOrderType,
  formatPaymentMethod,
  formatPaymentStatus,
  formatQueueNumber,
  formatSaleStatus
} from "../utils/formatters";

function SaleDetailsPage() {
  const { id } = useParams();
  const { settings: contextStoreSettings } = useStoreSettings();
  const [sale, setSale] = useState(null);
  const [storeSettings, setStoreSettings] = useState(null);
  const resolvedStoreSettings = storeSettings || contextStoreSettings;
  const currencyCode = resolvedStoreSettings?.currency || "USD";
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const [showReceipt, setShowReceipt] = useState(false);
  const [showVoidModal, setShowVoidModal] = useState(false);
  const [showRefundModal, setShowRefundModal] = useState(false);
  const [voidLoading, setVoidLoading] = useState(false);
  const [refundLoading, setRefundLoading] = useState(false);
  const [voidError, setVoidError] = useState("");
  const [refundError, setRefundError] = useState("");

  useEffect(() => {
    initializePage();
  }, [id]);

  const initializePage = async () => {
    setLoading(true);
    setError("");

    try {
      await Promise.all([loadSale(), loadStoreSettings()]);
    } catch (err) {
      setError(err?.response?.data?.message || "Failed to load sale details.");
    } finally {
      setLoading(false);
    }
  };

  const loadSale = async () => {
    const response = await saleApi.getSaleById(id);
    setSale(response.data);
  };

  const loadStoreSettings = async () => {
    try {
      const response = await storeSettingApi.getSettings();
      setStoreSettings(response.data || null);
    } catch {
      // Store settings can be ADMIN-only. Receipt falls back to defaults.
      setStoreSettings(null);
    }
  };

  const paymentRows = useMemo(() => sale?.paymentTransactions || [], [sale]);
  const canVoid = !["VOIDED", "REFUNDED", "PARTIALLY_REFUNDED"].includes(String(sale?.status || "").toUpperCase());
  const canRefund = !["VOIDED", "REFUNDED"].includes(String(sale?.status || "").toUpperCase());

  const handleVoidConfirm = async (payload) => {
    setVoidLoading(true);
    setVoidError("");
    setSuccessMessage("");
    try {
      const response = await saleApi.voidSale(id, payload);
      setSale(response.data);
      setShowVoidModal(false);
      setSuccessMessage("Sale voided successfully.");
    } catch (err) {
      setVoidError(err?.response?.data?.message || "Failed to void sale.");
    } finally {
      setVoidLoading(false);
    }
  };

  const handleRefundConfirm = async (payload) => {
    setRefundLoading(true);
    setRefundError("");
    setSuccessMessage("");
    try {
      const response = await saleApi.refundSale(id, payload);
      await loadSale();
      setShowRefundModal(false);
      setSuccessMessage(
        response?.data?.refundNumber
          ? `Refund completed successfully (${response.data.refundNumber}).`
          : "Refund completed successfully."
      );
    } catch (err) {
      setRefundError(err?.response?.data?.message || "Failed to refund sale.");
    } finally {
      setRefundLoading(false);
    }
  };

  if (loading) {
    return <Loading text="Loading sale details..." />;
  }

  if (error || !sale) {
    return (
      <div className="space-y-3">
        <Link to="/sales" className="text-sm text-brownpos-700 hover:underline">
          Back to Sales History
        </Link>
        <ErrorMessage message={error || "Sale not found."} />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <PageHeader
        title="Sale Details"
        subtitle={`Order ${sale.orderNumber}`}
        actions={
          <>
            <Link to="/sales" className="text-sm text-brownpos-700 hover:underline">
              Back to Sales History
            </Link>
            <Button variant="secondary" onClick={() => setShowReceipt(true)}>
              Reprint Receipt
            </Button>
            <Button variant="danger" onClick={() => setShowVoidModal(true)} disabled={!canVoid}>
              Void Sale
            </Button>
            <Button onClick={() => setShowRefundModal(true)} disabled={!canRefund}>
              Refund Sale
            </Button>
          </>
        }
      />

      {successMessage && <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">{successMessage}</div>}
      <ErrorMessage message={voidError || refundError} />

      <div className="rounded-2xl border border-brownpos-200/80 bg-white p-5">
        <div className="grid gap-4 border-b border-slate-200 pb-4 text-sm md:grid-cols-2">
          <div className="space-y-1">
            <p>
              <span className="font-semibold">Order:</span> {sale.orderNumber}
              {sale.queueNumber ? (
                <span className="ml-2 rounded-full bg-brownpos-50 px-2 py-0.5 text-xs font-bold text-brownpos-800">
                  Queue {formatQueueNumber(sale.queueNumber)}
                </span>
              ) : null}
            </p>
            <p>
              <span className="font-semibold">Order Type:</span> {formatOrderType(sale.orderType)}
              {sale.tableNumber ? ` · Table ${sale.tableNumber}` : ""}
            </p>
            <p>
              <span className="font-semibold">Date:</span> {formatDateTime(sale.saleDate)}
            </p>
            <p>
              <span className="font-semibold">Status:</span>{" "}
              <StatusBadge value={sale.status} label={formatSaleStatus(sale.status)} />
            </p>
            <p>
              <span className="font-semibold">Customer:</span> {sale.customerName || "Walk-in Customer"}
            </p>
            <p>
              <span className="font-semibold">Cashier:</span> {sale.cashierName || "-"}
            </p>
            {sale.note && (
              <p>
                <span className="font-semibold">Order Note:</span> {sale.note}
              </p>
            )}
          </div>
          <div className="space-y-1 md:text-right">
            <p>
              <span className="font-semibold">Subtotal:</span> {formatCurrency(sale.subtotal, currencyCode)}
            </p>
            <p>
              <span className="font-semibold">Tax:</span> {formatCurrency(sale.tax, currencyCode)}
            </p>
            <p>
              <span className="font-semibold">Discount:</span> {formatCurrency(sale.discount, currencyCode)}
            </p>
            <p>
              <span className="font-semibold">Total:</span> {formatCurrency(sale.total, currencyCode)}
            </p>
            <p>
              <span className="font-semibold">Paid Amount:</span> {formatCurrency(sale.paidAmount, currencyCode)}
            </p>
            <p>
              <span className="font-semibold">Change:</span> {formatCurrency(sale.changeAmount, currencyCode)}
            </p>
            {Number(sale.refundedTotal || 0) > 0 && (
              <p>
                <span className="font-semibold">Refunded Total:</span> {formatCurrency(sale.refundedTotal, currencyCode)}
              </p>
            )}
          </div>
        </div>

        <div className="mt-4 space-y-4">
          <div>
            <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-600">Sale Items</h3>
            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full text-sm">
                <thead className="bg-slate-100 text-left text-xs uppercase text-slate-600">
                  <tr>
                    <th className="px-3 py-2">Item</th>
                    <th className="px-3 py-2 text-right">Qty</th>
                    <th className="px-3 py-2 text-right">Refunded</th>
                    <th className="px-3 py-2 text-right">Price</th>
                    <th className="px-3 py-2 text-right">Line Total</th>
                  </tr>
                </thead>
                <tbody>
                  {(sale.items || []).map((item) => (
                    <tr key={item.id} className="border-t border-slate-100">
                      <td className="px-3 py-2">
                        <p className="font-medium text-slate-800">{item.productName}</p>
                        {item.modifiersSummary && (
                          <p className="text-xs font-medium text-brownpos-700">{item.modifiersSummary}</p>
                        )}
                        {item.itemNote && (
                          <p className="text-xs italic text-amber-700">Note: {item.itemNote}</p>
                        )}
                      </td>
                      <td className="px-3 py-2 text-right">{item.quantity}</td>
                      <td className="px-3 py-2 text-right">{item.refundedQuantity || 0}</td>
                      <td className="px-3 py-2 text-right">{formatCurrency(item.price, currencyCode)}</td>
                      <td className="px-3 py-2 text-right">{formatCurrency(item.lineTotal, currencyCode)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div>
            <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-600">Payment Transactions</h3>
            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full text-sm">
                <thead className="bg-slate-100 text-left text-xs uppercase text-slate-600">
                  <tr>
                    <th className="px-3 py-2">Method</th>
                    <th className="px-3 py-2 text-right">Amount</th>
                    <th className="px-3 py-2 text-right">Received</th>
                    <th className="px-3 py-2 text-right">Change</th>
                    <th className="px-3 py-2">ABA Mode</th>
                    <th className="px-3 py-2">Provider</th>
                    <th className="px-3 py-2">Reference</th>
                    <th className="px-3 py-2">External Txn ID</th>
                    <th className="px-3 py-2">Payment Status</th>
                    <th className="px-3 py-2">Paid At</th>
                  </tr>
                </thead>
                <tbody>
                  {paymentRows.map((payment) => (
                    <tr key={payment.id || `${payment.paymentMethod}-${payment.amount}`} className="border-t border-slate-100">
                      <td className="px-3 py-2">{formatPaymentMethod(payment.paymentMethod)}</td>
                      <td className="px-3 py-2 text-right">{formatCurrency(payment.amount, currencyCode)}</td>
                      <td className="px-3 py-2 text-right">{formatCurrency(payment.receivedAmount, currencyCode)}</td>
                      <td className="px-3 py-2 text-right">{formatCurrency(payment.changeAmount, currencyCode)}</td>
                      <td className="px-3 py-2">
                        {String(payment.paymentMethod || "").toUpperCase() === "ABA_QR"
                          ? (payment.externalTransactionId ? "Sandbox" : "Manual")
                          : "-"}
                      </td>
                      <td className="px-3 py-2">{payment.provider || "-"}</td>
                      <td className="px-3 py-2">{payment.referenceNumber || payment.transactionReference || "-"}</td>
                      <td className="px-3 py-2">{payment.externalTransactionId || "-"}</td>
                      <td className="px-3 py-2">
                        {formatPaymentStatus(payment.paymentStatus || payment.status)}
                      </td>
                      <td className="px-3 py-2">{formatDateTime(payment.paidAt)}</td>
                    </tr>
                  ))}
                  {paymentRows.length === 0 && (
                    <tr>
                      <td className="px-3 py-2" colSpan={10}>
                        <div className="flex items-center justify-between">
                          <span>{formatPaymentMethod(sale.paymentMethod)}</span>
                          <span>{formatCurrency(sale.total, currencyCode)}</span>
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {showReceipt && <Receipt sale={sale} storeSettings={resolvedStoreSettings} onClose={() => setShowReceipt(false)} />}
      <VoidSaleModal
        isOpen={showVoidModal}
        sale={sale}
        loading={voidLoading}
        errorMessage={voidError}
        onConfirm={handleVoidConfirm}
        onClose={() => {
          setVoidError("");
          setShowVoidModal(false);
        }}
      />
      <RefundModal
        isOpen={showRefundModal}
        sale={sale}
        loading={refundLoading}
        errorMessage={refundError}
        onConfirm={handleRefundConfirm}
        onClose={() => {
          setRefundError("");
          setShowRefundModal(false);
        }}
      />
    </div>
  );
}

export default SaleDetailsPage;
