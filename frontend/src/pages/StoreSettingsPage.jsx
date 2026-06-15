import { useEffect, useState } from "react";
import { storeSettingApi } from "../api/storeSettingApi";
import Button from "../components/Button";
import EmptyState from "../components/EmptyState";
import ErrorMessage from "../components/ErrorMessage";
import Input from "../components/Input";
import Loading from "../components/Loading";
import PageHeader from "../components/PageHeader";
import Select from "../components/Select";
import { useStoreSettings } from "../context/StoreSettingsContext";
import { getErrorMessage } from "../utils/error";
import { formatDateTime } from "../utils/format";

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

    return "";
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

      {successMessage && <div className="rounded-md bg-emerald-50 p-3 text-sm text-emerald-700">{successMessage}</div>}
      <ErrorMessage message={errorMessage} />

      {accessDenied ? (
        <EmptyState title="Access denied" description="Only ADMIN can update store settings." />
      ) : (
        <div className="space-y-4 rounded-xl border border-brownpos-100 bg-white p-5 shadow-soft">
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
              label="Logo URL"
              value={form.logoUrl}
              onChange={(event) => setForm((prev) => ({ ...prev, logoUrl: event.target.value }))}
              placeholder="https://example.com/logo.png"
              className="md:col-span-2"
            />

            <label className="block text-sm md:col-span-2">
              <span className="mb-1 block font-medium text-slate-700">Address</span>
              <textarea
                value={form.address}
                onChange={(event) => setForm((prev) => ({ ...prev, address: event.target.value }))}
                rows={3}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-brownpos-500 focus:outline-none"
                placeholder="Street, city, country"
              />
            </label>

            <label className="block text-sm md:col-span-2">
              <span className="mb-1 block font-medium text-slate-700">Receipt Footer Message</span>
              <textarea
                value={form.receiptFooterMessage}
                onChange={(event) => setForm((prev) => ({ ...prev, receiptFooterMessage: event.target.value }))}
                rows={3}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-brownpos-500 focus:outline-none"
                placeholder="Thank you for your purchase!"
              />
            </label>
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
