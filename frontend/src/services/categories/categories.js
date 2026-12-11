import { api } from '../api/api';

export const categoriesApi = {
  list: (params) => api.get('/categories', { params }).then((r) => r.data.items),
  create: (data) => api.post('/categories', data).then((r) => r.data),
  update: (id, data) => api.put(`/categories/${id}`, data).then((r) => r.data),
  remove: (id) => api.delete(`/categories/${id}`).then((r) => r.data),
};
