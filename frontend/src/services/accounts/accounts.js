import { api } from '../api/api';

export const accountsApi = {
  list: (params) => api.get('/accounts', { params }).then((r) => r.data),
  create: (data) => api.post('/accounts', data).then((r) => r.data),
  update: (id, data) => api.put(`/accounts/${id}`, data).then((r) => r.data),
  remove: (id) => api.delete(`/accounts/${id}`).then((r) => r.data),
  movements: (id) => api.get(`/accounts/${id}/movements`).then((r) => r.data.items),
};

export const ACCOUNT_TYPES = {
  checking: 'Conta corrente',
  savings: 'Poupança',
  digital: 'Conta digital',
  wallet: 'Carteira',
  cash: 'Dinheiro em espécie',
  other: 'Outra',
};
