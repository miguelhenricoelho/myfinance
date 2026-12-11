import { api } from '../api/api';

// Remove filtros vazios antes de mandar para a API
const clean = (params) => Object.fromEntries(Object.entries(params).filter(([, v]) => v !== '' && v != null));

export const transactionsApi = {
  list: (params) => api.get('/transactions', { params: clean(params) }).then((r) => r.data),
  create: (data) => api.post('/transactions', data).then((r) => r.data),
  update: (id, data) => api.put(`/transactions/${id}`, data).then((r) => r.data),
  pay: (id, data) => api.patch(`/transactions/${id}/pay`, data).then((r) => r.data),
  receive: (id, data) => api.patch(`/transactions/${id}/receive`, data).then((r) => r.data),
  cancel: (id) => api.patch(`/transactions/${id}/cancel`).then((r) => r.data),
  remove: (id) => api.delete(`/transactions/${id}`).then((r) => r.data),
};
