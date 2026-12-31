import { NavLink } from "react-router-dom";
import {
  Box,
  ChartColumnBig,
  ChefHat,
  ChevronLeft,
  ChevronRight,
  CircleX,
  FileBarChart2,
  FolderTree,
  HandCoins,
  LayoutDashboard,
  LogOut,
  PackageSearch,
  ScanLine,
  Settings,
  ShoppingCart,
  SlidersHorizontal,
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
      { path: "/kitchen", label: "Kitchen Display", icon: ChefHat },
      { path: "/sales", label: "Sales History", icon: ChartColumnBig },
      { path: "/reports", label: "Reports & Export", icon: FileBarChart2 }
    ]
  },
  {
    title: "Catalog",
    items: [
      { path: "/products", label: "Products", icon: Box },
      { path: "/categories", label: "Categories", icon: FolderTree },
      { path: "/modifiers", label: "Modifiers & Add-ons", icon: SlidersHorizontal, roles: ["ADMIN"] },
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
      { path: "/users", label: "Staff & Users", icon: UserPlus, roles: ["ADMIN"] }
    ]
  }
];

function Sidebar({ isOpen, onClose, collapsed = false, onToggleCollapse }) {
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
      {isOpen && <div className="fixed inset-0 z-30 bg-black/50 backdrop-blur-[1px] lg:hidden" onClick={onClose} />}
      <aside
        className={`fixed left-0 top-0 z-40 flex h-full flex-col border-r border-white/10 bg-ink text-white transition-all duration-200 lg:translate-x-0 ${
          isOpen ? "translate-x-0" : "-translate-x-full"
        } ${collapsed ? "w-72 lg:w-20" : "w-72"}`}
      >
        <div
          className={`flex items-center border-b border-white/10 px-4 py-4 ${
            collapsed ? "justify-between lg:justify-center" : "justify-between"
          }`}
        >
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brownpos-600/25 ring-1 ring-brownpos-400/30">
              <HandCoins className="h-5 w-5 text-brownpos-300" />
            </div>
            <div className={collapsed ? "lg:hidden" : ""}>
              <h1 className="truncate text-base font-bold tracking-wide">{shopName}</h1>
              <p className="text-[11px] text-white/60">Cafe & Retail POS</p>
            </div>
          </div>

          <button
            type="button"
            aria-label="Close navigation menu"
            className="rounded-md p-1 text-white/80 hover:bg-white/10 lg:hidden"
            onClick={onClose}
          >
            <CircleX className="h-5 w-5" />
          </button>

          {!collapsed && onToggleCollapse && (
            <button
              type="button"
              onClick={onToggleCollapse}
              title="Collapse sidebar"
              aria-label="Collapse sidebar"
              className="hidden rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white lg:inline-flex"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className={`border-b border-white/10 px-4 py-3 ${collapsed ? "lg:px-2 lg:text-center" : ""}`}>
          {collapsed ? (
            <div
              title={`${user?.name || "User"} (${formatUserRole(user?.role)})`}
              className="mx-auto hidden h-9 w-9 items-center justify-center rounded-full bg-brownpos-600/30 text-xs font-bold text-brownpos-200 ring-1 ring-brownpos-300/30 lg:flex"
            >
              {(user?.name || "U").slice(0, 2).toUpperCase()}
            </div>
          ) : null}
          <div className={collapsed ? "lg:hidden" : ""}>
            <p className="truncate text-sm font-semibold text-white">{user?.name}</p>
            <p className="text-xs tracking-wide text-brownpos-300">{formatUserRole(user?.role)}</p>
          </div>
        </div>

        <nav className="flex flex-1 flex-col justify-between overflow-hidden p-3">
          <div className="space-y-4 overflow-y-auto pr-0.5">
            {visibleSections.map((section) => (
              <div key={section.title} className="space-y-1">
                <p
                  className={`px-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400 ${
                    collapsed ? "lg:hidden" : ""
                  }`}
                >
                  {section.title}
                </p>
                {section.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.path}
                      to={item.path}
                      onClick={onClose}
                      title={collapsed ? item.label : undefined}
                      className={({ isActive }) =>
                        `group relative flex items-center rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                          collapsed ? "gap-3 lg:justify-center lg:px-0" : "gap-3"
                        } ${
                          isActive
                            ? "bg-gradient-to-r from-brownpos-600 to-brownpos-700 text-white ring-1 ring-brownpos-300/40"
                            : "text-slate-200 hover:bg-white/10 hover:text-white"
                        }`
                      }
                    >
                      {({ isActive }) => (
                        <>
                          <span
                            className={`absolute left-1 top-1/2 h-5 w-1 -translate-y-1/2 rounded-full ${
                              collapsed ? "lg:hidden" : ""
                            } ${isActive ? "bg-white/85" : "bg-transparent group-hover:bg-white/30"}`}
                          />
                          <Icon className="h-4 w-4 shrink-0" />
                          <span className={collapsed ? "lg:hidden" : ""}>{item.label}</span>
                        </>
                      )}
                    </NavLink>
                  );
                })}
              </div>
            ))}
          </div>

          <div className="mt-3 space-y-2 border-t border-white/10 pt-3">
            {collapsed && onToggleCollapse && (
              <button
                type="button"
                onClick={onToggleCollapse}
                title="Expand sidebar"
                aria-label="Expand sidebar"
                className="hidden w-full items-center justify-center rounded-xl border border-white/10 py-2 text-slate-300 transition hover:bg-white/10 hover:text-white lg:flex"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            )}

            <button
              type="button"
              title={collapsed ? "Logout" : undefined}
              onClick={() => {
                logout();
                onClose();
              }}
              className={`flex w-full items-center rounded-xl border border-white/10 px-3 py-2 text-sm text-slate-200 transition hover:bg-white/10 hover:text-white ${
                collapsed ? "gap-3 lg:justify-center lg:px-0" : "gap-3"
              }`}
            >
              <LogOut className="h-4 w-4 shrink-0" />
              <span className={collapsed ? "lg:hidden" : ""}>Logout</span>
            </button>
          </div>
        </nav>
      </aside>
    </>
  );
}

export default Sidebar;
