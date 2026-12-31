import { useEffect, useState } from "react";
import { Pencil, Plus, SlidersHorizontal, Trash2 } from "lucide-react";
import { modifierApi } from "../api/modifierApi";
import { categoryApi } from "../api/categoryApi";
import { useStoreSettings } from "../context/StoreSettingsContext";
import { useToast } from "../context/ToastContext";
import Button from "../components/Button";
import ConfirmDialog from "../components/ConfirmDialog";
import EmptyState from "../components/EmptyState";
import ErrorMessage from "../components/ErrorMessage";
import Input from "../components/Input";
import Loading from "../components/Loading";
import Modal from "../components/Modal";
import PageHeader from "../components/PageHeader";
import Select from "../components/Select";
import StatusBadge from "../components/StatusBadge";
import { getErrorMessage } from "../utils/error";
import { formatCurrency } from "../utils/format";

function newOptionRow(index = 1) {
  return {
    id: null,
    name: "",
    priceDelta: "0",
    isDefault: false,
    sortOrder: index,
    status: "ACTIVE"
  };
}

const initialForm = {
  name: "",
  selectionType: "SINGLE",
  required: false,
  sortOrder: "1",
  status: "ACTIVE",
  categoryIds: [],
  options: [newOptionRow(1), newOptionRow(2)]
};

function ModifiersPage() {
  const { settings } = useStoreSettings();
  const toast = useToast();
  const currencyCode = settings?.currency || "USD";

  const [groups, setGroups] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState(null);
  const [form, setForm] = useState(initialForm);
  const [submitError, setSubmitError] = useState("");
  const [saving, setSaving] = useState(false);

  const [groupToDelete, setGroupToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    setErrorMessage("");
    try {
      const [modRes, catRes] = await Promise.all([
        modifierApi.getAll(),
        categoryApi.getAll()
      ]);
      setGroups(modRes.data || []);
      setCategories(catRes.data || []);
    } catch (error) {
      setErrorMessage(getErrorMessage(error, "Failed to load modifier groups."));
    } finally {
      setLoading(false);
    }
  };

  const openCreateModal = () => {
    setEditingGroup(null);
    setForm({
      ...initialForm,
      sortOrder: String(groups.length + 1),
      options: [newOptionRow(1), newOptionRow(2)]
    });
    setSubmitError("");
    setIsModalOpen(true);
  };

  const openEditModal = (group) => {
    setEditingGroup(group);
    setForm({
      name: group.name || "",
      selectionType: group.selectionType || "SINGLE",
      required: Boolean(group.required),
      sortOrder: String(group.sortOrder ?? 0),
      status: group.status || "ACTIVE",
      categoryIds: (group.categoryIds || []).map(Number),
      options: (group.options || []).length
        ? group.options.map((opt, idx) => ({
            id: opt.id ?? null,
            name: opt.name || "",
            priceDelta: opt.priceDelta != null ? String(opt.priceDelta) : "0",
            isDefault: Boolean(opt.isDefault),
            sortOrder: opt.sortOrder ?? idx + 1,
            status: opt.status || "ACTIVE"
          }))
        : [newOptionRow(1)]
    });
    setSubmitError("");
    setIsModalOpen(true);
  };

  const toggleCategory = (categoryId) => {
    setForm((prev) => {
      const exists = prev.categoryIds.includes(categoryId);
      return {
        ...prev,
        categoryIds: exists
          ? prev.categoryIds.filter((id) => id !== categoryId)
          : [...prev.categoryIds, categoryId]
      };
    });
  };

  const updateOption = (index, field, value) => {
    setForm((prev) => {
      const next = prev.options.map((opt, idx) => {
        if (idx === index) {
          return { ...opt, [field]: value };
        }
        // In SINGLE selection mode, only one default can be active
        if (field === "isDefault" && value === true && prev.selectionType === "SINGLE") {
          return { ...opt, isDefault: false };
        }
        return opt;
      });
      return { ...prev, options: next };
    });
  };

  const addOptionRow = () => {
    setForm((prev) => ({
      ...prev,
      options: [...prev.options, newOptionRow(prev.options.length + 1)]
    }));
  };

  const removeOptionRow = (index) => {
    setForm((prev) => {
      if (prev.options.length <= 1) {
        return prev;
      }
      return {
        ...prev,
        options: prev.options.filter((_, idx) => idx !== index)
      };
    });
  };

  const handleSave = async (event) => {
    event.preventDefault();
    setSubmitError("");

    if (!form.name.trim()) {
      setSubmitError("Group name is required.");
      return;
    }

    const cleanedOptions = form.options
      .map((opt, idx) => ({
        id: opt.id || null,
        name: String(opt.name || "").trim(),
        priceDelta: Number(opt.priceDelta || 0),
        isDefault: Boolean(opt.isDefault),
        sortOrder: idx + 1,
        status: opt.status || "ACTIVE"
      }))
      .filter((opt) => opt.name.length > 0);

    if (cleanedOptions.length === 0) {
      setSubmitError("Add at least one option with a name.");
      return;
    }

    for (const opt of cleanedOptions) {
      if (!Number.isFinite(opt.priceDelta) || opt.priceDelta < 0) {
        setSubmitError(`Price add-on cannot be negative for "${opt.name}".`);
        return;
      }
    }

    const payload = {
      name: form.name.trim(),
      selectionType: form.selectionType,
      required: Boolean(form.required),
      sortOrder: Number(form.sortOrder || 0),
      status: form.status || "ACTIVE",
      categoryIds: form.categoryIds,
      options: cleanedOptions
    };

    setSaving(true);
    try {
      if (editingGroup) {
        await modifierApi.update(editingGroup.id, payload);
        toast.success(`Updated modifier group "${payload.name}".`, "Modifiers Updated");
      } else {
        await modifierApi.create(payload);
        toast.success(`Created modifier group "${payload.name}".`, "Modifiers Created");
      }
      setIsModalOpen(false);
      await loadData();
    } catch (error) {
      setSubmitError(getErrorMessage(error, "Failed to save modifier group."));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!groupToDelete) {
      return;
    }
    setDeleting(true);
    try {
      await modifierApi.remove(groupToDelete.id);
      toast.info(`Deleted modifier group "${groupToDelete.name}".`, "Modifier Deleted");
      setGroupToDelete(null);
      await loadData();
    } catch (error) {
      setErrorMessage(getErrorMessage(error, "Failed to delete modifier group."));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <section className="space-y-5">
      <PageHeader
        title="Drink Modifiers & Add-ons"
        subtitle="Configure sizes, sugar/ice levels, and paid add-ons assigned to product categories."
        actions={
          <Button onClick={openCreateModal}>
            <Plus className="mr-1.5 h-4 w-4" />
            New Modifier Group
          </Button>
        }
      />

      <ErrorMessage message={errorMessage} />

      {loading ? (
        <Loading text="Loading modifier groups..." />
      ) : groups.length === 0 ? (
        <EmptyState
          title="No modifier groups yet"
          description="Create groups like Size, Sugar Level, Ice Level, or Add-ons and assign them to drink categories."
          action={
            <Button onClick={openCreateModal}>
              <Plus className="mr-1.5 h-4 w-4" />
              Create First Modifier Group
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {groups.map((group) => (
            <div
              key={group.id}
              className="flex flex-col justify-between rounded-2xl border border-brownpos-200/80 bg-white p-5"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brownpos-50 text-brownpos-700">
                      <SlidersHorizontal className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-bold text-ink">{group.name}</h3>
                        <StatusBadge value={group.status} size="sm" />
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {group.selectionType === "MULTIPLE" ? "Multi-select (Add-ons)" : "Single choice"}
                        {" · "}
                        {group.required ? "Required" : "Optional"}
                        {" · "}
                        Order #{group.sortOrder}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <Button variant="secondary" size="sm" onClick={() => openEditModal(group)}>
                      <Pencil className="mr-1 h-3.5 w-3.5" />
                      Edit
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setGroupToDelete(group)}
                      className="text-red-600 hover:bg-red-50 hover:text-red-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {(group.categoryNames || []).length > 0 ? (
                    group.categoryNames.map((catName) => (
                      <span
                        key={catName}
                        className="rounded-full bg-brownpos-50 px-2.5 py-0.5 text-[11px] font-semibold text-brownpos-700"
                      >
                        {catName}
                      </span>
                    ))
                  ) : (
                    <span className="text-xs italic text-slate-400">Not assigned to any category yet</span>
                  )}
                </div>

                <div className="mt-4 divide-y divide-slate-100 rounded-xl border border-slate-200 bg-slate-50/50">
                  {(group.options || []).map((option) => (
                    <div key={option.id} className="flex items-center justify-between px-3 py-2 text-xs">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-800">{option.name}</span>
                        {option.isDefault && (
                          <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                            Default
                          </span>
                        )}
                      </div>
                      <span className="font-bold text-brownpos-700">
                        {Number(option.priceDelta || 0) > 0
                          ? `+${formatCurrency(option.priceDelta, currencyCode)}`
                          : "Included"}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingGroup ? `Edit "${editingGroup.name}"` : "New Modifier Group"}
        subtitle="Define choices, extra charges, and which product categories use this group."
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="Group Name"
              value={form.name}
              onChange={(event) => setForm((prev) => ({ ...prev, name: event.target.value }))}
              placeholder="e.g. Size, Sugar Level, Add-ons"
              required
            />
            <Select
              label="Selection Type"
              value={form.selectionType}
              onChange={(event) => setForm((prev) => ({ ...prev, selectionType: event.target.value }))}
              options={[
                { value: "SINGLE", label: "Single Choice (Radio)" },
                { value: "MULTIPLE", label: "Multiple Choice (Checkboxes)" }
              ]}
            />
            <Input
              label="Display Order"
              type="number"
              min={0}
              value={form.sortOrder}
              onChange={(event) => setForm((prev) => ({ ...prev, sortOrder: event.target.value }))}
            />
            <Select
              label="Status"
              value={form.status}
              onChange={(event) => setForm((prev) => ({ ...prev, status: event.target.value }))}
              options={[
                { value: "ACTIVE", label: "Active" },
                { value: "INACTIVE", label: "Inactive" }
              ]}
            />
          </div>

          <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold text-slate-700">
            <input
              type="checkbox"
              checked={Boolean(form.required)}
              onChange={(event) => setForm((prev) => ({ ...prev, required: event.target.checked }))}
              className="h-4 w-4 rounded border-slate-300 text-brownpos-600"
            />
            Require cashier to select an option from this group before adding to cart
          </label>

          <div>
            <p className="mb-1.5 text-xs font-semibold text-slate-700">Assigned Categories</p>
            <div className="flex flex-wrap gap-2">
              {categories.map((cat) => {
                const selected = form.categoryIds.includes(Number(cat.id));
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => toggleCategory(Number(cat.id))}
                    className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                      selected
                        ? "border-brownpos-500 bg-brownpos-600 text-white"
                        : "border-slate-200 bg-white text-slate-700 hover:border-brownpos-300 hover:bg-brownpos-50"
                    }`}
                  >
                    {cat.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-700">Options & Add-on Prices</p>
              <Button type="button" variant="secondary" size="sm" onClick={addOptionRow}>
                <Plus className="mr-1 h-3.5 w-3.5" />
                Add Option
              </Button>
            </div>

            <div className="space-y-2">
              {form.options.map((opt, idx) => (
                <div
                  key={opt.id || `new-${idx}`}
                  className="grid items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/60 p-2.5 sm:grid-cols-[1fr_110px_auto_auto]"
                >
                  <input
                    type="text"
                    value={opt.name}
                    onChange={(event) => updateOption(idx, "name", event.target.value)}
                    placeholder="Option name (e.g. Large, Oat Milk)"
                    className="h-9 rounded-xl border border-slate-300 bg-white px-3 text-xs text-slate-900 focus:border-brownpos-500 focus:outline-none"
                  />
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={opt.priceDelta}
                    onChange={(event) => updateOption(idx, "priceDelta", event.target.value)}
                    placeholder="+0.00"
                    aria-label="Price add-on"
                    className="h-9 rounded-xl border border-slate-300 bg-white px-2.5 text-right text-xs font-semibold text-slate-900 focus:border-brownpos-500 focus:outline-none"
                  />
                  <label className="flex cursor-pointer items-center gap-1.5 px-1 text-xs font-medium text-slate-700">
                    <input
                      type="checkbox"
                      checked={Boolean(opt.isDefault)}
                      onChange={(event) => updateOption(idx, "isDefault", event.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-brownpos-600"
                    />
                    Default
                  </label>
                  <button
                    type="button"
                    onClick={() => removeOptionRow(idx)}
                    disabled={form.options.length <= 1}
                    aria-label="Remove option"
                    className="rounded-lg p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600 disabled:opacity-40"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <ErrorMessage message={submitError} />

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
            <Button type="button" variant="secondary" onClick={() => setIsModalOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : editingGroup ? "Save Changes" : "Create Group"}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(groupToDelete)}
        title="Delete Modifier Group"
        message={`Are you sure you want to delete "${groupToDelete?.name}"? Existing past receipts will keep their saved modifier snapshots.`}
        confirmText={deleting ? "Deleting..." : "Delete"}
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setGroupToDelete(null)}
      />
    </section>
  );
}

export default ModifiersPage;
