import { useCallback, useEffect, useMemo, useState } from 'react';
import { api, tokenStorage } from '../../services/api/api';
import { AuthContext } from './authContext';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  // true logo após o cadastro: o painel mostra as boas-vindas
  const [isNewUser, setIsNewUser] = useState(false);
  // loading: validando o token salvo | ready: já sabemos se há sessão
  const [status, setStatus] = useState(() => (tokenStorage.get() ? 'loading' : 'ready'));

  const startSession = useCallback(({ token, user: sessionUser }) => {
    tokenStorage.set(token);
    setUser(sessionUser);
    setStatus('ready');
  }, []);

  const signOut = useCallback(() => {
    tokenStorage.clear();
    setIsNewUser(false);
    setUser(null);
    setStatus('ready');
  }, []);

  // Ao abrir o app com um token salvo, confirma com a API quem é o usuário
  useEffect(() => {
    if (status !== 'loading') return undefined;
    let active = true;

    api
      .get('/auth/me')
      .then(({ data }) => active && setUser(data.user))
      .catch(() => active && tokenStorage.clear())
      .finally(() => active && setStatus('ready'));

    return () => {
      active = false;
    };
  }, [status]);

  useEffect(() => {
    window.addEventListener('myfinance:session-ended', signOut);
    return () => window.removeEventListener('myfinance:session-ended', signOut);
  }, [signOut]);

  const signIn = useCallback(
    async (credentials) => {
      const { data } = await api.post('/auth/login', credentials);
      setIsNewUser(false);
      startSession(data);
      return data.user;
    },
    [startSession],
  );

  const signUp = useCallback(
    async (payload) => {
      const { data } = await api.post('/auth/register', payload);
      setIsNewUser(true);
      startSession(data);
      return data.user;
    },
    [startSession],
  );

  // Atualiza os dados da sessão depois de editar o perfil
  const updateUser = useCallback((nextUser) => setUser(nextUser), []);

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isLoading: status === 'loading',
      isNewUser,
      signIn,
      signUp,
      signOut,
      updateUser,
    }),
    [user, status, isNewUser, signIn, signUp, signOut, updateUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
