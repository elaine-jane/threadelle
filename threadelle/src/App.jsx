import { Navigate, Route, Routes } from 'react-router-dom';
import DashboardLayout from './components/DashboardLayout';
import RequireRole from './components/RequireRole';
import { AdminDataProvider } from './context/AdminDataContext';
import { AdminSettingsProvider } from './context/AdminSettingsContext';
import { CustomerDataProvider } from './context/CustomerDataContext';
import { StaffDataProvider } from './context/StaffDataContext';
import AdminBalances from './pages/admin/Balances';
import AdminCustomers from './pages/admin/Customers';
import AdminDesigns from './pages/admin/Designs';
import AdminOrderDetails from './pages/admin/OrderDetails';
import AdminOrders from './pages/admin/Orders';
import AdminOverview from './pages/admin/Overview';
import AdminPricing from './pages/admin/Pricing';
import AdminSales from './pages/admin/Sales';
import AdminTeam from './pages/admin/Team';
import Account from './pages/Account';
import CreateAccount from './pages/auth/CreateAccount';
import Login from './pages/auth/Login';
import Landing from './pages/Landing';
import Chat from './pages/customer/Chat';
import Designs from './pages/customer/Designs';
import DesignEditor from './pages/customer/DesignEditor';
import Home from './pages/customer/Home';
import Messages from './pages/customer/Messages';
import NewOrder from './pages/customer/NewOrder';
import OrderDetails from './pages/customer/OrderDetails';
import Orders from './pages/customer/Orders';
import Payments from './pages/customer/Payments';
import StaffChat from './pages/staff/Chat';
import StaffDashboard from './pages/staff/Dashboard';
import StaffDesigns from './pages/staff/Designs';
import StaffMessages from './pages/staff/Messages';
import StaffOrderDetails from './pages/staff/OrderDetails';
import StaffOrders from './pages/staff/Orders';
import StaffPayments from './pages/staff/Payments';
import StaffPrices from './pages/staff/Prices';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Login />} />
      <Route path="/create-account" element={<CreateAccount />} />

      {/* Customer dashboard */}
      <Route
        path="/customer"
        element={
          <RequireRole role="customer">
            <CustomerDataProvider>
              <DashboardLayout role="customer" />
            </CustomerDataProvider>
          </RequireRole>
        }
      >
        <Route index element={<Home />} />
        <Route path="orders" element={<Orders />} />
        <Route path="orders/:id" element={<OrderDetails />} />
        <Route path="new" element={<NewOrder />} />
        <Route path="designs" element={<Designs />} />
        <Route path="designs/editor" element={<DesignEditor />} />
        <Route path="designs/editor/:id" element={<DesignEditor />} />
        <Route path="payments" element={<Payments />} />
        <Route path="messages" element={<Messages />} />
        <Route path="messages/:id" element={<Chat />} />
        <Route path="account" element={<Account />} />
      </Route>

      {/* Staff dashboard */}
      <Route
        path="/staff"
        element={
          <RequireRole role="staff">
            <StaffDataProvider>
              <DashboardLayout role="staff" />
            </StaffDataProvider>
          </RequireRole>
        }
      >
        <Route index element={<StaffDashboard />} />
        <Route path="orders" element={<StaffOrders />} />
        <Route path="orders/:id" element={<StaffOrderDetails />} />
        <Route path="designs" element={<StaffDesigns />} />
        <Route path="payments" element={<StaffPayments />} />
        <Route path="prices" element={<StaffPrices />} />
        <Route path="messages" element={<StaffMessages />} />
        <Route path="messages/:id" element={<StaffChat />} />
        <Route path="account" element={<Account />} />
      </Route>

      {/* Admin dashboard */}
      <Route
        path="/admin"
        element={
          <RequireRole role="admin">
            <AdminDataProvider>
              <AdminSettingsProvider>
                <DashboardLayout role="admin" />
              </AdminSettingsProvider>
            </AdminDataProvider>
          </RequireRole>
        }
      >
        <Route index element={<AdminOverview />} />
        <Route path="orders" element={<AdminOrders />} />
        <Route path="orders/:id" element={<AdminOrderDetails />} />
        <Route path="customers" element={<AdminCustomers />} />
        <Route path="sales" element={<AdminSales />} />
        <Route path="garments" element={<Navigate to="/admin/sales?view=garments" replace />} /> {/* old link */}
        <Route path="balances" element={<AdminBalances />} />
        <Route path="designs" element={<AdminDesigns />} />
        <Route path="prices" element={<AdminPricing />} />
        <Route path="team" element={<AdminTeam />} />
        <Route path="account" element={<Account />} />
        <Route path="costs" element={<Navigate to="/admin/prices?view=costs" replace />} /> {/* old link */}
      </Route>

      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}
