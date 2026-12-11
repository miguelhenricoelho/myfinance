import { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { LogOut, Menu, X } from 'lucide-react';
import Logo from '../../components/Logo/Logo';
import { useAuth } from '../../contexts/auth/useAuth';
import { navigation } from './navigation';
import styles from './AppLayout.module.css';

const initials = (name = '') =>
  name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');

export default function AppLayout() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const handleSignOut = () => {
    signOut();
    navigate('/entrar', { replace: true });
  };

  return (
    <div className={styles.shell}>
      <header className={styles.topbar}>
        <Logo to="/app" />
        <button className={styles.menuBtn} onClick={() => setOpen(true)} aria-label="Abrir menu">
          <Menu size={22} strokeWidth={1.7} />
        </button>
      </header>

      <div className={`${styles.scrim} ${open ? styles.scrimOn : ''}`} onClick={() => setOpen(false)} aria-hidden="true" />

      <aside className={`${styles.sidebar} ${open ? styles.open : ''}`} aria-label="Menu principal">
        <div className={styles.brand}>
          <Logo to="/app" tone="paper" />
          <button className={styles.closeBtn} onClick={() => setOpen(false)} aria-label="Fechar menu">
            <X size={20} strokeWidth={1.7} />
          </button>
        </div>

        <nav className={styles.nav}>
          {navigation.map((group) => (
            <div key={group.label ?? 'main'} className={styles.group}>
              {group.label && <p className={styles.groupLabel}>{group.label}</p>}
              {group.items.map(({ to, label, icon: Icon, end }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  onClick={() => setOpen(false)}
                  className={({ isActive }) => `${styles.link} ${isActive ? styles.active : ''}`}
                >
                  <Icon size={18} strokeWidth={1.6} aria-hidden="true" />
                  <span>{label}</span>
                </NavLink>
              ))}
            </div>
          ))}
        </nav>

        <div className={styles.me}>
          <NavLink
            to="/app/perfil"
            onClick={() => setOpen(false)}
            className={({ isActive }) => `${styles.profile} ${isActive ? styles.profileOn : ''}`}
            title="Meu perfil"
          >
            <span className={styles.avatar} aria-hidden="true">
              {initials(user?.name)}
            </span>
            <span className={styles.meText}>
              <strong>{user?.name}</strong>
              <span>{user?.email}</span>
            </span>
          </NavLink>
          <button className={styles.logout} onClick={handleSignOut} aria-label="Sair da conta" title="Sair">
            <LogOut size={18} strokeWidth={1.7} />
          </button>
        </div>
      </aside>

      <main className={styles.main}>
        <Outlet />
      </main>
    </div>
  );
}
