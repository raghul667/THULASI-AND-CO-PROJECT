import axios from 'axios';

const TOKEN_STORAGE_KEY = 'thulasy_auth_token';

export function getStoredToken() {
  return (
    localStorage.getItem(TOKEN_STORAGE_KEY) ||
    sessionStorage.getItem(TOKEN_STORAGE_KEY)
  );
}

export function storeAuthToken(token, rememberMe = true) {
  localStorage.removeItem(TOKEN_STORAGE_KEY);
  sessionStorage.removeItem(TOKEN_STORAGE_KEY);
  if (rememberMe) {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
  }
}

export function clearAuthToken() {
  localStorage.removeItem(TOKEN_STORAGE_KEY);
  sessionStorage.removeItem(TOKEN_STORAGE_KEY);
}

const resolvedApiBaseUrl =
  String(import.meta.env.VITE_API_BASE_URL || '/api')
    .trim()
    .replace(/\/+$/, '') || '/api';

const api = axios.create({
  baseURL: resolvedApiBaseUrl,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use(
  (config) => {
    const token = getStoredToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

let lastNetworkToastAt = 0;

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const serverMessage = error.response?.data?.message;
    const networkMessage =
      error.code === 'ECONNABORTED'
        ? 'Request timed out. Please verify the backend server is responsive.'
        : 'Unable to reach the backend server. Ensure Express API is running.';

    const resolvedMessage =
      serverMessage || (error.response ? 'Unexpected server error.' : networkMessage);

    if (typeof window !== 'undefined' && (!error.response || error.response.status >= 500)) {
      const now = Date.now();
      if (now - lastNetworkToastAt > 8000) {
        lastNetworkToastAt = now;
        window.dispatchEvent(
          new CustomEvent('thulasy:network-error', {
            detail: {
              title: error.response ? 'Server Unavailable' : 'Network Connection Issue',
              message: resolvedMessage,
            },
          })
        );
      }
    }

    const normalizedError = new Error(resolvedMessage);
    normalizedError.status = error.response?.status || 0;
    normalizedError.data = error.response?.data || null;
    return Promise.reject(normalizedError);
  }
);

export const healthAPI = {
  getStatus: async () => (await api.get('/health')).data,
  verifyDatabase: async () => (await api.post('/health/verify')).data,
};

export const authAPI = {
  register: async (payload) => (await api.post('/auth/customer/register', payload)).data,
  adminLogin: async (payload) => (await api.post('/auth/admin/login', payload)).data,
  customerLogin: async (payload) => (await api.post('/auth/customer/login', payload)).data,
  login: async (payload) => (await api.post('/auth/login', payload)).data,
  logout: async () => (await api.post('/auth/logout')).data,
  forgotPassword: async (payload) => (await api.post('/auth/forgot-password', payload)).data,
  verifyResetToken: async (token) =>
    (await api.get(`/auth/verify-reset-token/${encodeURIComponent(token)}`)).data,
  resetPassword: async (payload) => (await api.post('/auth/reset-password', payload)).data,
  getMe: async () => (await api.get('/auth/me')).data,
  getCustomerOverview: async () => (await api.get('/auth/customer-overview')).data,
  getAdminOverview: async () => (await api.get('/auth/admin-overview')).data,
};

export const customerAPI = {
  getProfile: async () => (await api.get('/customer/profile')).data,
  updateProfile: async (payload) => (await api.put('/customer/profile', payload)).data,
  changePassword: async (payload) => (await api.put('/customer/change-password', payload)).data,

  // Catalog & Company Info
  getLiveCatalog: async (params = {}) => (await api.get('/catalog/products', { params })).data,
  getLiveProductDetail: async (id) => (await api.get(`/catalog/products/${id}`)).data,
  getCompanyInfo: async () => (await api.get('/catalog/company')).data,

  // Cart & Checkout
  getCart: async () => (await api.get('/customer/cart')).data,
  addToCart: async (payload) => (await api.post('/customer/cart/items', payload)).data,
  updateCartItem: async (productId, quantity) =>
    (await api.put(`/customer/cart/items/${productId}`, { quantity })).data,
  removeCartItem: async (productId) =>
    (await api.delete(`/customer/cart/items/${productId}`)).data,
  checkoutCart: async (payload) => (await api.post('/customer/cart/checkout', payload)).data,

  // Orders
  getOrders: async () => (await api.get('/customer/orders')).data,
  getOrderById: async (id) => (await api.get(`/customer/orders/${id}`)).data,
  cancelOrder: async (id, reason) =>
    (await api.patch(`/customer/orders/${id}/cancel`, { reason })).data,
  requestOrderCancellation: async (id, reason) =>
    (await api.post(`/customer/orders/${id}/cancel-request`, { reason })).data,
  getOrderInvoice: async (id) => (await api.get(`/customer/orders/${id}/invoice`)).data,

  // Quotations
  getQuotations: async () => (await api.get('/customer/quotations')).data,
  requestQuotation: async (payload) => (await api.post('/customer/quotations', payload)).data,
  respondToQuotation: async (id, decision) =>
    (await api.patch(`/customer/quotations/${id}/respond`, { decision })).data,

  // Cost Estimation & BOQ
  getBoqConfig: async () => (await api.get('/customer/boq/config')).data,
  calculateBoq: async (payload) => (await api.post('/customer/boq/calculate', payload)).data,
  getMyBoqs: async () => (await api.get('/customer/boqs')).data,
  getMyBoqById: async (id) => (await api.get(`/customer/boqs/${id}`)).data,
  saveBoq: async (payload) => (await api.post('/customer/boqs', payload)).data,
  updateBoq: async (id, payload) => (await api.put(`/customer/boqs/${id}`, payload)).data,
  requestQuotationFromBoq: async (id, payload = {}) =>
    (await api.post(`/customer/boqs/${id}/request-quotation`, payload)).data,

  // Consultancy
  getConsultancies: async () => (await api.get('/customer/consultancy')).data,
  createConsultancyBooking: async (payload) =>
    (await api.post('/customer/consultancy', payload)).data,

  // Enquiries / Contact Us
  getMyEnquiries: async () => (await api.get('/customer/enquiries')).data,
  submitEnquiry: async (payload) => (await api.post('/customer/enquiries', payload)).data,

  // Notifications
  getNotifications: async () => (await api.get('/customer/notifications')).data,
  markNotificationRead: async (id) =>
    (await api.patch(`/customer/notifications/${id}/read`)).data,
  markAllNotificationsRead: async () =>
    (await api.patch('/customer/notifications/read-all')).data,

  // AI Construction Assistant & Recommender
  getAiConfig: async () => (await api.get('/ai/config')).data,
  getAiConversations: async () => (await api.get('/ai/conversations')).data,
  createAiConversation: async (title) => (await api.post('/ai/conversations', { title })).data,
  getAiConversationById: async (id) => (await api.get(`/ai/conversations/${id}`)).data,
  sendAiChat: async (payload) => (await api.post('/ai/chat', payload)).data,
  getAiRecommendations: async (payload) => (await api.post('/ai/recommend', payload)).data,
  estimateAiBudget: async (payload) => (await api.post('/ai/budget-estimate', payload)).data,
  submitAiFeedback: async (payload) => (await api.post('/ai/feedback', payload)).data,
};

export const adminCustomerAPI = {
  listCustomers: async (params = {}) => (await api.get('/admin/customers', { params })).data,
  getCustomerById: async (id) => (await api.get(`/admin/customers/${id}`)).data,
  updateCustomerInfo: async (id, payload) => (await api.put(`/admin/customers/${id}`, payload)).data,
  updateCustomerStatus: async (id, status) =>
    (await api.patch(`/admin/customers/${id}/status`, { status })).data,
  deleteCustomer: async (id) => (await api.delete(`/admin/customers/${id}`)).data,
};

const multipartConfig = { headers: { 'Content-Type': 'multipart/form-data' } };

export const adminAPI = {
  // Module 2: Dashboard Analytics
  getDashboardAnalytics: async () => (await api.get('/admin/dashboard/analytics')).data,

  // Module 3: Products
  listProducts: async (params = {}) => (await api.get('/admin/products', { params })).data,
  getProductById: async (id) => (await api.get(`/admin/products/${id}`)).data,
  createProduct: async (formData) =>
    (await api.post('/admin/products', formData, multipartConfig)).data,
  updateProduct: async (id, formData) =>
    (await api.put(`/admin/products/${id}`, formData, multipartConfig)).data,
  deleteProduct: async (id) => (await api.delete(`/admin/products/${id}`)).data,

  // Module 4: Categories
  listCategories: async (params = {}) => (await api.get('/admin/categories', { params })).data,
  createCategory: async (formData) =>
    (await api.post('/admin/categories', formData, multipartConfig)).data,
  updateCategory: async (id, formData) =>
    (await api.put(`/admin/categories/${id}`, formData, multipartConfig)).data,
  deleteCategory: async (id, reassignTo) =>
    (
      await api.delete(`/admin/categories/${id}`, {
        params: reassignTo ? { reassignTo } : {},
      })
    ).data,

  // Module 5: Price Management
  listPricing: async (params = {}) => (await api.get('/admin/pricing', { params })).data,
  getPriceHistory: async (params = {}) => (await api.get('/admin/pricing/history', { params })).data,
  updatePrice: async (id, payload) => (await api.put(`/admin/pricing/${id}`, payload)).data,
  removeExpiredOffers: async () => (await api.post('/admin/pricing/remove-expired')).data,

  // Module 6: Stock Management
  listStock: async (params = {}) => (await api.get('/admin/stock', { params })).data,
  getStockHistory: async (params = {}) => (await api.get('/admin/stock/history', { params })).data,
  adjustStock: async (id, payload) => (await api.post(`/admin/stock/${id}/adjust`, payload)).data,

  // Module 7: Suppliers
  listSuppliers: async (params = {}) => (await api.get('/admin/suppliers', { params })).data,
  getSupplierById: async (id) => (await api.get(`/admin/suppliers/${id}`)).data,
  createSupplier: async (payload) => (await api.post('/admin/suppliers', payload)).data,
  updateSupplier: async (id, payload) => (await api.put(`/admin/suppliers/${id}`, payload)).data,
  associateSupplierProducts: async (id, productIds) =>
    (await api.put(`/admin/suppliers/${id}/products`, { productIds })).data,
  deleteSupplier: async (id) => (await api.delete(`/admin/suppliers/${id}`)).data,

  // Module 8: Orders, Delivery, Cancellations & Invoices
  listOrders: async (params = {}) => (await api.get('/admin/orders', { params })).data,
  getOrderById: async (id) => (await api.get(`/admin/orders/${id}`)).data,
  createOrder: async (payload) => (await api.post('/admin/orders', payload)).data,
  updateOrderStatus: async (id, payload) =>
    (await api.patch(`/admin/orders/${id}/status`, payload)).data,
  updateOrderDelivery: async (id, payload) =>
    (await api.patch(`/admin/orders/${id}/delivery`, payload)).data,
  reviewOrderCancellation: async (id, payload) =>
    (await api.patch(`/admin/orders/${id}/cancellation`, payload)).data,
  getOrderInvoice: async (id) => (await api.get(`/admin/orders/${id}/invoice`)).data,
  addOrderNote: async (id, note) => (await api.post(`/admin/orders/${id}/notes`, { note })).data,

  // Module 9: Payments & Refunds
  listPayments: async (params = {}) => (await api.get('/admin/payments', { params })).data,
  updatePaymentStatus: async (id, payload) =>
    (await api.patch(`/admin/payments/${id}/status`, payload)).data,
  processPaymentRefund: async (id, payload) =>
    (await api.post(`/admin/payments/${id}/refund`, payload)).data,

  // Module 10: Enquiries
  listEnquiries: async (params = {}) => (await api.get('/admin/enquiries', { params })).data,
  respondToEnquiry: async (id, payload) =>
    (await api.post(`/admin/enquiries/${id}/respond`, payload)).data,
  updateEnquiryStatus: async (id, status) =>
    (await api.patch(`/admin/enquiries/${id}/status`, { status })).data,

  // Module 11: Quotations
  listQuotations: async (params = {}) => (await api.get('/admin/quotations', { params })).data,
  createQuotation: async (payload) => (await api.post('/admin/quotations', payload)).data,
  updateQuotation: async (id, payload) => (await api.put(`/admin/quotations/${id}`, payload)).data,
  sendQuotation: async (id) => (await api.post(`/admin/quotations/${id}/send`)).data,

  // BOQ Management
  listBoqs: async (params = {}) => (await api.get('/admin/boqs', { params })).data,
  getBoqById: async (id) => (await api.get(`/admin/boqs/${id}`)).data,
  updateBoqStatus: async (id, payload) =>
    (await api.patch(`/admin/boqs/${id}/status`, payload)).data,
  convertBoqToQuotation: async (id, payload = {}) =>
    (await api.post(`/admin/boqs/${id}/convert-quotation`, payload)).data,

  // Module 12: Consultancy
  listConsultancies: async (params = {}) => (await api.get('/admin/consultancy', { params })).data,
  updateConsultancyBooking: async (id, payload) =>
    (await api.patch(`/admin/consultancy/${id}`, payload)).data,

  // Module 13: Reports
  generateReport: async (params = {}) => (await api.get('/admin/reports', { params })).data,

  // Module 14: Chatbot
  listFaqs: async (params = {}) => (await api.get('/admin/chatbot/faqs', { params })).data,
  createFaq: async (payload) => (await api.post('/admin/chatbot/faqs', payload)).data,
  updateFaq: async (id, payload) => (await api.put(`/admin/chatbot/faqs/${id}`, payload)).data,
  deleteFaq: async (id) => (await api.delete(`/admin/chatbot/faqs/${id}`)).data,
  getChatbotOverview: async (params = {}) =>
    (await api.get('/admin/chatbot/overview', { params })).data,
  resolveChatbotConversation: async (id, payload) =>
    (await api.patch(`/admin/chatbot/conversations/${id}/resolve`, payload)).data,
  getAiSettings: async () => (await api.get('/admin/chatbot/ai-settings')).data,
  updateAiSettings: async (payload) => (await api.put('/admin/chatbot/ai-settings', payload)).data,

  // Module 15: Settings
  getSettings: async () => (await api.get('/admin/settings')).data,
  updateAdminProfile: async (payload) => (await api.put('/admin/settings/profile', payload)).data,
  changeAdminPassword: async (payload) => (await api.put('/admin/settings/password', payload)).data,
  updateCompanySettings: async (formData) =>
    (await api.put('/admin/settings/company', formData, multipartConfig)).data,
};

export { TOKEN_STORAGE_KEY };
export default api;
