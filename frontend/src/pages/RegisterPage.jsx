import { useState } from "react";
import { useAuth } from "../context/AuthContext";

const initialForm = {
  name: "",
  email: "",
  password: "",
  role: "CASHIER"
};

function RegisterPage() {
  const { register } = useAuth();
  const [form, setForm] = useState(initialForm);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const onChange = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const onSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setSuccess("");
    setLoading(true);

    try {
      const response = await register(form);
      setSuccess(`User "${response?.user?.name || form.name}" registered successfully.`);
      setForm(initialForm);
    } catch (err) {
      setError(err?.response?.data?.message || "Failed to register user.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="max-w-3xl">
      <div className="rounded-2xl border border-brownpos-100 bg-white p-6 shadow-soft md:p-8">
        <h1 className="text-xl font-semibold text-ink">Register User</h1>
        <p className="mt-1 text-sm text-slate-500">Only ADMIN users can create new cashier/admin accounts.</p>

        <form onSubmit={onSubmit} className="mt-6 grid gap-4 md:grid-cols-2">
          <label className="text-sm md:col-span-2">
            <span className="mb-1 block font-medium text-slate-700">Full Name</span>
            <input
              name="name"
              value={form.name}
              onChange={onChange}
              required
              className="w-full rounded-md border border-slate-300 px-3 py-2 focus:border-brownpos-500 focus:outline-none"
            />
          </label>

          <label className="text-sm">
            <span className="mb-1 block font-medium text-slate-700">Email</span>
            <input
              type="email"
              name="email"
              value={form.email}
              onChange={onChange}
              required
              className="w-full rounded-md border border-slate-300 px-3 py-2 focus:border-brownpos-500 focus:outline-none"
            />
          </label>

          <label className="text-sm">
            <span className="mb-1 block font-medium text-slate-700">Role</span>
            <select
              name="role"
              value={form.role}
              onChange={onChange}
              className="w-full rounded-md border border-slate-300 px-3 py-2 focus:border-brownpos-500 focus:outline-none"
            >
              <option value="CASHIER">Cashier</option>
              <option value="ADMIN">Admin</option>
            </select>
          </label>

          <label className="text-sm md:col-span-2">
            <span className="mb-1 block font-medium text-slate-700">Password</span>
            <input
              type="password"
              name="password"
              value={form.password}
              onChange={onChange}
              required
              minLength={6}
              className="w-full rounded-md border border-slate-300 px-3 py-2 focus:border-brownpos-500 focus:outline-none"
            />
          </label>

          {error && <p className="text-sm text-red-600 md:col-span-2">{error}</p>}
          {success && <p className="text-sm text-emerald-700 md:col-span-2">{success}</p>}

          <div className="md:col-span-2">
            <button
              type="submit"
              disabled={loading}
              className="rounded-md bg-brownpos-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-brownpos-700 disabled:opacity-50"
            >
              {loading ? "Creating user..." : "Register User"}
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}

export default RegisterPage;
