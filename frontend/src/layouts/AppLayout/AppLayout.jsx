import { useEffect, useMemo, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { LogOut, Menu, Search, X } from 'lucide-react';
import Logo from '../../components/Logo/Logo';
import { useAuth } from '../../contexts/auth/useAuth';
import CommandPalette from '../../components/CommandPalette/CommandPalette';
import Notifications from '../../components/Notifications/Notifications';
import { adminNavigation, extraPages, navigation } from './navigation';
import styles from './AppLayout.module.css';

const initials = (name = '') =>
  name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');

/** Acompanha uma media query (o sininho fica na barra lateral no computador e no topo no celular). */
function useMediaQuery(query) {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const list = window.matchMedia(query);
    const onChange = (e) => setMatches(e.matches);
    list.addEventListener('change', onChange);
    return () => list.removeEventListener('change', onChange);
  }, [query]);
  return matches;
}

export default function AppLayout() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const isMobile = useMediaQuery('(max-width: 960px)');

  const groups = useMemo(() => (user?.role === 'admin' ? [...navigation, adminNavigation] : navigation), [user?.role]);
  const pages = useMemo(() => [...groups.flatMap((g) => g.items), ...extraPages], [groups]);

  // Ctrl + K (ou Cmd + K no Mac) abre a busca rápida de qualquer tela
  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearching((s) => !s);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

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
        <div className={styles.topActions}>
          {isMobile && <Notifications userId={user?.id} tone="topbar" />}
          <button className={styles.menuBtn} onClick={() => setSearching(true)} aria-label="Buscar">
            <Search size={20} strokeWidth={1.7} />
          </button>
          <button className={styles.menuBtn} onClick={() => setOpen(true)} aria-label="Abrir menu">
            <Menu size={22} strokeWidth={1.7} />
          </button>
        </div>
      </header>

      <div className={`${styles.scrim} ${open ? styles.scrimOn : ''}`} onClick={() => setOpen(false)} aria-hidden="true" />

      <aside className={`${styles.sidebar} ${open ? styles.open : ''}`} aria-label="Menu principal">
        <div className={styles.brand}>
          <Logo to="/app" tone="paper" />
          <button className={styles.closeBtn} onClick={() => setOpen(false)} aria-label="Fechar menu">
            <X size={20} strokeWidth={1.7} />
          </button>
        </div>

        <div className={styles.tools}>
          <button
            type="button"
            className={styles.searchBtn}
            onClick={() => {
              setOpen(false);
              setSearching(true);
            }}
          >
            <Search size={16} strokeWidth={1.8} aria-hidden="true" />
            <span>Buscar</span>
          </button>
          {!isMobile && <Notifications userId={user?.id} />}
        </div>

        <nav className={styles.nav}>
          {groups.map((group) => (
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

      <CommandPalette open={searching} onClose={() => setSearching(false)} pages={pages} />
    </div>
  );
}
