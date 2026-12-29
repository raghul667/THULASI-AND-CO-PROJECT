import { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useSearchParams } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { ToastProvider } from './context/ToastContext';
import { ToastContainer } from './components/common/ToastContainer';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { PageLoader } from './components/common/Loader';
import { ProtectedRoute } from './components/navigation/ProtectedRoute';

import { PublicLayout } from './layouts/PublicLayout';
import { CustomerLayout } from './layouts/CustomerLayout';
import { AdminLayout } from './layouts/AdminLayout';

import { HomePage } from './pages/public/HomePage';
import { UnauthorizedPage } from './pages/public/UnauthorizedPage';
import { ServerErrorPage } from './pages/public/ServerErrorPage';

const lazyNamed = (loader, exportName) =>
  lazy(() => loader().then((module) => ({ default: module[exportName] })));

// Public & Auth Pages (Code Split)
const AboutPage = lazyNamed(() => import('./pages/public/AboutPage'), 'AboutPage');
const ForgotPasswordPage = lazyNamed(() => import('./pages/public/ForgotPasswordPage'), 'ForgotPasswordPage');
const ResetPasswordPage = lazyNamed(() => import('./pages/public/ResetPasswordPage'), 'ResetPasswordPage');
const NotFoundPage = lazyNamed(() => import('./pages/public/NotFoundPage'), 'NotFoundPage');

// Customer Portal Pages (Code Split)
const CustomerLoginPage = lazyNamed(() => import('./pages/customer/CustomerLoginPage'), 'CustomerLoginPage');
const CustomerRegisterPage = lazyNamed(() => import('./pages/customer/CustomerRegisterPage'), 'CustomerRegisterPage');
const CustomerDashboardPage = lazyNamed(() => import('./pages/customer/CustomerDashboardPage'), 'CustomerDashboardPage');
const CustomerProfilePage = lazyNamed(() => import('./pages/customer/CustomerProfilePage'), 'CustomerProfilePage');
const CustomerProductsPage = lazyNamed(() => import('./pages/customer/CustomerProductsPage'), 'CustomerProductsPage');
const CustomerProductDetailPage = lazyNamed(() => import('./pages/customer/CustomerProductDetailPage'), 'CustomerProductDetailPage');
const CustomerCategoriesPage = lazyNamed(() => import('./pages/customer/CustomerCategoriesPage'), 'CustomerCategoriesPage');
const CustomerPriceComparisonPage = lazyNamed(() => import('./pages/customer/CustomerPriceComparisonPage'), 'CustomerPriceComparisonPage');
const CustomerCostEstimatorPage = lazyNamed(() => import('./pages/customer/CustomerCostEstimatorPage'), 'CustomerCostEstimatorPage');
const CustomerCartPage = lazyNamed(() => import('./pages/customer/CustomerCartPage'), 'CustomerCartPage');
const CustomerOrdersPage = lazyNamed(() => import('./pages/customer/CustomerOrdersPage'), 'CustomerOrdersPage');
const CustomerQuotationsPage = lazyNamed(() => import('./pages/customer/CustomerQuotationsPage'), 'CustomerQuotationsPage');
const CustomerConsultancyPage = lazyNamed(() => import('./pages/customer/CustomerConsultancyPage'), 'CustomerConsultancyPage');
const CustomerAiAssistantPage = lazyNamed(() => import('./pages/customer/CustomerAiAssistantPage'), 'CustomerAiAssistantPage');
const CustomerAboutPage = lazyNamed(() => import('./pages/customer/CustomerAboutPage'), 'CustomerAboutPage');
const CustomerContactPage = lazyNamed(() => import('./pages/customer/CustomerContactPage'), 'CustomerContactPage');
const CustomerNotificationsPage = lazyNamed(() => import('./pages/customer/CustomerNotificationsPage'), 'CustomerNotificationsPage');

// Admin Console Pages (Code Split)
const AdminLoginPage = lazyNamed(() => import('./pages/admin/AdminLoginPage'), 'AdminLoginPage');
const AdminDashboardPage = lazyNamed(() => import('./pages/admin/AdminDashboardPage'), 'AdminDashboardPage');
const AdminUsersPage = lazyNamed(() => import('./pages/admin/AdminUsersPage'), 'AdminUsersPage');
const AdminProductsPage = lazyNamed(() => import('./pages/admin/AdminProductsPage'), 'AdminProductsPage');
const AdminCategoriesPage = lazyNamed(() => import('./pages/admin/AdminCategoriesPage'), 'AdminCategoriesPage');
const AdminPricingPage = lazyNamed(() => import('./pages/admin/AdminPricingPage'), 'AdminPricingPage');
const AdminStockPage = lazyNamed(() => import('./pages/admin/AdminStockPage'), 'AdminStockPage');
const AdminSuppliersPage = lazyNamed(() => import('./pages/admin/AdminSuppliersPage'), 'AdminSuppliersPage');
const AdminOrdersPage = lazyNamed(() => import('./pages/admin/AdminOrdersPage'), 'AdminOrdersPage');
const AdminDeliveriesPage = lazyNamed(() => import('./pages/admin/AdminDeliveriesPage'), 'AdminDeliveriesPage');
const AdminPaymentsPage = lazyNamed(() => import('./pages/admin/AdminPaymentsPage'), 'AdminPaymentsPage');
const AdminEnquiriesPage = lazyNamed(() => import('./pages/admin/AdminEnquiriesPage'), 'AdminEnquiriesPage');
const AdminQuotationsPage = lazyNamed(() => import('./pages/admin/AdminQuotationsPage'), 'AdminQuotationsPage');
const AdminBoqsPage = lazyNamed(() => import('./pages/admin/AdminBoqsPage'), 'AdminBoqsPage');
const AdminConsultancyPage = lazyNamed(() => import('./pages/admin/AdminConsultancyPage'), 'AdminConsultancyPage');
const AdminReportsPage = lazyNamed(() => import('./pages/admin/AdminReportsPage'), 'AdminReportsPage');
const AdminChatbotPage = lazyNamed(() => import('./pages/admin/AdminChatbotPage'), 'AdminChatbotPage');
const AdminSettingsPage = lazyNamed(() => import('./pages/admin/AdminSettingsPage'), 'AdminSettingsPage');

function LegacyAuthRedirect() {
  const [params] = useSearchParams();
  return <Navigate to={params.get('mode') === 'register' ? '/register' : '/login'} replace />;
}

export default function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <AuthProvider>
          <CartProvider>
            <BrowserRouter>
              <ToastContainer />
              <Suspense fallback={<PageLoader message="Loading Srii Thulasi Trader's workspace..." />}>
                <Routes>
                  {/* Dedicated Standalone Admin Login */}
                  <Route path="/admin/login" element={<AdminLoginPage />} />

                  {/* Dedicated Status & Error Pages */}
                  <Route path="/unauthorized" element={<UnauthorizedPage />} />
                  <Route path="/server-error" element={<ServerErrorPage />} />

                  {/* Public & Customer Auth Routes */}
                  <Route element={<PublicLayout />}>
                    <Route path="/" element={<HomePage />} />
                    <Route path="/about" element={<AboutPage />} />
                    <Route path="/login" element={<CustomerLoginPage />} />
                    <Route path="/customer/login" element={<CustomerLoginPage />} />
                    <Route path="/register" element={<CustomerRegisterPage />} />
                    <Route path="/customer/register" element={<CustomerRegisterPage />} />
                    <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                    <Route path="/reset-password" element={<ResetPasswordPage />} />
                    <Route path="/auth" element={<LegacyAuthRedirect />} />
                  </Route>

                  {/* Protected Customer Portal Routes */}
                  <Route
                    path="/customer"
                    element={
                      <ProtectedRoute allowedRoles={['customer']} loginPath="/login">
                        <CustomerLayout />
                      </ProtectedRoute>
                    }
                  >
                    <Route index element={<Navigate to="/customer/home" replace />} />
                    <Route path="home" element={<CustomerDashboardPage />} />
                    <Route path="products" element={<CustomerProductsPage />} />
                    <Route path="products/:id" element={<CustomerProductDetailPage />} />
                    <Route path="categories" element={<CustomerCategoriesPage />} />
                    <Route path="price-comparison" element={<CustomerPriceComparisonPage />} />
                    <Route path="cost-estimator" element={<CustomerCostEstimatorPage />} />
                    <Route path="cost-estimation" element={<Navigate to="/customer/cost-estimator" replace />} />
                    <Route path="cart" element={<CustomerCartPage />} />
                    <Route path="orders" element={<CustomerOrdersPage />} />
                    <Route path="profile" element={<CustomerProfilePage />} />
                    <Route path="quotations" element={<CustomerQuotationsPage />} />
                    <Route path="ai-assistant" element={<CustomerAiAssistantPage />} />
                    <Route path="consultancy" element={<CustomerConsultancyPage />} />
                    <Route path="about" element={<CustomerAboutPage />} />
                    <Route path="contact" element={<CustomerContactPage />} />
                    <Route path="notifications" element={<CustomerNotificationsPage />} />
                  </Route>

                  {/* Protected Admin Operations Console Routes */}
                  <Route
                    path="/admin"
                    element={
                      <ProtectedRoute allowedRoles={['admin']} loginPath="/admin/login">
                        <AdminLayout />
                      </ProtectedRoute>
                    }
                  >
                    <Route index element={<Navigate to="/admin/dashboard" replace />} />
                    <Route path="dashboard" element={<AdminDashboardPage />} />
                    <Route path="users" element={<AdminUsersPage />} />
                    <Route path="products" element={<AdminProductsPage />} />
                    <Route path="categories" element={<AdminCategoriesPage />} />
                    <Route path="pricing" element={<AdminPricingPage />} />
                    <Route path="stock" element={<AdminStockPage />} />
                    <Route path="suppliers" element={<AdminSuppliersPage />} />
                    <Route path="orders" element={<AdminOrdersPage />} />
                    <Route path="deliveries" element={<AdminDeliveriesPage />} />
                    <Route path="payments" element={<AdminPaymentsPage />} />
                    <Route path="enquiries" element={<AdminEnquiriesPage />} />
                    <Route path="quotations" element={<AdminQuotationsPage />} />
                    <Route path="boqs" element={<AdminBoqsPage />} />
                    <Route path="consultancy" element={<AdminConsultancyPage />} />
                    <Route path="reports" element={<AdminReportsPage />} />
                    <Route path="chatbot" element={<AdminChatbotPage />} />
                    <Route path="settings" element={<AdminSettingsPage />} />
                  </Route>

                  {/* Branded 404 Not Found Route */}
                  <Route path="*" element={<NotFoundPage />} />
                </Routes>
              </Suspense>
            </BrowserRouter>
          </CartProvider>
        </AuthProvider>
      </ToastProvider>
    </ErrorBoundary>
  );
}
