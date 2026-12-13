import { api } from '../api/api';

const clean = (params) => Object.fromEntries(Object.entries(params).filter(([, v]) => v !== '' && v != null));

export const transfersApi = {
  list: (params) => api.get('/transfers', { params: clean(params) }).then((r) => r.data),
  create: (data) => api.post('/transfers', data).then((r) => r.data),
  cancel: (id) => api.delete(`/transfers/${id}`).then((r) => r.data),
};
