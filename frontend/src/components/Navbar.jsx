import { Menu } from "lucide-react";
import { useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { formatUserRole } from "../utils/formatters";

const pageTitles = {
  "/dashboard": "Dashboard",
  "/pos": "POS Checkout",
  "/products": "Products",
  "/categories": "Categories",
  "/customers": "Customers",
  "/sales": "Sales History",
  "/inventory": "Inventory",
  "/cash-sessions": "Cash Sessions",
  "/cash-movements": "Cash Movements",
  "/audit-logs": "Audit Logs",
  "/store-settings": "Store Settings",
  "/users/register": "Register User"
};

function resolvePageTitle(pathname) {
  if (pageTitles[pathname]) {
    return pageTitles[pathname];
  }

  const matchedKey = Object.keys(pageTitles).find((key) => pathname.startsWith(`${key}/`));
  return matchedKey ? pageTitles[matchedKey] : "BrownPOS";
}

function Navbar({ onOpenMenu }) {
  const location = useLocation();
  const { user } = useAuth();

  return (
    <header className="sticky top-0 z-20 border-b border-brownpos-100 bg-white/95 backdrop-blur">
      <div className="flex items-center justify-between px-4 py-3 md:px-6">
        <div className="flex items-center gap-3">
          <button
            onClick={onOpenMenu}
            className="rounded-md border border-slate-200 p-2 text-slate-700 transition hover:bg-slate-100 lg:hidden"
          >
            <Menu className="h-4 w-4" />
          </button>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-brownpos-600">BrownPOS V2</p>
            <h2 className="text-lg font-semibold text-slate-900">{resolvePageTitle(location.pathname)}</h2>
          </div>
        </div>

        <div className="text-right">
          <p className="text-sm font-semibold text-slate-800">{user?.name}</p>
          <p className="text-xs tracking-wide text-slate-500">{formatUserRole(user?.role)}</p>
        </div>
      </div>
    </header>
  );
}

export default Navbar;
