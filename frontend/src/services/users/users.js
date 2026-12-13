import { api } from '../api/api';

export const usersApi = {
  updateProfile: (data) => api.put('/users/profile', data).then((r) => r.data.user),
  changePassword: (data) => api.put('/users/password', data).then((r) => r.data),
};
