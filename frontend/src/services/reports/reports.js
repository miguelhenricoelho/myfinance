import { api } from '../api/api';

const clean = (params) => Object.fromEntries(Object.entries(params).filter(([, v]) => v !== '' && v != null));

const PATHS = { income: 'income', expenses: 'expenses', 'cash-flow': 'cash-flow' };

export const reportsApi = {
  get: (report, params) => api.get(`/reports/${PATHS[report]}`, { params: clean(params) }).then((r) => r.data),

  // RN078: o arquivo sai com os mesmos filtros da tela
  async downloadCsv(report, params) {
    const response = await api.get('/reports/export/csv', { params: clean({ ...params, report }), responseType: 'blob' });
    const match = /filename="([^"]+)"/.exec(response.headers['content-disposition'] || '');
    const url = URL.createObjectURL(response.data);
    const link = document.createElement('a');
    link.href = url;
    link.download = match?.[1] || `relatorio-${report}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  },
};
