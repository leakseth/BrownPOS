import { useEffect, useMemo, useRef, useState } from "react";
import { CheckCircle2, QrCode, ShieldCheck, Trash2, Upload } from "lucide-react";
import { storeSettingApi } from "../api/storeSettingApi";
import Button from "../components/Button";
import EmptyState from "../components/EmptyState";
import ErrorMessage from "../components/ErrorMessage";
import Input from "../components/Input";
import Loading from "../components/Loading";
import PageHeader from "../components/PageHeader";
import Select from "../components/Select";
import KhqrCard from "../components/pos/KhqrCard";
import { useStoreSettings } from "../context/StoreSettingsContext";
import { getErrorMessage } from "../utils/error";
import { formatDateTime } from "../utils/format";
import {
  generateStoreKhqrDetails,
  validateBakongAccountId,
  validateStaticKhqrPayload
} from "../utils/khqr";
import { decodeKhqrImageFile } from "../utils/khqrImageDecoder";

const currencyOptions = [
  { value: "USD", label: "USD" },
  { value: "KHR", label: "KHR" },
  { value: "THB", label: "THB" },
  { value: "EUR", label: "EUR" }
];

const initialForm = {
  shopName: "",
  phone: "",
  address: "",
  taxRate: "0",
  receiptFooterMessage: "",
  currency: "USD",
  exchangeRateKhr: "4100",
  requireManagerPin: false,
  blindCashClose: false,
  khqrAccountId: "",
  khqrMerchantName: "",
  khqrMerchantCity: "Phnom Penh",
  khqrStaticPayload: "",
  logoUrl: ""
};

function StoreSettingsPage() {
  const { refreshStoreSettings } = useStoreSettings();
  const [form, setForm] = useState({ ...initialForm });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [accessDenied, setAccessDenied] = useState(false);
  const [updatedAt, setUpdatedAt] = useState(null);
  const [decodingQrImage, setDecodingQrImage] = useState(false);
  const [qrUploadError, setQrUploadError] = useState("");
  const [qrUploadSuccess, setQrUploadSuccess] = useState("");
  const [isDraggingQr, setIsDraggingQr] = useState(false);
  const [previewStaticMode, setPreviewStaticMode] = useState(false);
  const qrFileInputRef = useRef(null);

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    setLoading(true);
    setErrorMessage("");
    setAccessDenied(false);

    try {
      const response = await storeSettingApi.getSettings();
      const data = response.data || {};
      setForm({
        shopName: data.shopName || "",
        phone: data.phone || "",
        address: data.address || "",
        taxRate: data.taxRate != null ? String(data.taxRate) : "0",
        receiptFooterMessage: data.receiptFooterMessage || "",
        currency: data.currency || "USD",
        exchangeRateKhr: data.exchangeRateKhr != null ? String(data.exchangeRateKhr) : "4100",
        requireManagerPin: Boolean(data.requireManagerPin),
        blindCashClose: Boolean(data.blindCashClose),
        khqrAccountId: data.khqrAccountId || "",
        khqrMerchantName: data.khqrMerchantName || "",
        khqrMerchantCity: data.khqrMerchantCity || "Phnom Penh",
        khqrStaticPayload: data.khqrStaticPayload || "",
        logoUrl: data.logoUrl || ""
      });
      setUpdatedAt(data.updatedAt || null);
    } catch (error) {
      if (error?.response?.status === 403) {
        setAccessDenied(true);
        setErrorMessage("Access denied. Only ADMIN can update store settings.");
      } else {
        setErrorMessage(getErrorMessage(error, "Failed to load store settings."));
      }
    } finally {
      setLoading(false);
    }
  };

  const validate = () => {
    if (!String(form.shopName || "").trim()) {
      return "Shop name is required.";
    }
    if (!String(form.currency || "").trim()) {
      return "Currency is required.";
    }

    const taxRate = Number(form.taxRate);
    if (!Number.isFinite(taxRate) || taxRate < 0) {
      return "Tax rate must be positive or zero.";
    }

    const exchangeRateKhr = Number(form.exchangeRateKhr);
    if (form.exchangeRateKhr !== "" && (!Number.isFinite(exchangeRateKhr) || exchangeRateKhr < 0)) {
      return "KHR exchange rate must be positive or zero.";
    }

    const bakongIdError = validateBakongAccountId(form.khqrAccountId);
    if (bakongIdError) {
      return bakongIdError;
    }

    const staticPayloadError = validateStaticKhqrPayload(form.khqrStaticPayload);
    if (staticPayloadError) {
      return staticPayloadError;
    }

    return "";
  };

  const khqrPreview = useMemo(() => {
    const hasStatic = Boolean(String(form.khqrStaticPayload || "").trim());
    const hasAccountId = Boolean(String(form.khqrAccountId || "").trim());
    if (!hasStatic && !hasAccountId) {
      return { qrText: "", qrCurrency: form.currency || "USD", qrAmount: 1, error: "" };
    }
    try {
      const details = generateStoreKhqrDetails({
        settings: form,
        amount: form.currency === "KHR" ? 4100 : 1.0,
        currency: form.currency || "USD",
        exchangeRateKhr: Number(form.exchangeRateKhr || 4100),
        billNumber: "TEST-001",
        useOriginalStatic: previewStaticMode && hasStatic
      });
      return {
        qrText: details?.qrText || "",
        qrCurrency: details?.qrCurrency || form.currency || "USD",
        qrAmount: details?.qrAmount ?? 1,
        nativeCurrency: details?.nativeCurrency || form.currency || "USD",
        error: ""
      };
    } catch (error) {
      return { qrText: "", qrCurrency: form.currency || "USD", qrAmount: 1, error: error?.message || "Invalid KHQR settings." };
    }
  }, [
    form.khqrStaticPayload,
    form.khqrAccountId,
    form.khqrMerchantName,
    form.khqrMerchantCity,
    form.shopName,
    form.currency,
    form.exchangeRateKhr,
    previewStaticMode
  ]);

  const handleQrImageFile = async (file) => {
    if (!file) {
      return;
    }
    setDecodingQrImage(true);
    setQrUploadError("");
    setQrUploadSuccess("");
    setErrorMessage("");
    setSuccessMessage("");

    try {
      const details = await decodeKhqrImageFile(file);
      setForm((prev) => ({
        ...prev,
        khqrStaticPayload: details.staticPayload,
        khqrAccountId: details.bakongAccountId || prev.khqrAccountId,
        khqrMerchantName: details.merchantName || prev.khqrMerchantName || prev.shopName,
        khqrMerchantCity: details.merchantCity || prev.khqrMerchantCity || "Phnom Penh"
      }));

      const detectedSummary = [
        details.merchantName ? `Merchant: ${details.merchantName}` : "",
        details.bakongAccountId
          ? `Account: ${details.bakongAccountId}`
          : details.acquiringBank
            ? `Bank: ${details.acquiringBank}`
            : ""
      ]
        .filter(Boolean)
        .join(" · ");

      setQrUploadSuccess(
        `KHQR image decoded and auto-filled!${detectedSummary ? ` (${detectedSummary})` : ""} Click "Save Settings" below to apply.`
      );
    } catch (error) {
      setQrUploadError(error?.message || "Failed to decode KHQR image.");
    } finally {
      setDecodingQrImage(false);
      if (qrFileInputRef.current) {
        qrFileInputRef.current.value = "";
      }
    }
  };

  const handleClearKhqr = () => {
    setForm((prev) => ({
      ...prev,
      khqrAccountId: "",
      khqrMerchantName: "",
      khqrMerchantCity: "Phnom Penh",
      khqrStaticPayload: ""
    }));
    setQrUploadError("");
    setQrUploadSuccess("");
  };

  const saveSettings = async () => {
    const validationError = validate();
    if (validationError) {
      setErrorMessage(validationError);
      return;
    }

    setSaving(true);
    setErrorMessage("");
    setSuccessMessage("");

    try {
      const payload = {
        shopName: form.shopName.trim(),
        phone: form.phone.trim() || null,
        address: form.address.trim() || null,
        taxRate: Number(form.taxRate),
        receiptFooterMessage: form.receiptFooterMessage.trim() || null,
        currency: form.currency.trim(),
        exchangeRateKhr: form.exchangeRateKhr === "" ? null : Number(form.exchangeRateKhr),
        requireManagerPin: Boolean(form.requireManagerPin),
        blindCashClose: Boolean(form.blindCashClose),
        khqrAccountId: form.khqrAccountId.trim(),
        khqrMerchantName: form.khqrMerchantName.trim(),
        khqrMerchantCity: form.khqrMerchantCity.trim() || "Phnom Penh",
        khqrStaticPayload: form.khqrStaticPayload.trim(),
        logoUrl: form.logoUrl.trim() || null
      };

      const response = await storeSettingApi.updateSettings(payload);
      const data = response.data || {};
      setUpdatedAt(data.updatedAt || null);
      await refreshStoreSettings();
      setSuccessMessage("Store settings saved successfully.");
    } catch (error) {
      if (error?.response?.status === 403) {
        setAccessDenied(true);
        setErrorMessage("Access denied. Only ADMIN can update store settings.");
      } else {
        setErrorMessage(getErrorMessage(error, "Failed to save store settings."));
      }
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <Loading text="Loading store settings..." />;
  }

  return (
    <section className="space-y-5">
      <PageHeader
        title="Store Settings"
        subtitle="Update store profile and receipt defaults used across the POS."
      />

      {updatedAt && (
        <p className="text-xs text-slate-500">
          Last updated: <span className="font-medium text-slate-700">{formatDateTime(updatedAt)}</span>
        </p>
      )}

      {successMessage && <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">{successMessage}</div>}
      <ErrorMessage message={errorMessage} />

      {accessDenied ? (
        <EmptyState title="Access denied" description="Only ADMIN can update store settings." />
      ) : (
        <div className="space-y-4 rounded-2xl border border-brownpos-200/80 bg-white p-5">
          <div className="grid gap-3 md:grid-cols-2">
            <Input
              label="Shop Name"
              value={form.shopName}
              onChange={(event) => setForm((prev) => ({ ...prev, shopName: event.target.value }))}
              placeholder="BrownPOS Main Store"
              required
            />

            <Select
              label="Currency"
              value={form.currency}
              onChange={(event) => setForm((prev) => ({ ...prev, currency: event.target.value }))}
              options={currencyOptions}
              placeholder="Select currency"
              required
            />

            <Input
              label="Phone"
              value={form.phone}
              onChange={(event) => setForm((prev) => ({ ...prev, phone: event.target.value }))}
              placeholder="+855 xx xxx xxx"
            />

            <Input
              label="Tax Rate (%)"
              type="number"
              min={0}
              step="0.01"
              value={form.taxRate}
              onChange={(event) => setForm((prev) => ({ ...prev, taxRate: event.target.value }))}
            />

            <Input
              label="Exchange Rate (1 USD to KHR ៛)"
              type="number"
              min={0}
              step="10"
              value={form.exchangeRateKhr}
              onChange={(event) => setForm((prev) => ({ ...prev, exchangeRateKhr: event.target.value }))}
              placeholder="4100"
              helperText="Used to show secondary KHR totals on POS, ABA QR, and printed receipts."
            />

            <Input
              label="Logo URL"
              value={form.logoUrl}
              onChange={(event) => setForm((prev) => ({ ...prev, logoUrl: event.target.value }))}
              placeholder="https://example.com/logo.png"
            />

            <label className="block text-sm md:col-span-2">
              <span className="mb-1.5 block text-xs font-semibold text-slate-700">Address</span>
              <textarea
                value={form.address}
                onChange={(event) => setForm((prev) => ({ ...prev, address: event.target.value }))}
                rows={3}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-brownpos-500 focus:outline-none focus:ring-2 focus:ring-brownpos-200/70"
                placeholder="Street, city, country"
              />
            </label>

            <label className="block text-sm md:col-span-2">
              <span className="mb-1.5 block text-xs font-semibold text-slate-700">Receipt Footer Message</span>
              <textarea
                value={form.receiptFooterMessage}
                onChange={(event) => setForm((prev) => ({ ...prev, receiptFooterMessage: event.target.value }))}
                rows={3}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-brownpos-500 focus:outline-none focus:ring-2 focus:ring-brownpos-200/70"
                placeholder="Thank you for your purchase!"
              />
            </label>
          </div>

          <div className="space-y-4 border-t border-slate-100 pt-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="flex items-center gap-1.5 text-sm font-bold text-ink">
                  <QrCode className="h-4 w-4 text-[#E1232E]" />
                  Real Cambodia KHQR (ABA Mobile / Bakong)
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Enter your Bakong Account ID or paste your existing ABA static KHQR text to generate real scannable QR codes with the exact order total pre-filled.
                </p>
              </div>
              {khqrPreview.qrText && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700">
                    Account: {khqrPreview.nativeCurrency === "KHR" ? "KHR (៛)" : "USD ($)"}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Valid CRC-16 KHQR Ready
                  </span>
                </div>
              )}
            </div>

            <div className="grid gap-4 lg:grid-cols-[1.25fr_auto]">
              <div className="space-y-3">
                {/* One-click Upload / Drag & Drop Static KHQR Image */}
                <div
                  onDragOver={(event) => {
                    event.preventDefault();
                    setIsDraggingQr(true);
                  }}
                  onDragLeave={() => setIsDraggingQr(false)}
                  onDrop={(event) => {
                    event.preventDefault();
                    setIsDraggingQr(false);
                    const droppedFile = event.dataTransfer?.files?.[0];
                    if (droppedFile) {
                      handleQrImageFile(droppedFile);
                    }
                  }}
                  className={`flex flex-col items-center justify-between gap-3 rounded-2xl border-2 border-dashed p-4 transition sm:flex-row ${
                    isDraggingQr
                      ? "border-[#E1232E] bg-red-50/60"
                      : "border-brownpos-300/80 bg-brownpos-50/40 hover:border-brownpos-400"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E1232E]/10 text-[#E1232E]">
                      <Upload className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-ink">
                        Upload Your Static ABA / Bakong QR Image
                      </p>
                      <p className="mt-0.5 text-xs text-slate-600">
                        Drop or choose a screenshot/photo of your ABA Mobile or Bakong QR. BrownPOS reads it automatically and fills all fields below.
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <input
                      ref={qrFileInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/*"
                      onChange={(event) => handleQrImageFile(event.target.files?.[0])}
                      className="hidden"
                    />
                    <Button
                      size="sm"
                      onClick={() => qrFileInputRef.current?.click()}
                      disabled={decodingQrImage}
                      className="bg-[#E1232E] hover:bg-[#c51d27]"
                    >
                      <Upload className="mr-1.5 h-3.5 w-3.5" />
                      {decodingQrImage ? "Reading QR..." : "Upload QR Image"}
                    </Button>
                    {(form.khqrStaticPayload || form.khqrAccountId) && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={handleClearKhqr}
                        title="Clear KHQR settings"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                </div>

                {qrUploadSuccess && (
                  <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    <span>{qrUploadSuccess}</span>
                  </div>
                )}

                {qrUploadError && (
                  <p className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                    {qrUploadError}
                  </p>
                )}

                <div className="grid gap-3 sm:grid-cols-2">
                  <Input
                    label="Bakong / ABA Account ID (Auto-filled or Manual)"
                    value={form.khqrAccountId}
                    onChange={(event) => setForm((prev) => ({ ...prev, khqrAccountId: event.target.value }))}
                    placeholder="yourname@abaa"
                    helperText="Optional if you uploaded a static ABA QR image."
                  />
                  <Input
                    label="KHQR Merchant City"
                    value={form.khqrMerchantCity}
                    onChange={(event) => setForm((prev) => ({ ...prev, khqrMerchantCity: event.target.value }))}
                    placeholder="Phnom Penh"
                  />
                </div>

                <Input
                  label="KHQR Display Name (Auto-filled or Optional)"
                  value={form.khqrMerchantName}
                  onChange={(event) => setForm((prev) => ({ ...prev, khqrMerchantName: event.target.value }))}
                  placeholder={form.shopName || "BrownPOS Cafe"}
                  helperText="Defaults to your Shop Name (max 25 English characters)."
                />

                <label className="block text-sm">
                  <span className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Decoded Static KHQR Payload (Auto-filled on Upload)
                  </span>
                  <textarea
                    value={form.khqrStaticPayload}
                    onChange={(event) => setForm((prev) => ({ ...prev, khqrStaticPayload: event.target.value }))}
                    rows={2}
                    className="w-full rounded-xl border border-slate-300 bg-slate-50/70 px-3 py-2 font-mono text-xs text-slate-800 placeholder:text-slate-400 transition focus:border-brownpos-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brownpos-200/70"
                    placeholder="Automatically filled when you upload your ABA / Bakong QR image above..."
                  />
                  <span className="mt-1 block text-[11px] text-slate-500">
                    BrownPOS keeps your exact bank account block intact and automatically injects each order&apos;s exact total + a valid EMVCo CRC-16 checksum at checkout.
                  </span>
                </label>

                {khqrPreview.error && (
                  <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                    {khqrPreview.error}
                  </p>
                )}
              </div>

              <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 p-4">
                {khqrPreview.qrText ? (
                  <>
                    {Boolean(String(form.khqrStaticPayload || "").trim()) && (
                      <div className="mb-3 inline-flex rounded-xl border border-slate-200 bg-white p-0.5 text-[11px] font-semibold">
                        <button
                          type="button"
                          onClick={() => setPreviewStaticMode(false)}
                          className={`rounded-lg px-2.5 py-1 transition ${
                            !previewStaticMode ? "bg-[#E1232E] text-white" : "text-slate-600 hover:text-ink"
                          }`}
                        >
                          Dynamic Amount
                        </button>
                        <button
                          type="button"
                          onClick={() => setPreviewStaticMode(true)}
                          className={`rounded-lg px-2.5 py-1 transition ${
                            previewStaticMode ? "bg-[#E1232E] text-white" : "text-slate-600 hover:text-ink"
                          }`}
                        >
                          Original Static QR
                        </button>
                      </div>
                    )}
                    <KhqrCard
                      qrText={khqrPreview.qrText}
                      merchantName={form.khqrMerchantName || form.shopName || "BrownPOS Cafe"}
                      amount={form.currency === "KHR" ? 4100 : 1.0}
                      currencyCode={form.currency || "USD"}
                      exchangeRateKhr={Number(form.exchangeRateKhr || 4100)}
                      isMock={false}
                      size="md"
                      surfaceClass="bg-slate-50"
                    />
                    <p className="mt-2.5 max-w-[260px] text-center text-[11px] text-slate-500">
                      {previewStaticMode
                        ? "Exact untouched static QR from your upload (customer enters amount manually)."
                        : khqrPreview.nativeCurrency === "KHR" && form.currency === "USD"
                          ? `KHR bank account detected — $1.00 auto-converts to ${Math.round(Number(form.exchangeRateKhr || 4100)).toLocaleString()} ៛.`
                          : `Test scan this ${form.currency === "KHR" ? "4,100 ៛" : "$1.00"} preview with ABA Mobile or Bakong.`}
                    </p>
                  </>
                ) : (
                  <div className="flex h-64 w-64 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white p-5 text-center">
                    <QrCode className="h-10 w-10 text-slate-300" />
                    <p className="mt-2 text-xs font-semibold text-slate-700">Live KHQR Preview</p>
                    <p className="mt-1 text-[11px] text-slate-500">
                      Enter a Bakong ID or paste your ABA QR string on the left to preview a live scannable KHQR card.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="space-y-3 border-t border-slate-100 pt-4">
            <div>
              <h3 className="text-sm font-bold text-ink">Security & Anti-Theft Controls</h3>
              <p className="text-xs text-slate-500">
                Protect cash drawers and prevent unauthorized voids or refunds by staff.
              </p>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 transition hover:border-brownpos-300">
                <input
                  type="checkbox"
                  checked={Boolean(form.requireManagerPin)}
                  onChange={(event) => setForm((prev) => ({ ...prev, requireManagerPin: event.target.checked }))}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brownpos-600 focus:ring-brownpos-400"
                />
                <div>
                  <p className="text-sm font-semibold text-slate-800">Require Manager PIN for Voids & Refunds</p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Cashiers must enter an active Admin&apos;s 4–6 digit Manager PIN to void or refund sales. Set your PIN first under Staff &amp; Users.
                  </p>
                </div>
              </label>

              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 transition hover:border-brownpos-300">
                <input
                  type="checkbox"
                  checked={Boolean(form.blindCashClose)}
                  onChange={(event) => setForm((prev) => ({ ...prev, blindCashClose: event.target.checked }))}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brownpos-600 focus:ring-brownpos-400"
                />
                <div>
                  <p className="text-sm font-semibold text-slate-800">Blind Cash Drawer Close</p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Hides the expected cash drawer total from cashiers while a shift is open so they enter their true physical count.
                  </p>
                </div>
              </label>
            </div>
          </div>

          <div className="flex gap-2">
            <Button onClick={saveSettings} disabled={saving}>
              {saving ? "Saving..." : "Save Settings"}
            </Button>
            <Button variant="secondary" onClick={loadSettings} disabled={saving}>
              Reload
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}

export default StoreSettingsPage;
