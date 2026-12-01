import axios from 'axios';

const API = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  withCredentials: true,
});

// Auth
export const loginAdmin = (credentials) => API.post('/auth/login', credentials);
export const logoutAdmin = () => API.post('/auth/logout');
export const verifyAdminToken = () => API.get('/auth/verify');

// Inventory
export const getInventory = () => API.get('/inventory');
export const getInventoryById = (id) => API.get(`/inventory/${id}`);
export const createInventory = (data) => API.post('/inventory', data);
export const updateInventory = (id, data) => API.put(`/inventory/${id}`, data);
export const deleteInventory = (id) => API.delete(`/inventory/${id}`);
export const bulkInsertInventory = (items) => API.post('/inventory/bulk', { items });
export const checkStockForDate = (date, returnDate) => API.get('/inventory/check-stock', { params: { date, returnDate } });

// Bookings
export const getBookings = (params) => API.get('/bookings', { params });
export const getBookingById = (id) => API.get(`/bookings/${id}`);
export const trackBookings = (phone) => API.get(`/bookings/track/${encodeURIComponent(phone)}`);
export const checkAvailability = (data) => API.post('/bookings/check-availability', data);
export const createBooking = (data) => API.post('/bookings', data);
export const updateBooking = (id, data) => API.put(`/bookings/${id}`, data);
export const verifyAdvancePayment = (id, data) => API.put(`/bookings/${id}/verify-advance`, data);
export const submitBalancePayment = (id, data) => API.post(`/bookings/${id}/balance-payment`, data);
export const verifyBalancePayment = (id, data) => API.put(`/bookings/${id}/verify-balance`, data);
export const deleteBooking = (id) => API.delete(`/bookings/${id}`);
export const updateReturn = (id, data) => API.put(`/bookings/${id}/return`, data);

// Dashboard
export const getDashboardStats = () => API.get('/dashboard/stats');
export const getDateUtilization = (params) => API.get('/dashboard/utilization', { params });
export const getShopInfo = () => API.get('/dashboard/shop-info');
export const getAdminAlerts = () => API.get('/dashboard/alerts');
export const sendTestTelegram = () => API.post('/dashboard/test-telegram');
export const markAllBookingsSeen = () => API.put('/bookings/mark-seen');

// UPI Advance Settings (Admin CRUD)
export const getUpiSettings = () => API.get('/upi-settings');
export const createUpiSetting = (data) => API.post('/upi-settings', data);
export const updateUpiSetting = (id, data) => API.put(`/upi-settings/${id}`, data);
export const activateUpiSetting = (id) => API.patch(`/upi-settings/${id}/activate`);
export const deleteUpiSetting = (id) => API.delete(`/upi-settings/${id}`);

// Event Sets (Public + Admin CRUD)
export const getPublicEventSets = () => API.get('/event-sets');
export const getPublicEventSetById = (id) => API.get(`/event-sets/${id}`);
export const getAdminEventSets = () => API.get('/event-sets/admin/all');
export const createEventSet = (data) => API.post('/event-sets', data);
export const updateEventSet = (id, data) => API.put(`/event-sets/${id}`, data);
export const deleteEventSet = (id) => API.delete(`/event-sets/${id}`);
export const addEventSetItem = (id, data) => API.post(`/event-sets/${id}/items`, data);
export const updateEventSetItem = (id, itemRowId, data) => API.put(`/event-sets/${id}/items/${itemRowId}`, data);
export const deleteEventSetItem = (id, itemRowId) => API.delete(`/event-sets/${id}/items/${itemRowId}`);

// PDF
export const downloadPDF = (bookingId, token) => {
  const base = `${API.defaults.baseURL}/pdf/download/${bookingId}`;
  return token ? `${base}?token=${encodeURIComponent(token)}` : base;
};
