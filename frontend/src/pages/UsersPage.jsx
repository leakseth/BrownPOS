import { useEffect, useState } from "react";
import { KeyRound, Pencil, ShieldCheck, UserPlus } from "lucide-react";
import { userApi } from "../api/userApi";
import { authApi } from "../api/authApi";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import Button from "../components/Button";
import ErrorMessage from "../components/ErrorMessage";
import FilterCard from "../components/FilterCard";
import Input from "../components/Input";
import Modal from "../components/Modal";
import PageHeader from "../components/PageHeader";
import Pagination from "../components/Pagination";
import Select from "../components/Select";
import StatusBadge from "../components/StatusBadge";
import Table from "../components/Table";
import { getErrorMessage } from "../utils/error";
import { formatDateTime } from "../utils/format";
import { formatUserRole } from "../utils/formatters";
import { normalizePageResponse } from "../utils/pageResponse";

const initialCreateForm = { name: "", email: "", password: "", role: "CASHIER" };
const initialFilters = { keyword: "", role: "", active: "" };

function UsersPage() {
  const { user: currentUser } = useAuth();
  const toast = useToast();

  const [filters, setFilters] = useState(initialFilters);
  const [appliedFilters, setAppliedFilters] = useState(initialFilters);
  const [page, setPage] = useState(0);
  const [size] = useState(15);
  const [usersPage, setUsersPage] = useState({
    content: [],
    page: 0,
    size: 15,
    totalElements: 0,
    totalPages: 0,
    last: true
  });
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createForm, setCreateForm] = useState(initialCreateForm);
  const [createError, setCreateError] = useState("");
  const [creating, setCreating] = useState(false);

  const [editingUser, setEditingUser] = useState(null);
  const [editForm, setEditForm] = useState({ name: "", role: "CASHIER", active: true });
  const [editError, setEditError] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  const [resetUser, setResetUser] = useState(null);
  const [newPassword, setNewPassword] = useState("");
  const [resetError, setResetError] = useState("");
  const [resetting, setResetting] = useState(false);

  const [pinUser, setPinUser] = useState(null);
  const [managerPin, setManagerPin] = useState("");
  const [pinError, setPinError] = useState("");
  const [savingPin, setSavingPin] = useState(false);

  useEffect(() => {
    loadUsers();
  }, [page, appliedFilters]);

  const loadUsers = async () => {
    setLoading(true);
    setErrorMessage("");
    try {
      const response = await userApi.getUsers({
        page,
        size,
        keyword: appliedFilters.keyword.trim() || undefined,
        role: appliedFilters.role || undefined,
        active:
          appliedFilters.active === ""
            ? undefined
            : appliedFilters.active === "true"
      });
      setUsersPage(normalizePageResponse(response.data, page, size));
    } catch (error) {
      setErrorMessage(getErrorMessage(error, "Failed to load staff accounts."));
    } finally {
      setLoading(false);
    }
  };

  const handleCreateUser = async (event) => {
    event.preventDefault();
    setCreateError("");
    setCreating(true);
    try {
      await authApi.register({
        name: createForm.name.trim(),
        email: createForm.email.trim(),
        password: createForm.password,
        role: createForm.role
      });
      toast.success(`Created account for ${createForm.name.trim()}.`, "Staff Added");
      setShowCreateModal(false);
      setCreateForm(initialCreateForm);
      loadUsers();
    } catch (error) {
      setCreateError(getErrorMessage(error, "Failed to create user."));
    } finally {
      setCreating(false);
    }
  };

  const openEditModal = (staff) => {
    setEditingUser(staff);
    setEditForm({
      name: staff.name || "",
      role: staff.role || "CASHIER",
      active: Boolean(staff.active)
    });
    setEditError("");
  };

  const handleUpdateUser = async (event) => {
    event.preventDefault();
    if (!editingUser) {
      return;
    }
    setEditError("");
    setSavingEdit(true);
    try {
      await userApi.updateUser(editingUser.id, {
        name: editForm.name.trim(),
        role: editForm.role,
        active: Boolean(editForm.active)
      });
      toast.success(`Updated ${editForm.name.trim()}.`, "Staff Updated");
      setEditingUser(null);
      loadUsers();
    } catch (error) {
      setEditError(getErrorMessage(error, "Failed to update user."));
    } finally {
      setSavingEdit(false);
    }
  };

  const handleResetPassword = async (event) => {
    event.preventDefault();
    if (!resetUser) {
      return;
    }
    if (newPassword.length < 6) {
      setResetError("Password must be at least 6 characters.");
      return;
    }
    setResetError("");
    setResetting(true);
    try {
      await userApi.resetPassword(resetUser.id, newPassword);
      toast.success(`Password reset for ${resetUser.email}.`, "Password Reset");
      setResetUser(null);
      setNewPassword("");
    } catch (error) {
      setResetError(getErrorMessage(error, "Failed to reset password."));
    } finally {
      setResetting(false);
    }
  };

  const handleSetManagerPin = async (event) => {
    event.preventDefault();
    if (!pinUser) {
      return;
    }
    if (!/^\d{4,6}$/.test(managerPin.trim())) {
      setPinError("Manager PIN must be 4 to 6 digits (numbers only).");
      return;
    }
    setPinError("");
    setSavingPin(true);
    try {
      await userApi.setManagerPin(pinUser.id, managerPin.trim());
      toast.success(`Manager PIN saved for ${pinUser.name}.`, "Manager PIN Updated");
      setPinUser(null);
      setManagerPin("");
      loadUsers();
    } catch (error) {
      setPinError(getErrorMessage(error, "Failed to update Manager PIN."));
    } finally {
      setSavingPin(false);
    }
  };

  const columns = [
    {
      key: "name",
      title: "Staff Member",
      render: (staff) => (
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brownpos-100 text-xs font-bold text-brownpos-800">
            {(staff.name || "U").slice(0, 2).toUpperCase()}
          </div>
          <div>
            <p className="font-semibold text-slate-800">
              {staff.name}
              {currentUser?.id === staff.id && (
                <span className="ml-2 rounded-full bg-brownpos-50 px-2 py-0.5 text-[10px] font-bold uppercase text-brownpos-700">
                  You
                </span>
              )}
            </p>
            <p className="text-xs text-slate-500">{staff.email}</p>
          </div>
        </div>
      )
    },
    {
      key: "role",
      title: "Role",
      render: (staff) => (
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
              staff.role === "ADMIN"
                ? "bg-purple-50 text-purple-700 ring-1 ring-purple-200"
                : "bg-sky-50 text-sky-700 ring-1 ring-sky-200"
            }`}
          >
            {formatUserRole(staff.role)}
          </span>
          {staff.role === "ADMIN" && staff.hasPin && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 ring-1 ring-emerald-200">
              <ShieldCheck className="h-3 w-3" />
              PIN Set
            </span>
          )}
        </div>
      )
    },
    {
      key: "active",
      title: "Status",
      render: (staff) => <StatusBadge value={staff.active ? "ACTIVE" : "INACTIVE"} />
    },
    {
      key: "lastLoginAt",
      title: "Last Login",
      render: (staff) => <span className="text-xs text-slate-600">{formatDateTime(staff.lastLoginAt)}</span>
    },
    {
      key: "createdDate",
      title: "Created",
      render: (staff) => <span className="text-xs text-slate-500">{formatDateTime(staff.createdDate)}</span>
    },
    {
      key: "actions",
      title: "Actions",
      className: "text-right",
      cellClassName: "whitespace-nowrap text-right",
      render: (staff) => (
        <div className="flex items-center justify-end gap-1.5">
          <Button variant="secondary" size="sm" onClick={() => openEditModal(staff)}>
            <Pencil className="mr-1 h-3.5 w-3.5" />
            Edit
          </Button>
          {staff.role === "ADMIN" && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setPinUser(staff);
                setManagerPin("");
                setPinError("");
              }}
            >
              <ShieldCheck className="mr-1 h-3.5 w-3.5" />
              {staff.hasPin ? "Change PIN" : "Set PIN"}
            </Button>
          )}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setResetUser(staff);
              setNewPassword("");
              setResetError("");
            }}
          >
            <KeyRound className="mr-1 h-3.5 w-3.5" />
            Reset Password
          </Button>
        </div>
      )
    }
  ];

  return (
    <section className="space-y-5">
      <PageHeader
        title="Staff & Users"
        subtitle="Manage admin and cashier accounts, roles, account status, and password resets."
        actions={
          <Button
            onClick={() => {
              setCreateForm(initialCreateForm);
              setCreateError("");
              setShowCreateModal(true);
            }}
          >
            <UserPlus className="mr-1.5 h-4 w-4" />
            Add Staff
          </Button>
        }
      />

      <ErrorMessage message={errorMessage} />

      <FilterCard title="Filter Staff">
        <div className="grid gap-3 md:grid-cols-4">
          <Input
            label="Search"
            value={filters.keyword}
            onChange={(event) => setFilters((prev) => ({ ...prev, keyword: event.target.value }))}
            placeholder="Name or email..."
          />
          <Select
            label="Role"
            value={filters.role}
            onChange={(event) => setFilters((prev) => ({ ...prev, role: event.target.value }))}
            options={[
              { value: "ADMIN", label: "Admin" },
              { value: "CASHIER", label: "Cashier" }
            ]}
            placeholder="All roles"
          />
          <Select
            label="Status"
            value={filters.active}
            onChange={(event) => setFilters((prev) => ({ ...prev, active: event.target.value }))}
            options={[
              { value: "true", label: "Active" },
              { value: "false", label: "Inactive" }
            ]}
            placeholder="All statuses"
          />
          <div className="flex items-end gap-2">
            <Button
              onClick={() => {
                setPage(0);
                setAppliedFilters({ ...filters });
              }}
            >
              Apply
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setPage(0);
                setFilters(initialFilters);
                setAppliedFilters(initialFilters);
              }}
            >
              Reset
            </Button>
          </div>
        </div>
      </FilterCard>

      <Table
        columns={columns}
        rows={usersPage.content}
        loading={loading}
        loadingText="Loading staff accounts..."
        emptyTitle="No staff accounts found"
        emptyText="Try adjusting filters or add a new staff member."
      />

      <Pagination
        page={usersPage.page}
        size={usersPage.size}
        totalPages={usersPage.totalPages}
        totalElements={usersPage.totalElements}
        onPageChange={setPage}
      />

      <Modal
        isOpen={showCreateModal}
        title="Add New Staff Account"
        subtitle="Create a new ADMIN or CASHIER login."
        onClose={() => setShowCreateModal(false)}
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleCreateUser} className="space-y-4">
          <Input
            label="Full Name"
            value={createForm.name}
            onChange={(event) => setCreateForm((prev) => ({ ...prev, name: event.target.value }))}
            required
          />
          <Input
            label="Email"
            type="email"
            value={createForm.email}
            onChange={(event) => setCreateForm((prev) => ({ ...prev, email: event.target.value }))}
            required
          />
          <Select
            label="Role"
            value={createForm.role}
            onChange={(event) => setCreateForm((prev) => ({ ...prev, role: event.target.value }))}
            options={[
              { value: "CASHIER", label: "Cashier" },
              { value: "ADMIN", label: "Admin" }
            ]}
            required
          />
          <Input
            label="Password"
            type="password"
            minLength={6}
            value={createForm.password}
            onChange={(event) => setCreateForm((prev) => ({ ...prev, password: event.target.value }))}
            required
          />
          <ErrorMessage message={createError} />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setShowCreateModal(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={creating}>
              {creating ? "Creating..." : "Create Account"}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(editingUser)}
        title="Edit Staff Account"
        subtitle={editingUser?.email || ""}
        onClose={() => setEditingUser(null)}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleUpdateUser} className="space-y-4">
          <Input
            label="Full Name"
            value={editForm.name}
            onChange={(event) => setEditForm((prev) => ({ ...prev, name: event.target.value }))}
            required
          />
          <Select
            label="Role"
            value={editForm.role}
            onChange={(event) => setEditForm((prev) => ({ ...prev, role: event.target.value }))}
            options={[
              { value: "CASHIER", label: "Cashier" },
              { value: "ADMIN", label: "Admin" }
            ]}
            required
          />
          <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-medium text-slate-700">
            <input
              type="checkbox"
              checked={Boolean(editForm.active)}
              onChange={(event) => setEditForm((prev) => ({ ...prev, active: event.target.checked }))}
              className="h-4 w-4 rounded border-slate-300 text-brownpos-600 focus:ring-brownpos-400"
            />
            Account Active (unchecked users are immediately blocked from API access)
          </label>
          <ErrorMessage message={editError} />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setEditingUser(null)}>
              Cancel
            </Button>
            <Button type="submit" disabled={savingEdit}>
              {savingEdit ? "Saving..." : "Save Changes"}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(resetUser)}
        title="Reset Staff Password"
        subtitle={`Set a new password for ${resetUser?.name || ""} (${resetUser?.email || ""})`}
        onClose={() => setResetUser(null)}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleResetPassword} className="space-y-4">
          <Input
            label="New Password"
            type="password"
            minLength={6}
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
            placeholder="Minimum 6 characters"
            required
          />
          <ErrorMessage message={resetError} />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setResetUser(null)}>
              Cancel
            </Button>
            <Button type="submit" disabled={resetting}>
              {resetting ? "Resetting..." : "Reset Password"}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(pinUser)}
        title="Set Manager Approval PIN"
        subtitle={`Configure a 4–6 digit PIN for ${pinUser?.name || ""} to approve cashier voids & refunds.`}
        onClose={() => setPinUser(null)}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSetManagerPin} className="space-y-4">
          <Input
            label="Manager PIN (4–6 digits)"
            type="password"
            inputMode="numeric"
            pattern="\d{4,6}"
            maxLength={6}
            value={managerPin}
            onChange={(event) => setManagerPin(event.target.value.replace(/\D/g, ""))}
            placeholder="e.g. 1234"
            helperText="Stored securely using BCrypt hashing."
            required
          />
          <ErrorMessage message={pinError} />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setPinUser(null)}>
              Cancel
            </Button>
            <Button type="submit" disabled={savingPin}>
              {savingPin ? "Saving PIN..." : "Save Manager PIN"}
            </Button>
          </div>
        </form>
      </Modal>
    </section>
  );
}

export default UsersPage;
