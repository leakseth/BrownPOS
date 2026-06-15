import { LogOut, Menu } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const pageTitles = {
  "/dashboard": "Dashboard",
  "/products": "Product Management",
  "/categories": "Category Management",
  "/customers": "Customer Management",
  "/pos": "Point of Sale",
  "/sales": "Sales History",
  "/settings": "Settings"
};

function Topbar({ onOpenMenu }) {
  const { logout, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const title = pageTitles[location.pathname] || "BrownPOS";

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/80 backdrop-blur">
      <div className="flex items-center justify-between px-4 py-3 md:px-6">
        <div className="flex items-center gap-3">
          <button
            onClick={onOpenMenu}
            className="rounded-md border border-slate-200 p-2 text-slate-700 lg:hidden"
          >
            <Menu className="h-4 w-4" />
          </button>
          <div>
            <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
            <p className="text-xs text-slate-500">Welcome back, {user?.name}</p>
          </div>
        </div>

        <button
          onClick={handleLogout}
          className="inline-flex items-center gap-2 rounded-md bg-ink px-3 py-2 text-sm text-white transition hover:bg-black"
        >
          <LogOut className="h-4 w-4" />
          Logout
        </button>
      </div>
    </header>
  );
}

export default Topbar;
