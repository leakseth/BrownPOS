import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { API_BASE_URL } from "../api/axios";
import { useAuth } from "../context/AuthContext";
import Button from "../components/Button";
import ErrorMessage from "../components/ErrorMessage";
import Input from "../components/Input";

function LoginPage() {
  const navigate = useNavigate();
  const { isAuthenticated, login } = useAuth();

  const [form, setForm] = useState({
    email: "",
    password: ""
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (isAuthenticated) {
      navigate("/dashboard", { replace: true });
    }
  }, [isAuthenticated, navigate]);

  const onChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      await login(form.email, form.password);
      navigate("/dashboard", { replace: true });
    } catch (err) {
      if (!err?.response) {
        setError(`Unable to connect to server (${API_BASE_URL}). Please make sure the backend is running.`);
      } else {
        setError(err?.response?.data?.message || "Login failed. Please check your credentials.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="brown-gradient flex min-h-screen items-center justify-center p-4">
      <div className="grid w-full max-w-5xl overflow-hidden rounded-2xl border border-brownpos-200/80 bg-white lg:grid-cols-2">
        <div className="hidden bg-ink p-10 text-white lg:flex lg:flex-col lg:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brownpos-300">Cafe & Retail POS</p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight">BrownPOS</h1>
            <p className="mt-4 text-sm leading-relaxed text-slate-300">
              A clean, modern Point of Sale system for cafes, small shops, and retail businesses.
            </p>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/5 p-4 text-sm">
            <p className="font-semibold">Secure Role Access</p>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
              Sign in with credentials provided by your store administrator.
            </p>
          </div>
        </div>

        <div className="p-6 md:p-10">
          <h2 className="text-2xl font-bold tracking-tight text-ink">Sign in</h2>
          <p className="mt-1 text-sm text-slate-500">Use your POS account to continue.</p>

          <form className="mt-7 space-y-4" onSubmit={onSubmit}>
            <Input
              label="Email"
              type="email"
              name="email"
              value={form.email}
              onChange={onChange}
              placeholder="admin@brownpos.com"
              required
            />

            <Input
              label="Password"
              type="password"
              name="password"
              value={form.password}
              onChange={onChange}
              placeholder="Enter your password"
              required
            />

            <ErrorMessage message={error} title="Sign in failed" />

            <Button type="submit" size="lg" disabled={loading} className="w-full">
              {loading ? "Signing in..." : "Login"}
            </Button>
          </form>

          <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-xs text-slate-600">
            Staff accounts can be managed by an ADMIN under <span className="font-semibold text-slate-800">Staff & Users</span> after login.
          </div>
        </div>
      </div>
    </div>
  );
}

export default LoginPage;
