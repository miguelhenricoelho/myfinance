import { api } from '../api/api';

export const budgetsApi = {
  list: (params) => api.get('/budgets', { params }).then((r) => r.data.items),
  create: (data) => api.post('/budgets', data).then((r) => r.data),
  update: (id, data) => api.put(`/budgets/${id}`, data).then((r) => r.data),
  remove: (id) => api.delete(`/budgets/${id}`).then((r) => r.data),
};
