import { useEffect, useMemo, useState } from "react";
import { inventoryApi } from "../api/inventoryApi";
import { productApi } from "../api/productApi";
import { getErrorMessage } from "../utils/error";
import Button from "./Button";
import ErrorMessage from "./ErrorMessage";
import Input from "./Input";
import Modal from "./Modal";
import Select from "./Select";

const typeOptions = [
  { value: "IN", label: "IN (Add Stock)" },
  { value: "OUT", label: "OUT (Reduce Stock)" }
];

function InventoryAdjustmentModal({ isOpen, onClose, onSuccess }) {
  const [form, setForm] = useState({
    productId: "",
    adjustmentType: "IN",
    quantity: "",
    reason: ""
  });
  const [productKeyword, setProductKeyword] = useState("");
  const [products, setProducts] = useState([]);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    setForm({
      productId: "",
      adjustmentType: "IN",
      quantity: "",
      reason: ""
    });
    setProductKeyword("");
    setProducts([]);
    setErrorMessage("");
    loadProducts("");
  }, [isOpen]);

  const productOptions = useMemo(
    () =>
      products.map((product) => ({
        value: String(product.id),
        label: `${product.name} (${product.sku})`
      })),
    [products]
  );

  const loadProducts = async (keyword) => {
    setLoadingProducts(true);
    try {
      const response = await productApi.getProducts({
        page: 0,
        size: 100,
        keyword: keyword?.trim() || undefined
      });
      const data = response.data;
      const content = Array.isArray(data) ? data : data?.content || [];
      setProducts(content);
    } catch (error) {
      setErrorMessage(getErrorMessage(error, "Failed to load products."));
    } finally {
      setLoadingProducts(false);
    }
  };

  const validate = () => {
    if (!form.productId) {
      return "Product is required.";
    }
    if (!form.adjustmentType) {
      return "Adjustment type is required.";
    }
    const quantity = Number(form.quantity);
    if (!Number.isInteger(quantity) || quantity <= 0) {
      return "Quantity must be greater than zero.";
    }
    if (!String(form.reason || "").trim()) {
      return "Reason is required.";
    }
    return "";
  };

  const submit = async () => {
    const validationError = validate();
    if (validationError) {
      setErrorMessage(validationError);
      return;
    }

    setSubmitting(true);
    setErrorMessage("");
    try {
      const payload = {
        productId: Number(form.productId),
        adjustmentType: form.adjustmentType,
        quantity: Number(form.quantity),
        reason: form.reason.trim()
      };
      const response = await inventoryApi.createInventoryAdjustment(payload);
      onSuccess?.(response?.data?.message || "Inventory adjusted successfully.");
      onClose?.();
    } catch (error) {
      setErrorMessage(getErrorMessage(error, "Failed to create inventory adjustment."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Add Inventory Adjustment" maxWidth="max-w-xl">
      <div className="space-y-4">
        <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
          <Input
            label="Search Product"
            value={productKeyword}
            onChange={(event) => setProductKeyword(event.target.value)}
            placeholder="Search product name or SKU"
          />
          <div className="flex items-end">
            <Button variant="secondary" onClick={() => loadProducts(productKeyword)} disabled={loadingProducts}>
              {loadingProducts ? "Searching..." : "Search"}
            </Button>
          </div>
        </div>

        <Select
          label="Product"
          value={form.productId}
          onChange={(event) => setForm((prev) => ({ ...prev, productId: event.target.value }))}
          options={productOptions}
          placeholder="Select product"
        />

        <Select
          label="Adjustment Type"
          value={form.adjustmentType}
          onChange={(event) => setForm((prev) => ({ ...prev, adjustmentType: event.target.value }))}
          options={typeOptions}
          placeholder="Select type"
        />

        <Input
          label="Quantity"
          type="number"
          min={1}
          step={1}
          value={form.quantity}
          onChange={(event) => setForm((prev) => ({ ...prev, quantity: event.target.value }))}
          placeholder="Enter quantity"
        />

        <label className="block text-sm">
          <span className="mb-1 block font-medium text-slate-700">Reason</span>
          <textarea
            value={form.reason}
            onChange={(event) => setForm((prev) => ({ ...prev, reason: event.target.value }))}
            rows={3}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 transition focus:border-brownpos-500 focus:outline-none focus:ring-2 focus:ring-brownpos-200/70"
            placeholder="Why are you adjusting this stock?"
          />
        </label>

        <ErrorMessage message={errorMessage} />

        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={submitting}>
            {submitting ? "Saving..." : "Save Adjustment"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export default InventoryAdjustmentModal;

