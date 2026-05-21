// src/App.jsx
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import { PublicRoute, CustomerRoute, StaffRoute } from './components/auth/ProtectedRoute.jsx';
import { useInterbankListener } from './hooks/useInterbankListener.js';
import { useAuth } from './context/AuthContext.jsx';

// Auth pages
import LoginPage from './pages/auth/LoginPage.jsx';
import RegisterPage from './pages/auth/RegisterPage.jsx';

// Customer pages
import CustomerDashboard from './pages/customer/DashboardPage.jsx';
import TransferPage from './pages/customer/TransferPage.jsx';
import TransactionsPage from './pages/customer/TransactionsPage.jsx';
import LoansPage from './pages/customer/LoansPage.jsx';
import ProfilePage from './pages/customer/ProfilePage.jsx';

// Staff pages
import StaffDashboard from './pages/staff/StaffDashboard.jsx';
import AccountRequestsPage from './pages/staff/AccountRequestsPage.jsx';
import AccountsPage from './pages/staff/AccountsPage.jsx';
import StaffTransferPage from './pages/staff/StaffTransferPage.jsx';
import StaffLoansPage from './pages/staff/StaffLoansPage.jsx';
import ManageStaffPage from './pages/staff/ManageStaffPage.jsx';
import AuditLogsPage from './pages/staff/AuditLogsPage.jsx';
import BankSettingsPage from './pages/staff/BankSettingsPage.jsx';

// Start interbank listener globally for all logged-in users.
// FIX: Use `user` (not `userType`) as the gate — userType resolves async after
// login and had a brief null window that could cause the listener to miss
// transfers posted right at login time. `user` is set synchronously by
// onAuthStateChanged and is the correct signal that a session is live.
function InterbankListenerWrapper() {
  const { user } = useAuth();
  useInterbankListener(!!user);
  return null;
}

function AppRoutes() {
  return (
    <>
      <InterbankListenerWrapper />
      <Routes>
        {/* Public */}
        <Route path="/" element={<PublicRoute><LoginPage /></PublicRoute>} />
        <Route path="/register" element={<PublicRoute><RegisterPage /></PublicRoute>} />

        {/* Customer */}
        <Route path="/dashboard" element={<CustomerRoute><CustomerDashboard /></CustomerRoute>} />
        <Route path="/transfer" element={<CustomerRoute><TransferPage /></CustomerRoute>} />
        <Route path="/transactions" element={<CustomerRoute><TransactionsPage /></CustomerRoute>} />
        <Route path="/loans" element={<CustomerRoute><LoansPage /></CustomerRoute>} />
        <Route path="/profile" element={<CustomerRoute><ProfilePage /></CustomerRoute>} />

        {/* Staff */}
        <Route path="/staff/dashboard" element={<StaffRoute><StaffDashboard /></StaffRoute>} />
        <Route path="/staff/accounts" element={<StaffRoute><AccountsPage /></StaffRoute>} />
        <Route path="/staff/requests" element={<StaffRoute requiredRole="manager"><AccountRequestsPage /></StaffRoute>} />
        <Route path="/staff/transfers" element={<StaffRoute><StaffTransferPage /></StaffRoute>} />
        <Route path="/staff/loans" element={<StaffRoute requiredRole="manager"><StaffLoansPage /></StaffRoute>} />
        <Route path="/staff/manage-staff" element={<StaffRoute requiredRole="admin"><ManageStaffPage /></StaffRoute>} />
        <Route path="/staff/audit" element={<StaffRoute requiredRole="admin"><AuditLogsPage /></StaffRoute>} />
        <Route path="/staff/settings" element={<StaffRoute requiredRole="admin"><BankSettingsPage /></StaffRoute>} />

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}
