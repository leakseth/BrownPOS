import { useState } from "react";
import { useAuth } from "../context/AuthContext";
import Button from "../components/Button";
import ErrorMessage from "../components/ErrorMessage";
import Input from "../components/Input";
import PageHeader from "../components/PageHeader";
import Select from "../components/Select";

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
    <section className="max-w-3xl space-y-5">
      <PageHeader
        title="Register User"
        subtitle="Only ADMIN users can create new cashier or admin accounts."
      />

      {success && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
          {success}
        </div>
      )}
      <ErrorMessage message={error} />

      <div className="rounded-2xl border border-brownpos-200/80 bg-white p-6">
        <form onSubmit={onSubmit} className="grid gap-4 md:grid-cols-2">
          <Input
            label="Full Name"
            name="name"
            value={form.name}
            onChange={onChange}
            required
            className="md:col-span-2"
          />

          <Input
            label="Email"
            type="email"
            name="email"
            value={form.email}
            onChange={onChange}
            required
          />

          <Select
            label="Role"
            name="role"
            value={form.role}
            onChange={onChange}
            options={[
              { value: "CASHIER", label: "Cashier" },
              { value: "ADMIN", label: "Admin" }
            ]}
            required
          />

          <Input
            label="Password"
            type="password"
            name="password"
            value={form.password}
            onChange={onChange}
            required
            minLength={6}
            className="md:col-span-2"
          />

          <div className="pt-1 md:col-span-2">
            <Button type="submit" disabled={loading}>
              {loading ? "Creating user..." : "Register User"}
            </Button>
          </div>
        </form>
      </div>
    </section>
  );
}

export default RegisterPage;
