import { Navigate, Route, Routes } from "react-router-dom";
import LoginPage from "../pages/LoginPage";
import DashboardPage from "../pages/DashboardPage";
import RegisterPage from "../pages/RegisterPage";
import ProductsPage from "../pages/ProductsPage";
import CategoriesPage from "../pages/CategoriesPage";
import CustomersPage from "../pages/CustomersPage";
import POSPage from "../pages/POSPage";
import SalesHistoryPage from "../pages/SalesHistoryPage";
import SaleDetailsPage from "../pages/SaleDetailsPage";
import InventoryPage from "../pages/InventoryPage";
import CashSessionsPage from "../pages/CashSessionsPage";
import CashMovementsPage from "../pages/CashMovementsPage";
import AuditLogsPage from "../pages/AuditLogsPage";
import StoreSettingsPage from "../pages/StoreSettingsPage";
import UsersPage from "../pages/UsersPage";
import ReportsPage from "../pages/ReportsPage";
import ModifiersPage from "../pages/ModifiersPage";
import KitchenDisplayPage from "../pages/KitchenDisplayPage";
import CustomerDisplayPage from "../pages/CustomerDisplayPage";
import MainLayout from "../layouts/MainLayout";
import ProtectedRoute from "./ProtectedRoute";
import PublicRoute from "./PublicRoute";

function AppRoutes() {
  return (
    <Routes>
      <Route element={<PublicRoute />}>
        <Route path="/login" element={<LoginPage />} />
      </Route>

      <Route element={<ProtectedRoute />}>
        <Route path="/display" element={<CustomerDisplayPage />} />
        <Route element={<MainLayout />}>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/pos" element={<POSPage />} />
          <Route path="/kitchen" element={<KitchenDisplayPage />} />
          <Route path="/products" element={<ProductsPage />} />
          <Route path="/categories" element={<CategoriesPage />} />
          <Route path="/customers" element={<CustomersPage />} />
          <Route path="/sales" element={<SalesHistoryPage />} />
          <Route path="/sales/:id" element={<SaleDetailsPage />} />
          <Route path="/inventory" element={<InventoryPage />} />
          <Route path="/cash-sessions" element={<CashSessionsPage />} />
          <Route path="/cash-movements" element={<CashMovementsPage />} />
          <Route path="/reports" element={<ReportsPage />} />

          <Route element={<ProtectedRoute roles={["ADMIN"]} />}>
            <Route path="/modifiers" element={<ModifiersPage />} />
            <Route path="/audit-logs" element={<AuditLogsPage />} />
            <Route path="/store-settings" element={<StoreSettingsPage />} />
            <Route path="/users" element={<UsersPage />} />
            <Route path="/users/register" element={<RegisterPage />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}

export default AppRoutes;
