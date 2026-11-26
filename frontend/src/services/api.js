/**
 * Centralized API service using Axios.
 * Configured with environment-driven base URL, in-memory token management,
 * withCredentials for HttpOnly refresh cookies, and automatic token refresh.
 */
import axios from 'axios';

const rawApiBaseUrl =
  import.meta.env.VITE_API_BASE_URL ||
  (import.meta.env.DEV ? 'http://localhost:5000/api' : '/api');
const API_BASE_URL = rawApiBaseUrl.replace(/\/+$/, '');

// In-memory token storage (never stored in localStorage for maximum security)
let inMemoryAccessToken = null;

export const setAuthToken = (token) => {
  inMemoryAccessToken = token;
};

export const getAuthToken = () => {
  return inMemoryAccessToken;
};

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  withCredentials: true, // Enables browser to send HttpOnly refresh cookies
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

// Request interceptor: attaches Bearer token from memory
apiClient.interceptors.request.use(
  (config) => {
    if (inMemoryAccessToken) {
      config.headers.Authorization = `Bearer ${inMemoryAccessToken}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Track ongoing refresh promise to prevent multiple parallel refresh calls
let isRefreshing = false;
let failedQueue = [];

const processQueue = (error, token = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token);
    }
  });
  failedQueue = [];
};

// Response interceptor: handles silent token refresh on 401
apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    // Do not attempt refresh on auth endpoints (login, register, refresh itself)
    const isAuthRoute =
      originalRequest.url.includes('/auth/login') ||
      originalRequest.url.includes('/auth/register') ||
      originalRequest.url.includes('/auth/refresh');

    if (error.response?.status === 401 && !originalRequest._retry && !isAuthRoute) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then((token) => {
            originalRequest.headers.Authorization = `Bearer ${token}`;
            return apiClient(originalRequest);
          })
          .catch((err) => Promise.reject(err));
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const refreshResponse = await axios.post(
          `${API_BASE_URL}/auth/refresh`,
          {},
          { withCredentials: true }
        );

        const newAccessToken = refreshResponse.data.access_token;
        setAuthToken(newAccessToken);
        processQueue(null, newAccessToken);

        originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
        return apiClient(originalRequest);
      } catch (refreshErr) {
        processQueue(refreshErr, null);
        setAuthToken(null);
        return Promise.reject(refreshErr);
      } finally {
        isRefreshing = false;
      }
    }

    const errorData = {
      message: error.response?.data?.message || error.message || 'Network error occurred.',
      status: error.response?.status || 0,
      data: error.response?.data || null,
      isNetworkError: !error.response,
    };
    return Promise.reject(errorData);
  }
);

// -------------------------------------------------------------
// System Health Endpoints
// -------------------------------------------------------------
export const checkBackendHealth = async () => {
  const response = await apiClient.get('/health');
  return response.data;
};

export const checkDatabaseHealth = async () => {
  const response = await apiClient.get('/db-health');
  return response.data;
};

// -------------------------------------------------------------
// Authentication Endpoints
// -------------------------------------------------------------
export const registerUser = async (userData) => {
  const response = await apiClient.post('/auth/register', userData);
  return response.data;
};

export const loginUser = async (credentials) => {
  const response = await apiClient.post('/auth/login', credentials);
  return response.data;
};

export const logoutUser = async () => {
  try {
    const response = await apiClient.post('/auth/logout');
    return response.data;
  } finally {
    setAuthToken(null);
  }
};

export const getMe = async () => {
  const response = await apiClient.get('/auth/me');
  return response.data;
};

export const refreshToken = async () => {
  const response = await apiClient.post('/auth/refresh');
  return response.data;
};

// -------------------------------------------------------------
// Artisan Profile & Dashboard Endpoints
// -------------------------------------------------------------
export const getArtisanDashboard = async () => {
  const response = await apiClient.get('/artisan/dashboard');
  return response.data;
};

export const getArtisanProfile = async () => {
  const response = await apiClient.get('/artisan/profile');
  return response.data;
};

export const getArtisanProfileCompletion = async () => {
  const response = await apiClient.get('/artisan/profile/completion');
  return response.data;
};

export const saveArtisanProfile = async (profileData) => {
  const response = await apiClient.put('/artisan/profile', profileData);
  return response.data;
};

// -------------------------------------------------------------
// Product Inventory Endpoints (Artisan Owned)
// -------------------------------------------------------------
export const getArtisanProducts = async (filters = {}) => {
  const params = new URLSearchParams();
  if (filters.status && filters.status !== 'all') params.append('status', filters.status);
  if (filters.category_id) params.append('category_id', filters.category_id);
  if (filters.search) params.append('search', filters.search);

  const response = await apiClient.get(`/artisan/products?${params.toString()}`);
  return response.data;
};

export const getArtisanProduct = async (productId) => {
  const response = await apiClient.get(`/artisan/products/${productId}`);
  return response.data;
};

export const createArtisanProduct = async (productData) => {
  const response = await apiClient.post('/artisan/products', productData);
  return response.data;
};

export const updateArtisanProduct = async (productId, productData) => {
  const response = await apiClient.put(`/artisan/products/${productId}`, productData);
  return response.data;
};

export const deleteArtisanProduct = async (productId) => {
  const response = await apiClient.delete(`/artisan/products/${productId}`);
  return response.data;
};

export const getCategories = async () => {
  const response = await apiClient.get('/artisan/categories');
  return response.data;
};

// -------------------------------------------------------------
// AI Product Catalog Generator Endpoints
// -------------------------------------------------------------
export const getAiConfigStatus = async () => {
  const response = await apiClient.get('/artisan/ai-config');
  return response.data;
};

export const generateProductCatalog = async (productId, language = 'en') => {
  const response = await apiClient.post(
    `/artisan/products/${productId}/generate-catalog`,
    { language },
    { timeout: 60000 }
  );
  return response.data;
};

export const getProductCatalog = async (productId, language) => {
  const params = language ? `?lang=${language}` : '';
  const response = await apiClient.get(`/artisan/products/${productId}/catalog${params}`);
  return response.data;
};

export const saveProductCatalog = async (productId, catalogData) => {
  const response = await apiClient.put(`/artisan/products/${productId}/catalog`, catalogData);
  return response.data;
};

export const publishProductCatalog = async (productId, catalogData = {}) => {
  const response = await apiClient.post(`/artisan/products/${productId}/publish`, catalogData);
  return response.data;
};

// -------------------------------------------------------------
// AI-Powered Image Enhancement Endpoints
// -------------------------------------------------------------
export const getEnhancementPresets = async () => {
  const response = await apiClient.get('/artisan/images/presets');
  return response.data;
};

export const enhanceProductImage = async (payload, isMultipart = false) => {
  const headers = isMultipart ? { 'Content-Type': 'multipart/form-data' } : {};
  const response = await apiClient.post('/artisan/images/enhance', payload, {
    headers,
    timeout: 60000,
  });
  return response.data;
};

export const selectProductImageVersion = async (productId, selectedVersion, enhancementId = null) => {
  const response = await apiClient.post('/artisan/images/select', {
    product_id: productId,
    selected_version: selectedVersion,
    enhancement_id: enhancementId,
  });
  return response.data;
};

export const getProductEnhancement = async (productId) => {
  const response = await apiClient.get(`/artisan/products/${productId}/enhancement`);
  return response.data;
};

// -------------------------------------------------------------
// Evidence-Based Market Pricing Analysis Endpoints
// -------------------------------------------------------------
export const getProductPricing = async (productId, language = 'en') => {
  const response = await apiClient.get(`/artisan/products/${productId}/pricing?lang=${language}`);
  return response.data;
};

export const analyzeProductPricing = async (productId, costInputs = {}, language = 'en') => {
  const response = await apiClient.post(`/artisan/products/${productId}/pricing/analyze`, {
    cost_inputs: costInputs,
    language,
  });
  return response.data;
};

export const analyzeMarketPrice = async (pricingPayload) => {
  const response = await apiClient.post('/artisan/products/pricing/analyze', pricingPayload);
  return response.data;
};

export const updateProductPricingCosts = async (productId, costInputs, language = 'en') => {
  const response = await apiClient.put(`/artisan/products/${productId}/pricing/costs`, {
    ...costInputs,
    language,
  });
  return response.data;
};

export const confirmFinalPrice = async (productId, confirmedPrice) => {
  const response = await apiClient.post(`/artisan/products/${productId}/pricing/confirm`, {
    confirmed_price: confirmedPrice,
  });
  return response.data;
};

export const addMarketComparable = async (productId, benchmarkData) => {
  const response = await apiClient.post(`/artisan/products/${productId}/pricing/comparables`, benchmarkData);
  return response.data;
};

export const deleteMarketComparable = async (productId, benchmarkId) => {
  const response = await apiClient.delete(`/artisan/products/${productId}/pricing/comparables/${benchmarkId}`);
  return response.data;
};

// -------------------------------------------------------------
// Milestone 9: Market Opportunities & Insights Endpoints
// -------------------------------------------------------------
export const getMarketOpportunities = async (params = {}) => {
  const query = new URLSearchParams();
  if (params.category) query.append('category', params.category);
  if (params.type) query.append('type', params.type);
  if (params.saved_only) query.append('saved_only', 'true');
  if (params.product_id) query.append('product_id', params.product_id);

  const qs = query.toString();
  const endpoint = qs ? `/artisan/market-opportunities?${qs}` : '/artisan/market-opportunities';
  const response = await apiClient.get(endpoint);
  return response.data;
};

export const analyzeProductMarketOpportunities = async (productId, language = 'en') => {
  const response = await apiClient.post(`/artisan/products/${productId}/market-opportunities/analyze`, {
    language,
  });
  return response.data;
};

export const getProductMarketOpportunities = async (productId, language = 'en') => {
  const response = await apiClient.get(`/artisan/products/${productId}/market-opportunities?lang=${language}`);
  return response.data;
};

export const getOpportunityDetails = async (opportunityId) => {
  const response = await apiClient.get(`/artisan/market-opportunities/${opportunityId}`);
  return response.data;
};

export const saveArtisanOpportunity = async (opportunityId, data = {}) => {
  const response = await apiClient.post(`/artisan/market-opportunities/${opportunityId}/save`, data);
  return response.data;
};

export const unsaveArtisanOpportunity = async (opportunityId) => {
  const response = await apiClient.delete(`/artisan/market-opportunities/${opportunityId}/save`);
  return response.data;
};

export const updateOpportunityStatus = async (opportunityId, status) => {
  const response = await apiClient.patch(`/artisan/market-opportunities/${opportunityId}/status`, {
    status,
  });
  return response.data;
};

export const getPortfolioMarketInsights = async (language = 'en') => {
  const response = await apiClient.get(`/artisan/market-insights?lang=${language}`);
  return response.data;
};

export const refreshPortfolioMarketInsights = async (language = 'en') => {
  const response = await apiClient.post('/artisan/market-insights/refresh', { language });
  return response.data;
};

// -------------------------------------------------------------
// Product Image Upload & Resolution
// -------------------------------------------------------------
export const uploadProductImage = async (formData, onUploadProgress) => {
  const response = await apiClient.post('/artisan/products/upload', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
    onUploadProgress: (progressEvent) => {
      if (onUploadProgress && progressEvent.total) {
        const percentCompleted = Math.round((progressEvent.loaded * 100) / progressEvent.total);
        onUploadProgress(percentCompleted);
      }
    },
  });
  return response.data;
};

export const getProductImageUrl = (url) => {
  if (!url) return null;
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('blob:') || url.startsWith('data:')) {
    return url;
  }
  const hostBase = API_BASE_URL.replace(/\/api\/?$/, '');
  return `${hostBase}${url.startsWith('/') ? '' : '/'}${url}`;
};

// -------------------------------------------------------------
// Milestone 10: Marketplace & Public Storefront APIs
// -------------------------------------------------------------
export const getMarketplaceProducts = async (params = {}) => {
  const response = await apiClient.get('/marketplace/products', { params });
  return response.data;
};

export const getFeaturedProducts = async (limit = 6) => {
  const response = await apiClient.get('/marketplace/featured', { params: { limit } });
  return response.data;
};

export const getMarketplaceCategories = async () => {
  const response = await apiClient.get('/marketplace/categories');
  return response.data;
};

export const getMarketplaceRegions = async () => {
  const response = await apiClient.get('/marketplace/regions');
  return response.data;
};

export const getMarketplaceProductDetails = async (productId, language = 'en') => {
  const response = await apiClient.get(`/marketplace/products/${productId}`, {
    params: { lang: language },
  });
  return response.data;
};

export const getArtisanStorefront = async (artisanId) => {
  const response = await apiClient.get(`/marketplace/artisans/${artisanId}`);
  return response.data;
};

export const submitBuyerEnquiry = async (productId, enquiryData) => {
  const response = await apiClient.post(`/marketplace/products/${productId}/enquire`, enquiryData);
  return response.data;
};

// -------------------------------------------------------------
// Milestone 11: Buyer Enquiries, Conversation & Notifications
// -------------------------------------------------------------
export const getBuyerEnquiries = async (params = {}) => {
  const response = await apiClient.get('/buyer/enquiries', { params });
  return response.data;
};

export const getArtisanEnquiries = async (params = {}) => {
  const response = await apiClient.get('/artisan/enquiries', { params });
  return response.data;
};

export const getEnquiryDetails = async (enquiryId) => {
  const response = await apiClient.get(`/enquiries/${enquiryId}`);
  return response.data;
};

export const getEnquiryMessages = async (enquiryId) => {
  const response = await apiClient.get(`/enquiries/${enquiryId}/messages`);
  return response.data;
};

export const sendEnquiryMessage = async (enquiryId, message) => {
  const response = await apiClient.post(`/enquiries/${enquiryId}/messages`, { message });
  return response.data;
};

export const updateEnquiryStatus = async (enquiryId, status, notes = '') => {
  const response = await apiClient.patch(`/enquiries/${enquiryId}/status`, { status, notes });
  return response.data;
};

export const getNotifications = async (params = {}) => {
  const response = await apiClient.get('/notifications', { params });
  return response.data;
};

export const markNotificationRead = async (notificationId) => {
  const response = await apiClient.patch(`/notifications/${notificationId}/read`);
  return response.data;
};

export const markAllNotificationsRead = async () => {
  const response = await apiClient.post('/notifications/mark-all-read');
  return response.data;
};

// -------------------------------------------------------------
// Milestone 12: Order Management & Purchase Workflow
// -------------------------------------------------------------
export const createOrder = async (orderData) => {
  const response = await apiClient.post('/orders', orderData);
  return response.data;
};

export const getBuyerOrders = async (params = {}) => {
  const response = await apiClient.get('/buyer/orders', { params });
  return response.data;
};

export const getArtisanOrders = async (params = {}) => {
  const response = await apiClient.get('/artisan/orders', { params });
  return response.data;
};

export const getOrderDetails = async (orderId) => {
  const response = await apiClient.get(`/orders/${orderId}`);
  return response.data;
};

export const updateOrderStatus = async (orderId, status, notes = '') => {
  const response = await apiClient.patch(`/orders/${orderId}/status`, { status, notes });
  return response.data;
};

export const cancelOrder = async (orderId, notes = '') => {
  const response = await apiClient.post(`/orders/${orderId}/cancel`, { notes });
  return response.data;
};

export const getOrderHistory = async (orderId) => {
  const response = await apiClient.get(`/orders/${orderId}/history`);
  return response.data;
};

// -------------------------------------------------------------
// Milestone 13: Intelligent Buyer-Artisan Matching & Recommendations
// -------------------------------------------------------------
export const getRecommendedProducts = async (params = {}) => {
  const response = await apiClient.get('/recommendations/products', { params });
  return response.data;
};

export const getMatchingProducts = async (params = {}) => {
  const response = await apiClient.get('/matching/products', { params });
  return response.data;
};

export const getRecommendedArtisans = async (params = {}) => {
  const response = await apiClient.get('/recommendations/artisans', { params });
  return response.data;
};

export const getMatchingArtisans = async (params = {}) => {
  const response = await apiClient.get('/matching/artisans', { params });
  return response.data;
};

export const recordRecommendationFeedback = async (feedbackData) => {
  const response = await apiClient.post('/recommendations/feedback', feedbackData);
  return response.data;
};

export const getBuyerFavourites = async (params = {}) => {
  const response = await apiClient.get('/recommendations/favourites', { params });
  return response.data;
};

export const getBuyerPreferences = async () => {
  const response = await apiClient.get('/buyer/preferences');
  return response.data;
};

export const updateBuyerPreferences = async (preferencesData) => {
  const response = await apiClient.put('/buyer/preferences', preferencesData);
  return response.data;
};

export const recordProductInteraction = async (productId, interactionType = 'view', metadata = {}) => {
  const response = await apiClient.post(`/products/${productId}/interaction`, {
    interaction_type: interactionType,
    metadata,
  });
  return response.data;
};

// -------------------------------------------------------------
// Milestone 14: Admin Dashboard & Platform Governance
// -------------------------------------------------------------
export const getAdminDashboardStats = async () => {
  const response = await apiClient.get('/admin/dashboard');
  return response.data;
};

export const getAdminActivity = async (limit = 5) => {
  const response = await apiClient.get('/admin/activity', { params: { limit } });
  return response.data;
};

export const getAdminUsers = async (params = {}) => {
  const response = await apiClient.get('/admin/users', { params });
  return response.data;
};

export const getAdminUserDetails = async (userId) => {
  const response = await apiClient.get(`/admin/users/${userId}`);
  return response.data;
};

export const updateAdminUserStatus = async (userId, isActive, notes = '') => {
  const response = await apiClient.patch(`/admin/users/${userId}/status`, {
    is_active: isActive,
    notes,
  });
  return response.data;
};

export const getAdminArtisans = async (params = {}) => {
  const response = await apiClient.get('/admin/artisans', { params });
  return response.data;
};

export const getAdminArtisanDetails = async (artisanId) => {
  const response = await apiClient.get(`/admin/artisans/${artisanId}`);
  return response.data;
};

export const updateAdminArtisanVerification = async (artisanId, verificationStatus, moderationNotes = '') => {
  const response = await apiClient.patch(`/admin/artisans/${artisanId}/verification`, {
    verification_status: verificationStatus,
    moderation_notes: moderationNotes,
  });
  return response.data;
};

export const getAdminProducts = async (params = {}) => {
  const response = await apiClient.get('/admin/products', { params });
  return response.data;
};

export const getAdminProductDetails = async (productId) => {
  const response = await apiClient.get(`/admin/products/${productId}`);
  return response.data;
};

export const moderateAdminProduct = async (productId, status, moderationNotes = '') => {
  const response = await apiClient.patch(`/admin/products/${productId}/moderation`, {
    status,
    moderation_notes: moderationNotes,
  });
  return response.data;
};

export const getAdminOrders = async (params = {}) => {
  const response = await apiClient.get('/admin/orders', { params });
  return response.data;
};

export const getAdminOrderDetails = async (orderId) => {
  const response = await apiClient.get(`/admin/orders/${orderId}`);
  return response.data;
};

export const updateAdminOrderStatus = async (orderId, newStatus, adminNotes = '') => {
  const response = await apiClient.patch(`/admin/orders/${orderId}/status`, {
    new_status: newStatus,
    admin_notes: adminNotes,
  });
  return response.data;
};

export const getAdminEnquiries = async (params = {}) => {
  const response = await apiClient.get('/admin/enquiries', { params });
  return response.data;
};

export const getAdminEnquiryDetails = async (enquiryId) => {
  const response = await apiClient.get(`/admin/enquiries/${enquiryId}`);
  return response.data;
};

export const getAdminAnalytics = async (timeframe = 'all') => {
  const response = await apiClient.get('/admin/analytics', { params: { timeframe } });
  return response.data;
};

export const getAdminAuditLogs = async (params = {}) => {
  const response = await apiClient.get('/admin/audit-logs', { params });
  return response.data;
};

// -------------------------------------------------------------
// Buyer Shopping Cart APIs (Buyer-exclusive)
// -------------------------------------------------------------
export const getCart = async () => {
  const response = await apiClient.get('/cart');
  return response.data;
};

export const addToCartApi = async (productId, quantity = 1) => {
  const response = await apiClient.post('/cart', {
    product_id: productId,
    quantity,
  });
  return response.data;
};

export const updateCartItemApi = async (itemId, quantity) => {
  const response = await apiClient.put(`/cart/${itemId}`, { quantity });
  return response.data;
};

export const removeCartItemApi = async (itemId) => {
  const response = await apiClient.delete(`/cart/${itemId}`);
  return response.data;
};

export const clearCartApi = async () => {
  const response = await apiClient.delete('/cart');
  return response.data;
};

export default apiClient;
