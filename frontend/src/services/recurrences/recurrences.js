import { api } from '../api/api';

export const recurrencesApi = {
  list: (params) => api.get('/recurrences', { params }).then((r) => r.data),
  create: (data) => api.post('/recurrences', data).then((r) => r.data),
  update: (id, data) => api.put(`/recurrences/${id}`, data).then((r) => r.data),
  pause: (id) => api.patch(`/recurrences/${id}/pause`).then((r) => r.data),
  resume: (id) => api.patch(`/recurrences/${id}/resume`).then((r) => r.data),
  end: (id) => api.delete(`/recurrences/${id}`).then((r) => r.data),
};

export const FREQUENCIES = {
  weekly: 'Semanal',
  monthly: 'Mensal',
  bimonthly: 'Bimestral',
  quarterly: 'Trimestral',
  semiannual: 'Semestral',
  annual: 'Anual',
};
