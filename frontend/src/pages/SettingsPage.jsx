import { useState } from "react";
import { useAuth } from "../context/AuthContext";

const initialRegisterForm = {
  name: "",
  email: "",
  password: "",
  role: "CASHIER"
};

function SettingsPage() {
  const { user, register } = useAuth();
  const isAdmin = user?.role === "ADMIN";

  const [form, setForm] = useState(initialRegisterForm);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const onChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMessage("");
    setError("");
    try {
      await register(form);
      setMessage("User account created successfully.");
      setForm(initialRegisterForm);
    } catch (err) {
      setError(err?.response?.data?.message || "Failed to create user.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-soft">
        <h3 className="text-lg font-semibold text-ink">Profile</h3>
        <div className="mt-3 grid gap-2 text-sm text-slate-700">
          <p>
            <span className="font-medium">Name:</span> {user?.name}
          </p>
          <p>
            <span className="font-medium">Email:</span> {user?.email}
          </p>
          <p>
            <span className="font-medium">Role:</span> {user?.role}
          </p>
        </div>
      </div>

      {isAdmin ? (
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-soft">
          <h3 className="text-lg font-semibold text-ink">Create New User (Register)</h3>
          <p className="mt-1 text-sm text-slate-500">Only ADMIN can create new cashier/admin accounts.</p>

          <form onSubmit={onSubmit} className="mt-4 grid gap-3 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm">Name</label>
              <input name="name" value={form.name} onChange={onChange} required className="w-full rounded-md border border-slate-300 px-3 py-2" />
            </div>
            <div>
              <label className="mb-1 block text-sm">Email</label>
              <input
                type="email"
                name="email"
                value={form.email}
                onChange={onChange}
                required
                className="w-full rounded-md border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm">Password</label>
              <input
                type="password"
                name="password"
                value={form.password}
                onChange={onChange}
                required
                className="w-full rounded-md border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm">Role</label>
              <select name="role" value={form.role} onChange={onChange} className="w-full rounded-md border border-slate-300 px-3 py-2">
                <option value="CASHIER">Cashier</option>
                <option value="ADMIN">Admin</option>
              </select>
            </div>
            <div className="md:col-span-2">
              <button
                disabled={saving}
                className="rounded-md bg-brownpos-600 px-4 py-2 text-sm font-medium text-white hover:bg-brownpos-700 disabled:opacity-50"
              >
                {saving ? "Creating..." : "Create User"}
              </button>
            </div>
          </form>

          {message && <p className="mt-3 text-sm text-green-700">{message}</p>}
          {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-600 shadow-soft">
          Register settings are only available for ADMIN users.
        </div>
      )}
    </div>
  );
}

export default SettingsPage;
