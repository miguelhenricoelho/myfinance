import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import { PrivateRoute, PublicOnlyRoute } from './PrivateRoute';
import AppLayout from '../layouts/AppLayout/AppLayout';
import { navigation } from '../layouts/AppLayout/navigation';
import PageLoader from '../components/PageLoader/PageLoader';
import Home from '../pages/home/Home';
import Login from '../pages/login/Login';
import Register from '../pages/register/Register';
import NotFound from '../pages/not-found/NotFound';

// Telas internas carregadas sob demanda: quem só abre a página inicial
// não baixa o código dos gráficos (RNF003)
const Dashboard = lazy(() => import('../pages/dashboard/Dashboard'));
const Accounts = lazy(() => import('../pages/accounts/Accounts'));
const Transactions = lazy(() => import('../pages/transactions/Transactions'));
const Categories = lazy(() => import('../pages/categories/Categories'));
const Reports = lazy(() => import('../pages/reports/Reports'));
const Profile = lazy(() => import('../pages/profile/Profile'));
const Transfers = lazy(() => import('../pages/transfers/Transfers'));
const Goals = lazy(() => import('../pages/goals/Goals'));
const Budgets = lazy(() => import('../pages/budgets/Budgets'));
const ComingSoon = lazy(() => import('../pages/coming-soon/ComingSoon'));

const upcoming = navigation.flatMap((group) => group.items).filter((item) => item.part);

const page = (element) => <Suspense fallback={<PageLoader inline />}>{element}</Suspense>;

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />

      <Route element={<PublicOnlyRoute />}>
        <Route path="/entrar" element={<Login />} />
        <Route path="/criar-conta" element={<Register />} />
      </Route>

      {/* RN005: tudo dentro de /app exige login */}
      <Route element={<PrivateRoute />}>
        <Route path="/app" element={<AppLayout />}>
          <Route index element={page(<Dashboard />)} />
          <Route path="contas" element={page(<Accounts />)} />
          <Route path="lancamentos" element={page(<Transactions />)} />
          <Route path="categorias" element={page(<Categories />)} />
          <Route path="relatorios" element={page(<Reports />)} />
          <Route path="transferencias" element={page(<Transfers />)} />
          <Route path="metas" element={page(<Goals />)} />
          <Route path="orcamentos" element={page(<Budgets />)} />
          <Route path="perfil" element={page(<Profile />)} />
          {upcoming.map((item) => (
            <Route key={item.to} path={item.to.replace('/app/', '')} element={page(<ComingSoon item={item} />)} />
          ))}
        </Route>
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
