import { api } from '../api/api';

export const notificationsApi = {
  list: () => api.get('/notifications').then((r) => r.data.items),
};
