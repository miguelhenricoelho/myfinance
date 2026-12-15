import { api } from '../api/api';

export const usersApi = {
  updateProfile: (data) => api.put('/users/profile', data).then((r) => r.data.user),
  changePassword: (data) => api.put('/users/password', data).then((r) => r.data),
  // { pending, email, user }: pending = true quando o novo e-mail ainda precisa ser confirmado pelo link
  changeEmail: (data) => api.put('/users/email', data).then((r) => r.data),
  exportData: () => api.get('/users/export', { responseType: 'blob' }),
  deleteAccount: (password) => api.delete('/users/account', { data: { password } }).then((r) => r.data),
};
