import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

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
        setError("Unable to connect to server. Please make sure backend is running on localhost:8080.");
      } else {
        setError(err?.response?.data?.message || "Login failed. Please check your credentials.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="brown-gradient flex min-h-screen items-center justify-center p-4">
      <div className="grid w-full max-w-5xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-soft lg:grid-cols-2">
        <div className="hidden bg-ink p-10 text-white lg:block">
          <h1 className="text-3xl font-bold">BrownPOS</h1>
          <p className="mt-4 text-sm text-slate-300">
            A modern Point of Sale system for cafes, small shops, and retail businesses.
          </p>
          <div className="mt-10 rounded-xl bg-white/10 p-4 text-sm">
            <p className="font-semibold">Secure Access</p>
            <p className="mt-2 text-slate-200">Use credentials provided by your store administrator.</p>
          </div>
        </div>

        <div className="p-6 md:p-10">
          <h2 className="text-2xl font-bold text-ink">Sign in</h2>
          <p className="mt-1 text-sm text-slate-500">Use your POS account to continue.</p>

          <form className="mt-8 space-y-4" onSubmit={onSubmit}>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">Email</label>
              <input
                type="email"
                name="email"
                value={form.email}
                onChange={onChange}
                required
                className="w-full rounded-md border border-slate-300 px-3 py-2 focus:border-brownpos-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">Password</label>
              <input
                type="password"
                name="password"
                value={form.password}
                onChange={onChange}
                required
                className="w-full rounded-md border border-slate-300 px-3 py-2 focus:border-brownpos-500 focus:outline-none"
              />
            </div>

            {error && <p className="text-sm text-red-600">{error}</p>}

            <button
              disabled={loading}
              className="w-full rounded-md bg-brownpos-600 px-4 py-2 font-medium text-white transition hover:bg-brownpos-700 disabled:opacity-50"
            >
              {loading ? "Signing in..." : "Login"}
            </button>
          </form>

          <div className="mt-6 rounded-md bg-slate-100 p-3 text-xs text-slate-600">
            Register user is available for ADMIN from the "Users/Register" menu after login.
          </div>
        </div>
      </div>
    </div>
  );
}

export default LoginPage;
