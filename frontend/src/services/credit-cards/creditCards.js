import { api } from '../api/api';

export const creditCardsApi = {
  list: (params) => api.get('/credit-cards', { params }).then((r) => r.data),
  get: (id) => api.get(`/credit-cards/${id}`).then((r) => r.data),
  create: (data) => api.post('/credit-cards', data).then((r) => r.data),
  update: (id, data) => api.put(`/credit-cards/${id}`, data).then((r) => r.data),
  remove: (id) => api.delete(`/credit-cards/${id}`).then((r) => r.data),
  invoices: (id) => api.get(`/credit-cards/${id}/invoices`).then((r) => r.data),
  invoice: (id) => api.get(`/invoices/${id}`).then((r) => r.data),
  payInvoice: (id, data) => api.patch(`/invoices/${id}/pay`, data).then((r) => r.data),
  purchases: (params) => api.get('/purchases', { params }).then((r) => r.data),
  createPurchase: (data) => api.post('/purchases', data).then((r) => r.data),
  installments: (id) => api.get(`/purchases/${id}/installments`).then((r) => r.data),
  cancelPurchase: (id) => api.delete(`/purchases/${id}`).then((r) => r.data),
};

export const INVOICE_STATUS = {
  open: 'Aberta',
  closed: 'Fechada',
  overdue: 'Vencida',
  paid: 'Paga',
};
