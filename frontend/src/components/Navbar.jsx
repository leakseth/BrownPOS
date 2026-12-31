import { useEffect, useState } from "react";
import { Menu, PanelLeftClose, PanelLeftOpen, ShoppingCart, WifiOff } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useStoreSettings } from "../context/StoreSettingsContext";
import { formatUserRole } from "../utils/formatters";

const pageTitles = {
  "/dashboard": "Dashboard",
  "/pos": "POS Checkout",
  "/kitchen": "Kitchen Display",
  "/products": "Products",
  "/categories": "Categories",
  "/modifiers": "Modifiers & Add-ons",
  "/customers": "Customers",
  "/sales": "Sales History",
  "/reports": "Reports & Export",
  "/inventory": "Inventory",
  "/cash-sessions": "Cash Sessions",
  "/cash-movements": "Cash Movements",
  "/audit-logs": "Audit Logs",
  "/store-settings": "Store Settings",
  "/users": "Staff & Users",
  "/users/register": "Register User"
};

function resolvePageTitle(pathname) {
  if (pageTitles[pathname]) {
    return pageTitles[pathname];
  }

  const matchedKey = Object.keys(pageTitles).find((key) => pathname.startsWith(`${key}/`));
  return matchedKey ? pageTitles[matchedKey] : "BrownPOS";
}

function Navbar({ onOpenMenu, isSidebarCollapsed = false, onToggleSidebar }) {
  const location = useLocation();
  const { user } = useAuth();
  const { settings } = useStoreSettings();
  const isOnPos = location.pathname === "/pos";
  const [isOffline, setIsOffline] = useState(() =>
    typeof navigator !== "undefined" ? !navigator.onLine : false
  );

  useEffect(() => {
    const goOffline = () => setIsOffline(true);
    const goOnline = () => setIsOffline(false);
    window.addEventListener("offline", goOffline);
    window.addEventListener("online", goOnline);
    return () => {
      window.removeEventListener("offline", goOffline);
      window.removeEventListener("online", goOnline);
    };
  }, []);

  return (
    <header className="sticky top-0 z-20 border-b border-brownpos-100/90 bg-white/90 backdrop-blur-md">
      <div className="flex items-center justify-between gap-3 px-4 py-3 md:px-6">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onOpenMenu}
            aria-label="Open navigation menu"
            className="rounded-xl border border-slate-200 p-2 text-slate-700 transition hover:bg-slate-100 lg:hidden"
          >
            <Menu className="h-4 w-4" />
          </button>

          {onToggleSidebar && (
            <button
              type="button"
              onClick={onToggleSidebar}
              title={isSidebarCollapsed ? "Expand sidebar" : "Collapse sidebar (Focus Mode)"}
              aria-label={isSidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
              className="hidden rounded-xl border border-slate-200 p-2 text-slate-600 transition hover:border-brownpos-200 hover:bg-brownpos-50 hover:text-brownpos-700 lg:inline-flex"
            >
              {isSidebarCollapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
            </button>
          )}

          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-brownpos-600">
              {settings?.shopName || "BrownPOS"}
            </p>
            <h2 className="text-lg font-bold tracking-tight text-slate-900">{resolvePageTitle(location.pathname)}</h2>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {isOffline && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-bold text-amber-800">
              <WifiOff className="h-3.5 w-3.5" />
              Offline Mode
            </span>
          )}

          {!isOnPos && (
            <Link
              to="/pos"
              className="hidden items-center gap-1.5 rounded-xl bg-brownpos-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-brownpos-700 sm:inline-flex"
            >
              <ShoppingCart className="h-3.5 w-3.5" />
              Open POS
            </Link>
          )}

          <div className="flex items-center gap-2.5 rounded-xl border border-brownpos-100 bg-brownpos-50/60 px-3 py-1.5">
            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-brownpos-600 text-[11px] font-bold text-white">
              {(user?.name || "U").slice(0, 2).toUpperCase()}
            </div>
            <div className="hidden text-left sm:block">
              <p className="text-xs font-semibold leading-tight text-slate-800">{user?.name}</p>
              <p className="text-[11px] leading-tight text-slate-500">{formatUserRole(user?.role)}</p>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}

export default Navbar;
