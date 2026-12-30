import React, { Component } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useParams } from 'react-router-dom';
import CustomerLayout from './layouts/CustomerLayout';
import MenuPage from './pages/customer/MenuPage';
import CartPage from './pages/customer/CartPage';
import CheckoutPage from './pages/customer/CheckoutPage';
import OrderStatusPage from './pages/customer/OrderStatusPage';
import ProfilePage from './pages/customer/ProfilePage';
import PersonalInformationPage from './pages/customer/PersonalInformationPage';
import OffersPage from './pages/customer/OffersPage';
import LocationPage from './pages/customer/LocationPage';
import PaymentConfirmationPage from './pages/customer/PaymentConfirmationPage';
import AdminLayout from './layouts/AdminLayout';
import AdminDashboard from './pages/admin/AdminDashboard';
import AdminMenu from './pages/admin/AdminMenu';
import AdminTables from './pages/admin/AdminTables';
import AdminFloorPlan from './pages/admin/AdminFloorPlan';
import KitchenDisplay from './pages/admin/KitchenDisplay';
import AdminReports from './pages/admin/AdminReports';
import POSPage from './pages/admin/POSPage';
import AdminSettings from './pages/admin/AdminSettings';
import AdminWaiterRequests from './pages/admin/AdminWaiterRequests';
import AdminReservations from './pages/admin/AdminReservations';
import AdminCustomers from './pages/admin/AdminCustomers';
import AdminStaff from './pages/admin/AdminStaff';
import AdminDelivery from './pages/admin/AdminDelivery';
import AdminTransactions from './pages/admin/AdminTransactions';
import AdminLiveOrders from './pages/admin/AdminLiveOrders';
import AdminSubscription from './pages/admin/AdminSubscription';
import PlanDetails from './pages/admin/PlanDetails';
import PaymentPage from './pages/admin/PaymentPage';
import PaymentStatus from './pages/admin/PaymentStatus';
import DeliveryPartnerPortal from './pages/partner/DeliveryPartnerPortal';
import Login from './pages/admin/Login';
import Register from './pages/admin/Register';
import ForgotPassword from './pages/admin/ForgotPassword';
import ResetPassword from './pages/admin/ResetPassword';
import LandingPage from './pages/customer/LandingPage';
import PublicLayout from './pages/public/PublicLayout';
import PublicHome from './pages/public/PublicHome';
import PublicFeatures from './pages/public/PublicFeatures';
import PublicPricing from './pages/public/PublicPricing';
import PublicContact from './pages/public/PublicContact';
import { AppProvider, useApp } from './context/AppContext';
import { ChefProvider } from './context/ChefContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './components/PremiumToast';
import ChefLayout from './pages/chef/ChefLayout';

// Simple Auth Guard for Merchant Dashboard
function AdminGuard({ children }) {
  const { currentUser } = useApp();
  const { slug } = useParams();
  if (!currentUser) {
    return <Navigate to="/admin/login" replace />;
  }
  if (slug && currentUser.restaurantSlug && slug !== currentUser.restaurantSlug) {
    return <Navigate to={`/admin/${currentUser.restaurantSlug}`} replace />;
  }
  return children;
}

function AppContent() {
  const { isLoading, currentUser } = useApp();

  return (
    <Routes>
      {/* Public Site Routes — render immediately, no loading needed */}
      <Route path="/" element={<PublicLayout />}>
        <Route index element={<PublicHome />} />
        <Route path="features" element={<PublicFeatures />} />
        <Route path="pricing" element={<PublicPricing />} />
        <Route path="contact" element={<PublicContact />} />
      </Route>

      {isLoading ? (
        <Route path="*" element={
          <div className="min-h-screen w-full bg-[#030304] flex items-center justify-center">
            <div className="w-6 h-6 rounded-full border-2 border-primary border-t-transparent animate-spin" />
          </div>
        } />
      ) : (
        <>
          {/* Platform Owner Portal — Secret Root Control Center (chef.goorder.in / /chef) */}
          <Route path="/chef/*" element={<ChefLayout />} />

          {/* Customer Routes */}
          <Route path="/:restaurantSlug/:tableId" element={<LandingPage />} />
          <Route element={<CustomerLayout />}>
            <Route path="/menu/:restaurantSlug/:tableId" element={<MenuPage />} />
            <Route path="/cart" element={<CartPage />} />
            <Route path="/checkout" element={<CheckoutPage />} />
            <Route path="/order-status/:orderId" element={<OrderStatusPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/profile/personal-info" element={<PersonalInformationPage />} />
            <Route path="/offers" element={<OffersPage />} />
            <Route path="/location" element={<LocationPage />} />
            <Route path="/payment/:orderId" element={<PaymentConfirmationPage />} />
          </Route>

          {/* Admin Auth Routes */}
          <Route path="/admin/login" element={<Login />} />
          <Route path="/admin/register" element={<Register />} />
          <Route path="/admin/forgot-password" element={<ForgotPassword />} />
          <Route path="/admin/reset-password/:token" element={<ResetPassword />} />

          {/* Redirect /admin to user's restaurant admin */}
          <Route path="/admin" element={
            currentUser ? <Navigate to={`/admin/${currentUser.restaurantSlug}`} replace /> : <Navigate to="/admin/login" replace />
          } />

          {/* Admin Protected Routes */}
          <Route 
            path="/admin/:slug" 
            element={
              <AdminGuard>
                <AdminLayout />
              </AdminGuard>
            }
          >
            <Route index element={<AdminDashboard />} />
            <Route path="kitchen" element={<KitchenDisplay />} />
            <Route path="menu" element={<AdminMenu />} />
            <Route path="tables" element={<AdminTables />} />
            <Route path="floor-plan" element={<AdminFloorPlan />} />
            <Route path="pos" element={<POSPage />} />
            <Route path="reports" element={<AdminReports />} />
            <Route path="settings" element={<AdminSettings />} />
            <Route path="waiter-requests" element={<AdminWaiterRequests />} />
            <Route path="reservations" element={<AdminReservations />} />
            <Route path="customers" element={<AdminCustomers />} />
            <Route path="staff" element={<AdminStaff />} />
            <Route path="delivery" element={<AdminDelivery />} />
            <Route path="transactions" element={<AdminTransactions />} />
            <Route path="live-orders" element={<AdminLiveOrders />} />
            <Route path="subscription" element={<AdminSubscription />} />
            <Route path="upgrade/:planKey" element={<PlanDetails />} />
            <Route path="payment" element={<PaymentPage />} />
            <Route path="payment/status" element={<PaymentStatus />} />
          </Route>

          {/* Partner Portal */}
          <Route path="/partner" element={<DeliveryPartnerPortal />} />

          {/* Fallback Catch-All */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </>
      )}
    </Routes>
  );
}

class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error) {
    return { error };
  }
  render() {
    if (this.state.error) {
      return (
        <div style={{
          padding: '32px', background: '#0a0a0c', color: '#f87171',
          fontFamily: 'monospace', minHeight: '100vh', display: 'flex',
          flexDirection: 'column', alignItems: 'center', justifyContent: 'center'
        }}>
          <h1 style={{ fontSize: '24px', marginBottom: '16px' }}>Something went wrong</h1>
          <pre style={{ fontSize: '14px', maxWidth: '600px', whiteSpace: 'pre-wrap', color: '#d4d4d8' }}>{this.state.error.message}</pre>
          <pre style={{ fontSize: '12px', maxWidth: '600px', whiteSpace: 'pre-wrap', color: '#71717a', marginTop: '16px' }}>{this.state.error.stack}</pre>
        </div>
      );
    }
    return this.props.children;
  }
}

function App() {
  return (
    <ErrorBoundary>
      <ChefProvider>
        <AppProvider>
          <BrowserRouter>
            <ThemeProvider>
              <ToastProvider>
                <AppContent />
              </ToastProvider>
            </ThemeProvider>
          </BrowserRouter>
        </AppProvider>
      </ChefProvider>
    </ErrorBoundary>
  );
}

export default App;
