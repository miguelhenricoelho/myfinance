import { useCallback, useEffect, useState } from 'react';
import { CreditCard, ListTree, Plus, Repeat, Search, ShieldCheck, Target, UserCheck, UserPlus, Users, Wallet } from 'lucide-react';
import PageHeader from '../../components/PageHeader/PageHeader';
import Button from '../../components/Button/Button';
import Segmented from '../../components/Segmented/Segmented';
import StatusTag from '../../components/StatusTag/StatusTag';
import CategoryIcon from '../../components/CategoryIcon/CategoryIcon';
import ConfirmDialog from '../../components/ConfirmDialog/ConfirmDialog';
import { useToast } from '../../components/Toast/toastContext';
import { useAuth } from '../../contexts/auth/useAuth';
import { useResource } from '../../hooks/useResource/useResource';
import { adminApi } from '../../services/admin/admin';
import { parseApiError } from '../../services/api/api';
import { formatDate } from '../../utils/format/format';
import CategoryForm from '../categories/CategoryForm';
import styles from './Admin.module.css';

const TABS = [
  { value: 'overview', label: 'Visão geral' },
  { value: 'users', label: 'Usuários' },
  { value: 'categories', label: 'Categorias padrão' },
];

const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const USER_STATUS = { active: 'Ativo', pending: 'Aguardando e-mail', inactive: 'Desativado' };

/* ---------- Visão geral ---------- */

function Overview() {
  const { data, loading } = useResource(adminApi.stats, null);
  if (loading || !data) return <div className={styles.skeleton} />;

  const max = Math.max(1, ...data.signups.map((s) => s.total));
  const kpis = [
    { label: 'Usuários', value: data.users.total, icon: Users, note: `${data.users.active} ativos` },
    { label: 'Novos em 30 dias', value: data.users.newLast30Days, icon: UserPlus, note: `${data.users.pending} aguardando e-mail` },
    { label: 'Entraram na semana', value: data.users.activeLast7Days, icon: UserCheck, note: `${data.users.inactive} desativados` },
  ];
  const usage = [
    { label: 'Contas', value: data.usage.accounts, icon: Wallet },
    { label: 'Lançamentos', value: data.usage.transactions, icon: ListTree },
    { label: 'Cartões', value: data.usage.creditCards, icon: CreditCard },
    { label: 'Recorrências ativas', value: data.usage.activeRecurrences, icon: Repeat },
    { label: 'Metas', value: data.usage.goals, icon: Target },
  ];

  return (
    <div className={styles.overview}>
      <section className={styles.kpis}>
        {kpis.map(({ label, value, icon: Icon, note }, i) => (
          <article key={label} className={styles.kpi} style={{ '--i': i }}>
            <Icon size={18} strokeWidth={1.7} aria-hidden="true" />
            <span>{label}</span>
            <b className="num">{value.toLocaleString('pt-BR')}</b>
            <small>{note}</small>
          </article>
        ))}
      </section>

      <div className={styles.twoCols}>
        <section className={styles.panel}>
          <h2>Cadastros por mês</h2>
          <div className={styles.bars} role="img" aria-label={data.signups.map((s) => `${MONTHS[s.month - 1]}: ${s.total}`).join(', ')}>
            {data.signups.map((s, i) => (
              <div key={s.key} className={styles.bar}>
                <b className="num">{s.total}</b>
                <i style={{ height: `${(s.total / max) * 100}%`, '--i': i }} />
                <span>{MONTHS[s.month - 1]}</span>
              </div>
            ))}
          </div>
        </section>

        <section className={styles.panel}>
          <h2>Uso da plataforma</h2>
          <ul className={styles.usage}>
            {usage.map(({ label, value, icon: Icon }) => (
              <li key={label}>
                <Icon size={16} strokeWidth={1.7} aria-hidden="true" />
                <span>{label}</span>
                <b className="num">{value.toLocaleString('pt-BR')}</b>
              </li>
            ))}
          </ul>
          <p className={styles.privacy}>
            <ShieldCheck size={15} strokeWidth={1.8} aria-hidden="true" />
            Só contagens. Valores, saldos e lançamentos de cada pessoa não aparecem aqui.
          </p>
        </section>
      </div>
    </div>
  );
}

/* ---------- Usuários ---------- */

function UsersTab() {
  const toast = useToast();
  const { user: me } = useAuth();
  const [query, setQuery] = useState('');
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(1);
  const [confirm, setConfirm] = useState(null);
  const [busy, setBusy] = useState(false);

  // Busca enquanto digita, com um pequeno atraso
  useEffect(() => {
    const timer = setTimeout(() => {
      setQ(query.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [query]);

  const loader = useCallback(() => adminApi.users({ q, status, page, limit: 15 }), [q, status, page]);
  const { data, loading, reload } = useResource(loader, { items: [], total: 0, totalPages: 1 });

  const toggle = async () => {
    setBusy(true);
    try {
      const next = confirm.status === 'active' ? 'inactive' : 'active';
      await adminApi.setUserStatus(confirm.id, next);
      toast.success(next === 'active' ? `${confirm.name} foi ativado.` : `${confirm.name} foi desativado e não consegue mais entrar.`);
      setConfirm(null);
      reload();
    } catch (err) {
      toast.error(parseApiError(err).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className={styles.users}>
      <div className={styles.toolbar}>
        <label className={styles.search}>
          <Search size={16} strokeWidth={1.8} aria-hidden="true" />
          <input type="search" placeholder="Buscar por nome ou e-mail" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Buscar usuários" />
        </label>
        <Segmented
          size="sm"
          value={status}
          onChange={(v) => {
            setStatus(v);
            setPage(1);
          }}
          options={[
            { value: 'all', label: 'Todos' },
            { value: 'active', label: 'Ativos' },
            { value: 'pending', label: 'Pendentes' },
            { value: 'inactive', label: 'Desativados' },
          ]}
        />
      </div>

      <div className={`${styles.tableWrap} ${loading ? styles.loading : ''}`}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Usuário</th>
              <th>Situação</th>
              <th className={styles.num}>Contas</th>
              <th className={styles.num}>Lançamentos</th>
              <th>Cadastro</th>
              <th>Último acesso</th>
              <th aria-label="Ações" />
            </tr>
          </thead>
          <tbody>
            {data.items.map((u) => (
              <tr key={u.id}>
                <td>
                  <span className={styles.who}>
                    <strong>
                      {u.name}
                      {u.role === 'admin' && <em>admin</em>}
                    </strong>
                    <small>{u.email}</small>
                  </span>
                </td>
                <td>
                  <StatusTag status={u.status === 'pending' ? 'pending' : u.status} label={USER_STATUS[u.status]} />
                </td>
                <td className={`${styles.num} num`}>{u.accountsCount}</td>
                <td className={`${styles.num} num`}>{u.transactionsCount}</td>
                <td className="num">{formatDate(u.createdAt?.slice(0, 10))}</td>
                <td className="num">{u.lastLoginAt ? formatDate(u.lastLoginAt.slice(0, 10)) : '—'}</td>
                <td className={styles.rowAction}>
                  {u.id !== me?.id && (
                    <Button size="sm" variant={u.status === 'active' ? 'secondary' : 'primary'} onClick={() => setConfirm(u)}>
                      {u.status === 'active' ? 'Desativar' : 'Ativar'}
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!loading && data.items.length === 0 && <p className={styles.empty}>Ninguém encontrado.</p>}
      </div>

      {data.totalPages > 1 && (
        <nav className={styles.pager} aria-label="Páginas">
          <Button variant="secondary" size="sm" disabled={page === 1} onClick={() => setPage((p) => p - 1)}>
            Anterior
          </Button>
          <span className="num">
            {page} de {data.totalPages} · {data.total} usuários
          </span>
          <Button variant="secondary" size="sm" disabled={page === data.totalPages} onClick={() => setPage((p) => p + 1)}>
            Próxima
          </Button>
        </nav>
      )}

      <ConfirmDialog
        open={Boolean(confirm)}
        tone={confirm?.status === 'active' ? 'danger' : 'neutral'}
        title={confirm?.status === 'active' ? 'Desativar usuário?' : 'Ativar usuário?'}
        message={
          confirm?.status === 'active'
            ? `${confirm?.name} não vai conseguir entrar, e a sessão aberta é encerrada. Os dados dele continuam guardados.`
            : `${confirm?.name} volta a poder entrar no MyFinance${confirm?.status === 'pending' ? ', mesmo sem ter confirmado o e-mail' : ''}.`
        }
        confirmLabel={confirm?.status === 'active' ? 'Desativar' : 'Ativar'}
        loading={busy}
        onClose={() => setConfirm(null)}
        onConfirm={toggle}
      />
    </section>
  );
}

/* ---------- Categorias padrão ---------- */

function CategoriesTab() {
  const toast = useToast();
  const { data, reload } = useResource(adminApi.categories, []);
  const [form, setForm] = useState(null); // { type } | categoria

  const save = async (payload) => {
    if (form.id) await adminApi.updateCategory(form.id, { name: payload.name, color: payload.color, icon: payload.icon });
    else await adminApi.createCategory(payload);
    toast.success(form.id ? 'Categoria atualizada para todos.' : 'Categoria padrão criada. Ela já aparece para todos os usuários.');
    setForm(null);
    reload();
  };

  const toggle = async (c) => {
    try {
      await adminApi.updateCategory(c.id, { status: c.status === 'active' ? 'inactive' : 'active' });
      toast.success(c.status === 'active' ? `${c.name} não aparece mais em lançamentos novos.` : `${c.name} voltou a aparecer.`);
      reload();
    } catch (err) {
      toast.error(parseApiError(err).message);
    }
  };

  const groups = [
    { type: 'expense', title: 'Despesas' },
    { type: 'income', title: 'Receitas' },
  ];

  return (
    <div className={styles.twoCols}>
      {groups.map(({ type, title }) => (
        <section key={type} className={styles.panel}>
          <div className={styles.panelHead}>
            <h2>{title}</h2>
            <Button size="sm" variant="secondary" icon={Plus} onClick={() => setForm({ type })}>
              Nova
            </Button>
          </div>
          <ul className={styles.cats}>
            {data
              .filter((c) => c.type === type)
              .map((c) => (
                <li key={c.id} className={c.status !== 'active' ? styles.off : ''}>
                  <CategoryIcon icon={c.icon} color={c.color} size="sm" />
                  <button type="button" className={styles.catName} onClick={() => setForm(c)}>
                    {c.name}
                  </button>
                  <small className="num">{c.usage} usos</small>
                  <button type="button" className={styles.switch} role="switch" aria-checked={c.status === 'active'} onClick={() => toggle(c)} aria-label={`${c.name} ativa`}>
                    <i />
                  </button>
                </li>
              ))}
          </ul>
        </section>
      ))}
      {form && <CategoryForm category={form.id ? form : null} defaultType={form.type} onClose={() => setForm(null)} onSave={save} />}
    </div>
  );
}

export default function Admin() {
  const [tab, setTab] = useState('overview');

  return (
    <div className={styles.page}>
      <PageHeader title="Administração" subtitle="Usuários, categorias padrão e números da plataforma." actions={<Segmented value={tab} onChange={setTab} options={TABS} label="Seção" />} />
      {tab === 'overview' && <Overview />}
      {tab === 'users' && <UsersTab />}
      {tab === 'categories' && <CategoriesTab />}
    </div>
  );
}
