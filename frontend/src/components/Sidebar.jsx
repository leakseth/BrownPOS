import { NavLink } from "react-router-dom";
import {
  Box,
  ChartColumnBig,
  CircleX,
  FolderTree,
  HandCoins,
  LayoutDashboard,
  LogOut,
  PackageSearch,
  ScanLine,
  Settings,
  ShoppingCart,
  UserPlus,
  Users,
  Wallet,
  WalletCards
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useStoreSettings } from "../context/StoreSettingsContext";
import { formatUserRole } from "../utils/formatters";

const navSections = [
  {
    title: "Main",
    items: [
      { path: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
      { path: "/pos", label: "POS Checkout", icon: ShoppingCart },
      { path: "/sales", label: "Sales History", icon: ChartColumnBig }
    ]
  },
  {
    title: "Catalog",
    items: [
      { path: "/products", label: "Products", icon: Box },
      { path: "/categories", label: "Categories", icon: FolderTree },
      { path: "/customers", label: "Customers", icon: Users },
      { path: "/inventory", label: "Inventory", icon: PackageSearch }
    ]
  },
  {
    title: "Cash",
    items: [
      { path: "/cash-sessions", label: "Cash Sessions", icon: Wallet },
      { path: "/cash-movements", label: "Cash Movements", icon: WalletCards }
    ]
  },
  {
    title: "Admin",
    items: [
      { path: "/audit-logs", label: "Audit Logs", icon: ScanLine, roles: ["ADMIN"] },
      { path: "/store-settings", label: "Store Settings", icon: Settings, roles: ["ADMIN"] },
      { path: "/users/register", label: "Users/Register", icon: UserPlus, roles: ["ADMIN"] }
    ]
  }
];

function Sidebar({ isOpen, onClose }) {
  const { user, logout } = useAuth();
  const { settings } = useStoreSettings();
  const shopName = settings?.shopName || "BrownPOS";
  const visibleSections = navSections
    .map((section) => ({
      ...section,
      items: section.items.filter((item) => !item.roles || item.roles.includes(user?.role))
    }))
    .filter((section) => section.items.length > 0);

  return (
    <>
      {isOpen && <div className="fixed inset-0 z-30 bg-black/50 lg:hidden" onClick={onClose} />}
      <aside
        className={`fixed left-0 top-0 z-40 h-full w-72 transform border-r border-white/10 bg-ink text-white transition-transform duration-200 lg:translate-x-0 ${
          isOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div className="flex items-center gap-2">
            <HandCoins className="h-7 w-7 text-brownpos-300" />
            <div>
              <h1 className="text-lg font-bold tracking-wide">{shopName}</h1>
              <p className="text-xs text-white/60">Retail & Cafe System</p>
            </div>
          </div>
          <button className="text-white lg:hidden" onClick={onClose}>
            <CircleX />
          </button>
        </div>

        <div className="border-b border-white/10 px-5 py-4">
          <p className="text-sm font-semibold text-white">{user?.name}</p>
          <p className="text-xs tracking-wide text-brownpos-300">{formatUserRole(user?.role)}</p>
        </div>

        <nav className="flex h-[calc(100%-145px)] flex-col justify-between p-3">
          <div className="space-y-4 overflow-y-auto pr-1">
            {visibleSections.map((section) => (
              <div key={section.title} className="space-y-1.5">
                <p className="px-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400">
                  {section.title}
                </p>
                {section.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.path}
                      to={item.path}
                      onClick={onClose}
                      className={({ isActive }) =>
                        `group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition ${
                          isActive
                            ? "bg-gradient-to-r from-brownpos-600 to-brownpos-700 text-white shadow-sm ring-1 ring-brownpos-300/40"
                            : "text-slate-200 hover:bg-white/10 hover:text-white"
                        }`
                      }
                    >
                      {({ isActive }) => (
                        <>
                          <span
                            className={`absolute left-1 top-1/2 h-6 w-1 -translate-y-1/2 rounded-full ${
                              isActive ? "bg-white/85" : "bg-transparent group-hover:bg-white/30"
                            }`}
                          />
                          <Icon className="h-4 w-4" />
                          <span>{item.label}</span>
                        </>
                      )}
                    </NavLink>
                  );
                })}
              </div>
            ))}
          </div>

          <button
            onClick={() => {
              logout();
              onClose();
            }}
            className="mt-3 flex w-full items-center gap-3 rounded-lg border border-white/10 px-3 py-2 text-sm text-slate-200 transition hover:bg-white/10 hover:text-white"
          >
            <LogOut className="h-4 w-4" />
            <span>Logout</span>
          </button>
        </nav>
      </aside>
    </>
  );
}

export default Sidebar;
