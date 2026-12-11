import axios from 'axios';

// Cliente HTTP da API. As chamadas dos módulos entram a partir da Parte 2.
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:3333/api',
  timeout: 15000,
});

/** Extrai a mensagem e os erros por campo de uma resposta da API. */
export const parseApiError = (error) => {
  if (!error.response) {
    return {
      message: 'Não foi possível falar com o servidor. Verifique sua conexão.',
      fields: {},
    };
  }
  const { message, details = [] } = error.response.data?.error || {};
  const fields = Object.fromEntries(details.map((d) => [d.field, d.message]));
  return { message: message || 'Algo deu errado. Tente novamente.', fields };
};
