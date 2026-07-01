import api from './client.js';

// Thin wrappers around the REST API, grouped by module.

export const authApi = {
  login: (payload) => api.post('/auth/login', payload).then((r) => r.data),
  me: () => api.get('/auth/me').then((r) => r.data),
};

export const productsApi = {
  list: (params) => api.get('/products', { params }).then((r) => r.data),
  get: (id) => api.get(`/products/${id}`).then((r) => r.data),
  create: (payload) => api.post('/products', payload).then((r) => r.data),
  update: (id, payload) => api.put(`/products/${id}`, payload).then((r) => r.data),
  remove: (id) => api.delete(`/products/${id}`).then((r) => r.data),
};

export const categoriesApi = {
  list: () => api.get('/categories').then((r) => r.data),
  create: (payload) => api.post('/categories', payload).then((r) => r.data),
  update: (id, payload) => api.put(`/categories/${id}`, payload).then((r) => r.data),
  remove: (id) => api.delete(`/categories/${id}`).then((r) => r.data),
};

export const warehousesApi = {
  list: () => api.get('/warehouses').then((r) => r.data),
  create: (payload) => api.post('/warehouses', payload).then((r) => r.data),
  update: (id, payload) => api.put(`/warehouses/${id}`, payload).then((r) => r.data),
  remove: (id) => api.delete(`/warehouses/${id}`).then((r) => r.data),
  transfer: (payload) => api.post('/warehouses/transfer', payload).then((r) => r.data),
};

export const suppliersApi = {
  list: () => api.get('/suppliers').then((r) => r.data),
  get: (id) => api.get(`/suppliers/${id}`).then((r) => r.data),
  create: (payload) => api.post('/suppliers', payload).then((r) => r.data),
  update: (id, payload) => api.put(`/suppliers/${id}`, payload).then((r) => r.data),
  remove: (id) => api.delete(`/suppliers/${id}`).then((r) => r.data),
};

export const stockApi = {
  byWarehouse: (warehouseId) => api.get(`/stock/${warehouseId}`).then((r) => r.data),
  adjust: (payload) => api.post('/stock/adjust', payload).then((r) => r.data),
  count: (payload) => api.post('/stock/count', payload).then((r) => r.data),
  movements: (params) => api.get('/stock/movements', { params }).then((r) => r.data),
  low: () => api.get('/stock/low').then((r) => r.data),
};

export const purchaseOrdersApi = {
  list: (params) => api.get('/purchase-orders', { params }).then((r) => r.data),
  get: (id) => api.get(`/purchase-orders/${id}`).then((r) => r.data),
  create: (payload) => api.post('/purchase-orders', payload).then((r) => r.data),
  setStatus: (id, status) => api.patch(`/purchase-orders/${id}/status`, { status }).then((r) => r.data),
  receive: (id, lines) => api.patch(`/purchase-orders/${id}/receive`, lines ? { lines } : {}).then((r) => r.data),
  remove: (id) => api.delete(`/purchase-orders/${id}`).then((r) => r.data),
};

export const salesOrdersApi = {
  list: (params) => api.get('/sales-orders', { params }).then((r) => r.data),
  get: (id) => api.get(`/sales-orders/${id}`).then((r) => r.data),
  create: (payload) => api.post('/sales-orders', payload).then((r) => r.data),
  setStatus: (id, status) => api.patch(`/sales-orders/${id}/status`, { status }).then((r) => r.data),
  remove: (id) => api.delete(`/sales-orders/${id}`).then((r) => r.data),
};

export const reportsApi = {
  dashboard: () => api.get('/reports/dashboard').then((r) => r.data),
  stockValuation: (params) => api.get('/reports/stock-valuation', { params }).then((r) => r.data),
  stockMovements: (params) => api.get('/reports/stock-movements', { params }).then((r) => r.data),
  purchaseVsSales: (params) => api.get('/reports/purchase-vs-sales', { params }).then((r) => r.data),
  csvUrl: (path, params) => {
    const qs = new URLSearchParams({ ...params, format: 'csv' }).toString();
    return `${import.meta.env.VITE_API_URL || '/api'}/reports/${path}?${qs}`;
  },
};

export const aiApi = {
  forecast: (productId) => api.get(`/ai/forecast/${productId}`).then((r) => r.data),
  reorderSuggestions: () => api.get('/ai/reorder-suggestions').then((r) => r.data),
  anomalies: () => api.get('/ai/anomalies').then((r) => r.data),
  ask: (question) => api.post('/ai/assistant/query', { question }).then((r) => r.data),
};

export const usersApi = {
  list: () => api.get('/users').then((r) => r.data),
  create: (payload) => api.post('/users', payload).then((r) => r.data),
  update: (id, payload) => api.put(`/users/${id}`, payload).then((r) => r.data),
  remove: (id) => api.delete(`/users/${id}`).then((r) => r.data),
};
