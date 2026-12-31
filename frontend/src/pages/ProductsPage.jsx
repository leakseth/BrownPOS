import { useEffect, useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { productApi } from "../api/productApi";
import { categoryApi } from "../api/categoryApi";
import { useAuth } from "../context/AuthContext";
import { formatCurrency, formatDateTime } from "../utils/format";
import { normalizePageResponse } from "../utils/pageResponse";
import { getErrorMessage } from "../utils/error";
import Button from "../components/Button";
import ConfirmDialog from "../components/ConfirmDialog";
import ErrorMessage from "../components/ErrorMessage";
import FilterCard from "../components/FilterCard";
import Input from "../components/Input";
import Loading from "../components/Loading";
import Modal from "../components/Modal";
import PageHeader from "../components/PageHeader";
import Pagination from "../components/Pagination";
import Select from "../components/Select";
import StatusBadge from "../components/StatusBadge";
import Table from "../components/Table";

const initialForm = {
  name: "",
  categoryId: "",
  sku: "",
  barcode: "",
  description: "",
  price: "",
  costPrice: "",
  stockQuantity: "",
  lowStockAlert: "5",
  imageUrl: "",
  status: "ACTIVE"
};

function ProductsPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === "ADMIN";

  const [productsPage, setProductsPage] = useState({
    content: [],
    page: 0,
    size: 10,
    totalElements: 0,
    totalPages: 0,
    last: true
  });
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tableError, setTableError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const [filters, setFilters] = useState({
    keyword: "",
    categoryId: "",
    status: ""
  });

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [form, setForm] = useState(initialForm);
  const [formErrors, setFormErrors] = useState({});
  const [submitError, setSubmitError] = useState("");
  const [saving, setSaving] = useState(false);

  const [productToDelete, setProductToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    loadCategories();
    loadProducts(0, 10);
  }, []);

  const categoryOptions = useMemo(
    () =>
      categories.map((category) => ({
        value: String(category.id),
        label: category.name
      })),
    [categories]
  );

  const loadCategories = async () => {
    try {
      const response = await categoryApi.getAll();
      setCategories(response.data || []);
    } catch {
      // Category filter is optional; ignore if this call fails.
    }
  };

  const loadProducts = async (page = 0, size = productsPage.size, filtersArg = filters) => {
    setLoading(true);
    setTableError("");

    try {
      const response = await productApi.getProducts({
        page,
        size,
        keyword: filtersArg.keyword.trim() || undefined,
        categoryId: filtersArg.categoryId || undefined,
        status: filtersArg.status || undefined
      });
      setProductsPage(normalizePageResponse(response.data, page, size));
    } catch (error) {
      setTableError(getErrorMessage(error, "Failed to load products."));
    } finally {
      setLoading(false);
    }
  };

  const handleFilterChange = (event) => {
    const { name, value } = event.target;
    setFilters((prev) => ({ ...prev, [name]: value }));
  };

  const applyFilters = () => {
    loadProducts(0, productsPage.size, filters);
  };

  const resetFilters = () => {
    const resetState = { keyword: "", categoryId: "", status: "" };
    setFilters(resetState);
    loadProducts(0, productsPage.size, resetState);
  };

  const openCreateModal = () => {
    setSuccessMessage("");
    setEditingProduct(null);
    setForm(initialForm);
    setFormErrors({});
    setSubmitError("");
    setIsFormOpen(true);
  };

  const openEditModal = (product) => {
    setSuccessMessage("");
    setEditingProduct(product);
    setForm({
      name: product.name || "",
      categoryId: String(product.categoryId || ""),
      sku: product.sku || "",
      barcode: product.barcode || "",
      description: product.description || "",
      price: product.price != null ? String(product.price) : "",
      costPrice: product.costPrice != null ? String(product.costPrice) : "",
      stockQuantity: product.stockQuantity != null ? String(product.stockQuantity) : "",
      lowStockAlert: product.reorderLevel != null ? String(product.reorderLevel) : "5",
      imageUrl: product.imageUrl || "",
      status: product.status || "ACTIVE"
    });
    setFormErrors({});
    setSubmitError("");
    setIsFormOpen(true);
  };

  const closeFormModal = () => {
    setIsFormOpen(false);
    setEditingProduct(null);
    setForm(initialForm);
    setFormErrors({});
    setSubmitError("");
  };

  const handleFormChange = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setFormErrors((prev) => ({ ...prev, [name]: "" }));
  };

  const validateProductForm = () => {
    const errors = {};

    if (!form.name.trim()) {
      errors.name = "Product name is required.";
    }
    if (!form.categoryId) {
      errors.categoryId = "Category is required.";
    }
    if (!form.sku.trim()) {
      errors.sku = "SKU is required.";
    }
    if (form.price === "" || Number(form.price) <= 0) {
      errors.price = "Price must be greater than 0.";
    }
    if (form.stockQuantity === "" || Number(form.stockQuantity) < 0) {
      errors.stockQuantity = "Stock quantity cannot be negative.";
    }
    if (form.lowStockAlert === "" || Number(form.lowStockAlert) < 0) {
      errors.lowStockAlert = "Low stock alert cannot be negative.";
    }
    if (form.costPrice !== "" && Number(form.costPrice) < 0) {
      errors.costPrice = "Cost price cannot be negative.";
    }

    return errors;
  };

  const handleFormSubmit = async (event) => {
    event.preventDefault();
    const errors = validateProductForm();
    setFormErrors(errors);
    setSubmitError("");

    if (Object.keys(errors).length > 0) {
      return;
    }

    const payload = {
      name: form.name.trim(),
      categoryId: Number(form.categoryId),
      sku: form.sku.trim(),
      barcode: form.barcode.trim() || null,
      description: form.description.trim() || null,
      imageUrl: form.imageUrl.trim() || null,
      price: Number(form.price),
      costPrice: form.costPrice === "" ? null : Number(form.costPrice),
      stockQuantity: Number(form.stockQuantity),
      reorderLevel: Number(form.lowStockAlert),
      status: form.status || "ACTIVE"
    };

    setSaving(true);
    try {
      if (editingProduct) {
        await productApi.update(editingProduct.id, payload);
        setSuccessMessage("Product updated successfully.");
      } else {
        await productApi.create(payload);
        setSuccessMessage("Product created successfully.");
      }
      closeFormModal();
      loadProducts(productsPage.page, productsPage.size);
    } catch (error) {
      setSubmitError(getErrorMessage(error, "Failed to save product."));
    } finally {
      setSaving(false);
    }
  };

  const confirmDeleteProduct = (product) => {
    setProductToDelete(product);
    setSubmitError("");
  };

  const handleDeleteProduct = async () => {
    if (!productToDelete) {
      return;
    }

    setDeleting(true);
    try {
      await productApi.remove(productToDelete.id);
      setSuccessMessage("Product deleted successfully.");
      setProductToDelete(null);
      const isLastItemOnPage = productsPage.content.length === 1 && productsPage.page > 0;
      const targetPage = isLastItemOnPage ? productsPage.page - 1 : productsPage.page;
      loadProducts(targetPage, productsPage.size);
    } catch (error) {
      setTableError(getErrorMessage(error, "Failed to delete product."));
      setSuccessMessage("");
    } finally {
      setDeleting(false);
    }
  };

  const columns = [
    {
      key: "name",
      title: "Product",
      render: (product) => (
        <div className="flex items-center gap-3">
          {product.imageUrl ? (
            <img
              src={product.imageUrl}
              alt={product.name}
              className="h-10 w-10 shrink-0 rounded-lg border border-slate-200 object-cover"
            />
          ) : (
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brownpos-50 text-xs font-bold text-brownpos-700">
              {(product.name || "P").slice(0, 2).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <p className="truncate font-semibold text-slate-800">{product.name}</p>
            <p className="text-xs text-slate-500">
              SKU: {product.sku}
              {product.barcode ? ` · Barcode: ${product.barcode}` : ""}
            </p>
          </div>
        </div>
      )
    },
    { key: "categoryName", title: "Category" },
    {
      key: "price",
      title: "Price",
      className: "text-right",
      cellClassName: "text-right font-medium",
      render: (product) => formatCurrency(product.price)
    },
    {
      key: "stock",
      title: "Stock",
      render: (product) => {
        const reorderLevel = Number(product.reorderLevel ?? 5);
        const isLow = Number(product.stockQuantity ?? 0) <= reorderLevel;

        return (
          <div>
            <p className="font-medium text-slate-700">{product.stockQuantity}</p>
            {isLow && <StatusBadge value="LOW_STOCK" />}
          </div>
        );
      }
    },
    {
      key: "status",
      title: "Status",
      render: (product) => <StatusBadge value={product.status} />
    },
    {
      key: "createdDate",
      title: "Created",
      render: (product) => <span className="text-xs text-slate-600">{formatDateTime(product.createdDate)}</span>
    }
  ];

  if (isAdmin) {
    columns.push({
      key: "actions",
      title: "Actions",
      className: "text-right",
      cellClassName: "whitespace-nowrap text-right",
      render: (product) => (
        <div className="flex items-center justify-end gap-2">
          <Button variant="ghost" size="sm" onClick={() => openEditModal(product)}>
            Edit
          </Button>
          <Button variant="danger" size="sm" onClick={() => confirmDeleteProduct(product)}>
            Delete
          </Button>
        </div>
      )
    });
  }

  return (
    <section className="space-y-5">
      <PageHeader
        title="Products"
        subtitle="Manage products, stock, and category assignments."
        actions={
          isAdmin ? (
            <Button onClick={openCreateModal}>
              <Plus className="mr-1 h-4 w-4" />
              Add Product
            </Button>
          ) : null
        }
      />

      <FilterCard title="Product Filters" contentClassName="grid gap-3 md:grid-cols-4">
        <Input
          label="Search"
          name="keyword"
          value={filters.keyword}
          onChange={handleFilterChange}
          placeholder="Name or SKU"
        />
        <Select
          label="Category"
          name="categoryId"
          value={filters.categoryId}
          onChange={handleFilterChange}
          options={categoryOptions}
          placeholder="All categories"
        />
        <Select
          label="Status"
          name="status"
          value={filters.status}
          onChange={handleFilterChange}
          options={[
            { value: "ACTIVE", label: "Active" },
            { value: "INACTIVE", label: "Inactive" }
          ]}
          placeholder="All status"
        />
        <div className="flex items-end gap-2">
          <Button className="flex-1" onClick={applyFilters}>
            Apply
          </Button>
          <Button variant="secondary" className="flex-1" onClick={resetFilters}>
            Reset
          </Button>
        </div>
      </FilterCard>

      {successMessage && <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">{successMessage}</div>}
      <ErrorMessage message={tableError} />

      {loading && productsPage.content.length === 0 ? (
        <Loading text="Loading products..." />
      ) : (
        <>
          <Table
            columns={columns}
            rows={productsPage.content}
            loading={loading}
            emptyText="No products found for current filters."
          />
          <Pagination
            page={productsPage.page}
            size={productsPage.size}
            totalPages={productsPage.totalPages}
            totalElements={productsPage.totalElements}
            onPageChange={(nextPage) => loadProducts(nextPage, productsPage.size)}
          />
        </>
      )}

      <Modal isOpen={isFormOpen} title={editingProduct ? "Edit Product" : "Add Product"} onClose={closeFormModal}>
        <form className="space-y-4" onSubmit={handleFormSubmit}>
          <div className="grid gap-3 md:grid-cols-2">
            <Input
              label="Product Name"
              name="name"
              value={form.name}
              onChange={handleFormChange}
              error={formErrors.name}
              required
            />
            <Select
              label="Category"
              name="categoryId"
              value={form.categoryId}
              onChange={handleFormChange}
              options={categoryOptions}
              error={formErrors.categoryId}
              placeholder="Select category"
              required
            />
            <Input
              label="SKU"
              name="sku"
              value={form.sku}
              onChange={handleFormChange}
              error={formErrors.sku}
              required
            />
            <Input label="Barcode" name="barcode" value={form.barcode} onChange={handleFormChange} />
            <Input
              label="Price"
              name="price"
              type="number"
              min="0"
              step="0.01"
              value={form.price}
              onChange={handleFormChange}
              error={formErrors.price}
              required
            />
            <Input
              label="Cost Price"
              name="costPrice"
              type="number"
              min="0"
              step="0.01"
              value={form.costPrice}
              onChange={handleFormChange}
              error={formErrors.costPrice}
            />
            <Input
              label="Stock Quantity"
              name="stockQuantity"
              type="number"
              min="0"
              value={form.stockQuantity}
              onChange={handleFormChange}
              error={formErrors.stockQuantity}
              required
            />
            <Input
              label="Low Stock Alert"
              name="lowStockAlert"
              type="number"
              min="0"
              value={form.lowStockAlert}
              onChange={handleFormChange}
              error={formErrors.lowStockAlert}
              required
            />
            <Input label="Image URL" name="imageUrl" value={form.imageUrl} onChange={handleFormChange} />
            <Select
              label="Status"
              name="status"
              value={form.status}
              onChange={handleFormChange}
              options={[
                { value: "ACTIVE", label: "Active" },
                { value: "INACTIVE", label: "Inactive" }
              ]}
              placeholder="Select status"
              required
            />
            <Input
              label="Description"
              name="description"
              value={form.description}
              onChange={handleFormChange}
              className="md:col-span-2"
            />
          </div>

          {form.imageUrl.trim() && (
            <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
              <img
                src={form.imageUrl.trim()}
                alt="Product preview"
                className="h-16 w-16 rounded-lg border border-slate-200 bg-white object-cover"
              />
              <div className="text-xs text-slate-600">
                <p className="font-semibold text-slate-800">Image Preview</p>
                <p className="mt-0.5 text-slate-500">This thumbnail will appear on Products and POS Checkout cards.</p>
              </div>
            </div>
          )}

          <ErrorMessage message={submitError} />

          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={closeFormModal}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : editingProduct ? "Update Product" : "Create Product"}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(productToDelete)}
        title="Delete Product"
        message={`Are you sure you want to delete "${productToDelete?.name}"?`}
        confirmLabel="Delete"
        onConfirm={handleDeleteProduct}
        onCancel={() => setProductToDelete(null)}
        loading={deleting}
      />
    </section>
  );
}

export default ProductsPage;
