import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/auth/useAuth';
import PageLoader from '../components/PageLoader/PageLoader';

// RN005: só entra quem está autenticado
export function PrivateRoute() {
  const { isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) return <PageLoader />;
  if (!isAuthenticated) return <Navigate to="/entrar" replace state={{ from: location.pathname }} />;
  return <Outlet />;
}

// Login e cadastro não fazem sentido para quem já está logado
export function PublicOnlyRoute() {
  const { isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) return <PageLoader />;
  // Depois do login, volta para a página que a pessoa tentou abrir
  if (isAuthenticated) return <Navigate to={location.state?.from || '/app'} replace />;
  return <Outlet />;
}
