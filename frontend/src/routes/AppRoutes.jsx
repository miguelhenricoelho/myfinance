import { Route, Routes } from 'react-router-dom';
import { PrivateRoute, PublicOnlyRoute } from './PrivateRoute';
import AppLayout from '../layouts/AppLayout/AppLayout';
import { navigation } from '../layouts/AppLayout/navigation';
import Home from '../pages/home/Home';
import Login from '../pages/login/Login';
import Register from '../pages/register/Register';
import Dashboard from '../pages/dashboard/Dashboard';
import Accounts from '../pages/accounts/Accounts';
import Transactions from '../pages/transactions/Transactions';
import Categories from '../pages/categories/Categories';
import Profile from '../pages/profile/Profile';
import ComingSoon from '../pages/coming-soon/ComingSoon';
import NotFound from '../pages/not-found/NotFound';

const upcoming = navigation.flatMap((group) => group.items).filter((item) => item.part);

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
          <Route index element={<Dashboard />} />
          <Route path="contas" element={<Accounts />} />
          <Route path="lancamentos" element={<Transactions />} />
          <Route path="categorias" element={<Categories />} />
          <Route path="perfil" element={<Profile />} />
          {upcoming.map((item) => (
            <Route key={item.to} path={item.to.replace('/app/', '')} element={<ComingSoon item={item} />} />
          ))}
        </Route>
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
