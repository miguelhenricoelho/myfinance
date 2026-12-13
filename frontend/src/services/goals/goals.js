import { api } from '../api/api';

export const goalsApi = {
  list: (params) => api.get('/goals', { params }).then((r) => r.data.items),
  create: (data) => api.post('/goals', data).then((r) => r.data),
  update: (id, data) => api.put(`/goals/${id}`, data).then((r) => r.data),
  archive: (id) => api.delete(`/goals/${id}`).then((r) => r.data),
  contribute: (id, data) => api.post(`/goals/${id}/contributions`, data).then((r) => r.data),
  history: (id) => api.get(`/goals/${id}/history`).then((r) => r.data.items),
};
