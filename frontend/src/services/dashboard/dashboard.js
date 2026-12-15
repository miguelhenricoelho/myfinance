import { api } from '../api/api';

const get = (path, params) => api.get(`/dashboard/${path}`, { params }).then((r) => r.data);

export const dashboardApi = {
  summary: (params) => get('summary', params),
  monthlyComparison: (params) => get('monthly-comparison', params).then((d) => d.items),
  expensesByCategory: (params) => get('expenses-by-category', params),
  balanceEvolution: (params) => get('cash-flow', params).then((d) => d.items),
  recent: (params) => get('recent-transactions', params).then((d) => d.items),
  upcoming: (params) => get('upcoming', params).then((d) => d.items),
  onboarding: () => get('onboarding'),
};
