import axios from 'axios';

export const TOKEN_KEY = 'myfinance:token';

export const tokenStorage = {
  get() {
    try {
      return localStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  },
  set(token) {
    try {
      localStorage.setItem(TOKEN_KEY, token);
    } catch {
      /* armazenamento indisponível: a sessão dura só esta aba */
    }
  },
  clear() {
    try {
      localStorage.removeItem(TOKEN_KEY);
    } catch {
      /* nada a limpar */
    }
  },
};

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:3333/api',
  timeout: 15000,
});

api.interceptors.request.use((config) => {
  const token = tokenStorage.get();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Sessão expirada ou conta desativada: avisa o AuthContext para encerrar a sessão
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const code = error.response?.data?.error?.code;
    const sessionEnded = status === 401 || code === 'ACCOUNT_INACTIVE';
    // Login, cadastro e os links do e-mail tratam os próprios erros
    const isAuthAttempt = /^\/?auth\/(?!me$)/.test(error.config?.url || '');

    if (sessionEnded && !isAuthAttempt) {
      window.dispatchEvent(new CustomEvent('myfinance:session-ended', { detail: { code } }));
    }
    return Promise.reject(error);
  },
);

/** Extrai a mensagem e os erros por campo de uma resposta da API. */
export const parseApiError = (error) => {
  if (!error.response) {
    return {
      message: 'Não foi possível falar com o servidor. Verifique sua conexão.',
      fields: {},
    };
  }
  const { message, code, details = [] } = error.response.data?.error || {};
  const fields = Object.fromEntries(details.map((d) => [d.field, d.message]));
  return { message: message || 'Algo deu errado. Tente novamente.', fields, code, status: error.response.status };
};
