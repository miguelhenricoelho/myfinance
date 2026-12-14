import { api } from '../api/api';

export const searchApi = {
  search: (q, signal) => api.get('/search', { params: { q }, signal }).then((r) => r.data),
};
