import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { customerApi } from "../api/customerApi";
import { useAuth } from "../context/AuthContext";
import { formatDateTime } from "../utils/format";
import { getErrorMessage } from "../utils/error";
import { normalizePageResponse } from "../utils/pageResponse";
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
  phone: "",
  email: "",
  address: "",
  status: "ACTIVE"
};

function CustomersPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === "ADMIN";

  const [customersPage, setCustomersPage] = useState({
    content: [],
    page: 0,
    size: 10,
    totalElements: 0,
    totalPages: 0,
    last: true
  });
  const [keyword, setKeyword] = useState("");
  const [loading, setLoading] = useState(true);
  const [tableError, setTableError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState(null);
  const [form, setForm] = useState(initialForm);
  const [formErrors, setFormErrors] = useState({});
  const [submitError, setSubmitError] = useState("");
  const [saving, setSaving] = useState(false);

  const [customerToDelete, setCustomerToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    loadCustomers(0, 10);
  }, []);

  const loadCustomers = async (page = 0, size = customersPage.size, keywordOverride = keyword) => {
    setLoading(true);
    setTableError("");

    try {
      const response = await customerApi.getCustomers({
        page,
        size,
        keyword: keywordOverride.trim() || undefined
      });
      setCustomersPage(normalizePageResponse(response.data, page, size));
    } catch (error) {
      setTableError(getErrorMessage(error, "Failed to load customers."));
    } finally {
      setLoading(false);
    }
  };

  const applySearch = () => {
    loadCustomers(0, customersPage.size, keyword);
  };

  const openCreateModal = () => {
    setSuccessMessage("");
    setEditingCustomer(null);
    setForm(initialForm);
    setFormErrors({});
    setSubmitError("");
    setIsFormOpen(true);
  };

  const openEditModal = (customer) => {
    setSuccessMessage("");
    setEditingCustomer(customer);
    setForm({
      name: customer.name || "",
      phone: customer.phone || "",
      email: customer.email || "",
      address: customer.address || "",
      status: customer.active ? "ACTIVE" : "INACTIVE"
    });
    setFormErrors({});
    setSubmitError("");
    setIsFormOpen(true);
  };

  const closeFormModal = () => {
    setIsFormOpen(false);
    setEditingCustomer(null);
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
      errors.name = "Customer name is required.";
    }

    if (form.email.trim()) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(form.email.trim())) {
        errors.email = "Please enter a valid email address.";
      }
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
      phone: form.phone.trim() || "",
      email: form.email.trim() || null,
      address: form.address.trim() || "",
      active: form.status === "ACTIVE"
    };

    setSaving(true);
    try {
      if (editingCustomer) {
        await customerApi.update(editingCustomer.id, payload);
        setSuccessMessage("Customer updated successfully.");
      } else {
        await customerApi.create(payload);
        setSuccessMessage("Customer created successfully.");
      }
      closeFormModal();
      loadCustomers(customersPage.page, customersPage.size);
    } catch (error) {
      setSubmitError(getErrorMessage(error, "Failed to save customer."));
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCustomer = async () => {
    if (!customerToDelete) {
      return;
    }

    setDeleting(true);
    try {
      await customerApi.remove(customerToDelete.id);
      setSuccessMessage("Customer deleted successfully.");
      setCustomerToDelete(null);
      const isLastItemOnPage = customersPage.content.length === 1 && customersPage.page > 0;
      const targetPage = isLastItemOnPage ? customersPage.page - 1 : customersPage.page;
      loadCustomers(targetPage, customersPage.size);
    } catch (error) {
      setTableError(getErrorMessage(error, "Failed to delete customer."));
      setSuccessMessage("");
    } finally {
      setDeleting(false);
    }
  };

  const columns = [
    {
      key: "name",
      title: "Customer",
      render: (customer) => <span className="font-medium text-slate-800">{customer.name}</span>
    },
    {
      key: "phone",
      title: "Phone",
      render: (customer) => customer.phone || "-"
    },
    {
      key: "email",
      title: "Email",
      render: (customer) => customer.email || "-"
    },
    {
      key: "address",
      title: "Address",
      render: (customer) => customer.address || "-"
    },
    {
      key: "status",
      title: "Status",
      render: (customer) => <StatusBadge value={customer.active ? "ACTIVE" : "INACTIVE"} />
    },
    {
      key: "createdDate",
      title: "Created",
      render: (customer) => <span className="text-xs text-slate-600">{formatDateTime(customer.createdDate)}</span>
    },
    {
      key: "actions",
      title: "Actions",
      className: "text-right",
      cellClassName: "whitespace-nowrap text-right",
      render: (customer) => (
        <div className="flex items-center justify-end gap-2">
          <Button variant="ghost" size="sm" onClick={() => openEditModal(customer)}>
            Edit
          </Button>
          {isAdmin && (
            <Button variant="danger" size="sm" onClick={() => setCustomerToDelete(customer)}>
              Delete
            </Button>
          )}
        </div>
      )
    }
  ];

  return (
    <section className="space-y-5">
      <PageHeader
        title="Customers"
        subtitle="Manage customer profiles for checkout and sales history tracking."
        actions={
          <Button onClick={openCreateModal}>
            <Plus className="mr-1 h-4 w-4" />
            Add Customer
          </Button>
        }
      />

      <FilterCard title="Customer Filters" contentClassName="grid gap-3 md:grid-cols-4">
        <Input
          className="md:col-span-3"
          label="Search"
          value={keyword}
          onChange={(event) => setKeyword(event.target.value)}
          placeholder="Name, phone, or email"
        />
        <div className="flex items-end gap-2">
          <Button className="flex-1" onClick={applySearch}>
            Search
          </Button>
          <Button
            variant="secondary"
            className="flex-1"
            onClick={() => {
              setKeyword("");
              loadCustomers(0, customersPage.size, "");
            }}
          >
            Reset
          </Button>
        </div>
      </FilterCard>

      {successMessage && <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">{successMessage}</div>}
      <ErrorMessage message={tableError} />

      {loading && customersPage.content.length === 0 ? (
        <Loading text="Loading customers..." />
      ) : (
        <>
          <Table columns={columns} rows={customersPage.content} loading={loading} emptyText="No customers found." />
          <Pagination
            page={customersPage.page}
            size={customersPage.size}
            totalPages={customersPage.totalPages}
            totalElements={customersPage.totalElements}
            onPageChange={(nextPage) => loadCustomers(nextPage, customersPage.size)}
          />
        </>
      )}

      <Modal isOpen={isFormOpen} title={editingCustomer ? "Edit Customer" : "Add Customer"} onClose={closeFormModal}>
        <form className="space-y-4" onSubmit={handleSubmit}>
          <div className="grid gap-3 md:grid-cols-2">
            <Input
              className="md:col-span-2"
              label="Customer Name"
              name="name"
              value={form.name}
              onChange={handleFormChange}
              error={formErrors.name}
              required
            />
            <Input label="Phone" name="phone" value={form.phone} onChange={handleFormChange} />
            <Input
              label="Email"
              name="email"
              type="email"
              value={form.email}
              onChange={handleFormChange}
              error={formErrors.email}
            />
            <Input className="md:col-span-2" label="Address" name="address" value={form.address} onChange={handleFormChange} />
            <Select
              className="md:col-span-2"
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
          </div>

          <ErrorMessage message={submitError} />

          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={closeFormModal}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : editingCustomer ? "Update Customer" : "Create Customer"}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(customerToDelete)}
        title="Delete Customer"
        message={`Are you sure you want to delete "${customerToDelete?.name}"?`}
        confirmLabel="Delete"
        onConfirm={handleDeleteCustomer}
        onCancel={() => setCustomerToDelete(null)}
        loading={deleting}
      />
    </section>
  );
}

export default CustomersPage;
