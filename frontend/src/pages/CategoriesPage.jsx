import { useEffect, useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { categoryApi } from "../api/categoryApi";
import { useAuth } from "../context/AuthContext";
import { formatDateTime } from "../utils/format";
import { getErrorMessage } from "../utils/error";
import Button from "../components/Button";
import ConfirmDialog from "../components/ConfirmDialog";
import ErrorMessage from "../components/ErrorMessage";
import FilterCard from "../components/FilterCard";
import Input from "../components/Input";
import Loading from "../components/Loading";
import Modal from "../components/Modal";
import PageHeader from "../components/PageHeader";
import Select from "../components/Select";
import StatusBadge from "../components/StatusBadge";
import Table from "../components/Table";

const initialForm = {
  name: "",
  description: "",
  status: "ACTIVE"
};

function CategoriesPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === "ADMIN";

  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [tableError, setTableError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [form, setForm] = useState(initialForm);
  const [formErrors, setFormErrors] = useState({});
  const [submitError, setSubmitError] = useState("");
  const [saving, setSaving] = useState(false);

  const [categoryToDelete, setCategoryToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    loadCategories();
  }, []);

  const filteredCategories = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    if (!keyword) {
      return categories;
    }

    return categories.filter((category) => {
      return (
        category.name?.toLowerCase().includes(keyword) ||
        category.description?.toLowerCase().includes(keyword) ||
        category.status?.toLowerCase().includes(keyword)
      );
    });
  }, [categories, search]);

  const loadCategories = async () => {
    setLoading(true);
    setTableError("");

    try {
      const response = await categoryApi.getAll();
      setCategories(response.data || []);
    } catch (error) {
      setTableError(getErrorMessage(error, "Failed to load categories."));
    } finally {
      setLoading(false);
    }
  };

  const openCreateModal = () => {
    setSuccessMessage("");
    setEditingCategory(null);
    setForm(initialForm);
    setFormErrors({});
    setSubmitError("");
    setIsFormOpen(true);
  };

  const openEditModal = (category) => {
    setSuccessMessage("");
    setEditingCategory(category);
    setForm({
      name: category.name || "",
      description: category.description || "",
      status: category.status || "ACTIVE"
    });
    setFormErrors({});
    setSubmitError("");
    setIsFormOpen(true);
  };

  const closeFormModal = () => {
    setIsFormOpen(false);
    setEditingCategory(null);
    setForm(initialForm);
    setFormErrors({});
    setSubmitError("");
  };

  const handleFormChange = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setFormErrors((prev) => ({ ...prev, [name]: "" }));
  };

  const validateForm = () => {
    const errors = {};
    if (!form.name.trim()) {
      errors.name = "Category name is required.";
    }
    if (!form.status) {
      errors.status = "Status is required.";
    }
    return errors;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const errors = validateForm();
    setFormErrors(errors);
    setSubmitError("");

    if (Object.keys(errors).length > 0) {
      return;
    }

    const payload = {
      name: form.name.trim(),
      description: form.description?.trim() || "",
      status: form.status
    };

    setSaving(true);
    try {
      if (editingCategory) {
        await categoryApi.update(editingCategory.id, payload);
        setSuccessMessage("Category updated successfully.");
      } else {
        await categoryApi.create(payload);
        setSuccessMessage("Category created successfully.");
      }
      closeFormModal();
      loadCategories();
    } catch (error) {
      setSubmitError(getErrorMessage(error, "Failed to save category."));
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCategory = async () => {
    if (!categoryToDelete) {
      return;
    }

    setDeleting(true);
    setTableError("");
    try {
      const response = await categoryApi.remove(categoryToDelete.id);
      const action = response?.data?.data?.action;
      const message =
        response?.data?.message ||
        response?.data?.data?.message ||
        (action === "DEACTIVATED"
          ? "Category is used by products, so it was deactivated instead of deleted."
          : "Category deleted successfully.");

      setSuccessMessage(message);
      setCategoryToDelete(null);
      loadCategories();
    } catch (error) {
      setSuccessMessage("");
      setTableError(getErrorMessage(error, "Failed to delete category."));
    } finally {
      setDeleting(false);
    }
  };

  const columns = [
    {
      key: "name",
      title: "Category",
      render: (category) => <span className="font-medium text-slate-800">{category.name}</span>
    },
    {
      key: "description",
      title: "Description",
      render: (category) => <span className="text-slate-700">{category.description || "-"}</span>
    },
    {
      key: "status",
      title: "Status",
      render: (category) => <StatusBadge value={category.status} />
    },
    {
      key: "createdDate",
      title: "Created",
      render: (category) => <span className="text-xs text-slate-600">{formatDateTime(category.createdDate)}</span>
    }
  ];

  if (isAdmin) {
    columns.push({
      key: "actions",
      title: "Actions",
      className: "text-right",
      cellClassName: "whitespace-nowrap text-right",
      render: (category) => (
        <div className="flex items-center justify-end gap-2">
          <Button variant="ghost" size="sm" onClick={() => openEditModal(category)}>
            Edit
          </Button>
          <Button variant="danger" size="sm" onClick={() => setCategoryToDelete(category)}>
            Delete
          </Button>
        </div>
      )
    });
  }

  return (
    <section className="space-y-5">
      <PageHeader
        title="Categories"
        subtitle="Organize products with active or inactive category statuses."
        actions={
          isAdmin ? (
            <Button onClick={openCreateModal}>
              <Plus className="mr-1 h-4 w-4" />
              Add Category
            </Button>
          ) : null
        }
      />

      <FilterCard title="Category Search">
        <Input label="Search Categories" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Name, description, status..." />
      </FilterCard>

      {successMessage && <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">{successMessage}</div>}
      <ErrorMessage message={tableError} />

      {loading ? (
        <Loading text="Loading categories..." />
      ) : (
        <Table columns={columns} rows={filteredCategories} emptyText="No categories found." />
      )}

      <Modal
        isOpen={isFormOpen}
        title={editingCategory ? "Edit Category" : "Add Category"}
        onClose={closeFormModal}
        maxWidth="max-w-xl"
      >
        <form className="space-y-4" onSubmit={handleSubmit}>
          <Input
            label="Category Name"
            name="name"
            value={form.name}
            onChange={handleFormChange}
            error={formErrors.name}
            required
          />
          <Input label="Description" name="description" value={form.description} onChange={handleFormChange} />
          <Select
            label="Status"
            name="status"
            value={form.status}
            onChange={handleFormChange}
            options={[
              { value: "ACTIVE", label: "Active" },
              { value: "INACTIVE", label: "Inactive" }
            ]}
            error={formErrors.status}
            placeholder="Select status"
            required
          />

          <ErrorMessage message={submitError} />

          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={closeFormModal}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : editingCategory ? "Update Category" : "Create Category"}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(categoryToDelete)}
        title="Delete Category"
        message={`Are you sure you want to delete "${categoryToDelete?.name}"? If products are using this category, it will be deactivated instead.`}
        confirmLabel="Delete"
        onConfirm={handleDeleteCategory}
        onCancel={() => setCategoryToDelete(null)}
        loading={deleting}
      />
    </section>
  );
}

export default CategoriesPage;
