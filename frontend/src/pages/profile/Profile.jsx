import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, Trash2 } from 'lucide-react';
import PageHeader from '../../components/PageHeader/PageHeader';
import TextField from '../../components/TextField/TextField';
import Button from '../../components/Button/Button';
import { useToast } from '../../components/Toast/toastContext';
import { useAuth } from '../../contexts/auth/useAuth';
import { usersApi } from '../../services/users/users';
import { parseApiError } from '../../services/api/api';
import { formatDate } from '../../utils/format/format';
import { validatePassword } from '../../utils/validation/validation';
import ThemeToggle from '../../components/ThemeToggle/ThemeToggle';
import ChangeEmailDialog from './ChangeEmailDialog';
import DeleteAccountDialog from './DeleteAccountDialog';
import styles from './Profile.module.css';

export default function Profile() {
  const { user, updateUser, signOut } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [dialog, setDialog] = useState(null); // 'email' | 'delete'
  const [pendingEmail, setPendingEmail] = useState('');
  const [exporting, setExporting] = useState(false);

  const onEmailChanged = ({ pending, email, user: next }) => {
    if (pending) {
      setPendingEmail(email);
      toast.success(`Enviamos um link para ${email}. A troca vale depois que você confirmar.`);
    } else {
      updateUser(next);
      setPendingEmail('');
      toast.success('E-mail alterado. Use o novo para entrar.');
    }
  };

  // LGPD: portabilidade. O arquivo vem pronto da API com tudo que é da pessoa.
  const exportData = async () => {
    setExporting(true);
    try {
      const res = await usersApi.exportData();
      const name = res.headers['content-disposition']?.match(/filename="(.+)"/)?.[1] || 'meus-dados-myfinance.json';
      const url = URL.createObjectURL(res.data);
      const link = Object.assign(document.createElement('a'), { href: url, download: name });
      link.click();
      URL.revokeObjectURL(url);
      toast.success('Seus dados foram baixados.');
    } catch (err) {
      toast.error(parseApiError(err).message);
    } finally {
      setExporting(false);
    }
  };

  const onDeleted = () => {
    signOut();
    navigate('/', { replace: true });
    toast.success('Sua conta e todos os seus dados foram excluídos.');
  };

  const [profile, setProfile] = useState({ name: user.name, phone: user.phone || '', birthDate: user.birthDate || '' });
  const [profileErrors, setProfileErrors] = useState({});
  const [savingProfile, setSavingProfile] = useState(false);

  const [password, setPassword] = useState({ currentPassword: '', newPassword: '' });
  const [passwordErrors, setPasswordErrors] = useState({});
  const [savingPassword, setSavingPassword] = useState(false);
  const [savingNotify, setSavingNotify] = useState(false);

  // Lembrete por e-mail das contas que vencem no dia seguinte
  const toggleNotify = async () => {
    setSavingNotify(true);
    try {
      const next = await usersApi.updateProfile({ notifyDueDates: !user.notifyDueDates });
      updateUser(next);
      toast.success(next.notifyDueDates ? 'Lembretes por e-mail ligados.' : 'Lembretes por e-mail desligados.');
    } catch (err) {
      toast.error(parseApiError(err).message);
    } finally {
      setSavingNotify(false);
    }
  };

  const saveProfile = async (e) => {
    e.preventDefault();
    if (profile.name.trim().length < 2) {
      setProfileErrors({ name: 'Informe seu nome.' });
      return;
    }
    setSavingProfile(true);
    try {
      const updated = await usersApi.updateProfile({ name: profile.name.trim(), phone: profile.phone.trim(), birthDate: profile.birthDate });
      updateUser(updated);
      toast.success('Dados atualizados.');
    } catch (err) {
      const { message, fields } = parseApiError(err);
      setProfileErrors(fields);
      if (!Object.keys(fields).length) toast.error(message);
    } finally {
      setSavingProfile(false);
    }
  };

  const savePassword = async (e) => {
    e.preventDefault();
    const next = {
      currentPassword: password.currentPassword ? '' : 'Informe a senha atual.',
      newPassword: validatePassword(password.newPassword),
    };
    setPasswordErrors(next);
    if (Object.values(next).some(Boolean)) return;

    setSavingPassword(true);
    try {
      await usersApi.changePassword(password);
      setPassword({ currentPassword: '', newPassword: '' });
      toast.success('Senha alterada.');
    } catch (err) {
      const { message, fields } = parseApiError(err);
      setPasswordErrors(fields);
      if (!Object.keys(fields).length) toast.error(message);
    } finally {
      setSavingPassword(false);
    }
  };

  const setP = (field) => (e) => {
    setProfile((p) => ({ ...p, [field]: e.target.value }));
    setProfileErrors((er) => ({ ...er, [field]: '' }));
  };

  const setPw = (field) => (e) => {
    setPassword((p) => ({ ...p, [field]: e.target.value }));
    setPasswordErrors((er) => ({ ...er, [field]: '' }));
  };

  return (
    <div className={styles.page}>
      <PageHeader title="Meu perfil" subtitle={`Conta criada em ${formatDate(user.createdAt?.slice(0, 10))}.`} />

      <div className={styles.grid}>
        <form className={styles.card} onSubmit={saveProfile} noValidate>
          <h2>Dados pessoais</h2>
          <TextField label="Nome completo" value={profile.name} onChange={setP('name')} error={profileErrors.name} />
          <div className={styles.emailRow}>
            <TextField
              label="E-mail"
              value={user.email}
              disabled
              hint={pendingEmail ? `Aguardando a confirmação de ${pendingEmail}.` : 'É o seu login.'}
            />
            <Button type="button" variant="secondary" onClick={() => setDialog('email')}>
              Alterar
            </Button>
          </div>
          <div className={styles.row}>
            <TextField label="Telefone" type="tel" optional value={profile.phone} onChange={setP('phone')} error={profileErrors.phone} />
            <TextField label="Nascimento" type="date" optional value={profile.birthDate} onChange={setP('birthDate')} error={profileErrors.birthDate} />
          </div>
          <Button type="submit" loading={savingProfile}>
            Salvar dados
          </Button>
        </form>

        <form className={styles.card} onSubmit={savePassword} noValidate>
          <h2>Alterar senha</h2>
          <TextField
            label="Senha atual"
            type="password"
            autoComplete="current-password"
            value={password.currentPassword}
            onChange={setPw('currentPassword')}
            error={passwordErrors.currentPassword}
          />
          <TextField
            label="Nova senha"
            type="password"
            autoComplete="new-password"
            placeholder="No mínimo 8 caracteres"
            value={password.newPassword}
            onChange={setPw('newPassword')}
            error={passwordErrors.newPassword}
          />
          <Button type="submit" variant="secondary" loading={savingPassword}>
            Alterar senha
          </Button>
        </form>

        <section className={`${styles.card} ${styles.prefs}`}>
          <h2>Preferências</h2>
          <div className={styles.pref}>
            <div className={styles.prefText}>
              <strong>Aparência</strong>
              <span>Automático segue o tema do seu computador ou celular.</span>
            </div>
            <ThemeToggle showLabels />
          </div>
          <div className={styles.pref}>
            <div className={styles.prefText}>
              <strong>Lembretes por e-mail</strong>
              <span>Um e-mail na véspera das contas e faturas que vão vencer.</span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={Boolean(user.notifyDueDates)}
              aria-label="Lembretes por e-mail"
              className={styles.switch}
              disabled={savingNotify}
              onClick={toggleNotify}
            >
              <i />
            </button>
          </div>
        </section>

        <section className={`${styles.card} ${styles.prefs}`}>
          <h2>Seus dados</h2>
          <div className={styles.pref}>
            <div className={styles.prefText}>
              <strong>Baixar meus dados</strong>
              <span>Um arquivo com tudo que você guardou no MyFinance: contas, lançamentos, cartões, metas e orçamentos.</span>
            </div>
            <Button variant="secondary" icon={Download} loading={exporting} onClick={exportData}>
              Baixar arquivo
            </Button>
          </div>
          <div className={styles.pref}>
            <div className={styles.prefText}>
              <strong>Excluir minha conta</strong>
              <span>
                {user.role === 'admin'
                  ? 'A conta de administrador não pode ser excluída por aqui.'
                  : 'Apaga sua conta e todos os seus dados de forma definitiva.'}
              </span>
            </div>
            <Button variant="ghost" icon={Trash2} className={styles.dangerGhost} disabled={user.role === 'admin'} onClick={() => setDialog('delete')}>
              Excluir conta
            </Button>
          </div>
        </section>
      </div>

      <ChangeEmailDialog open={dialog === 'email'} currentEmail={user.email} onClose={() => setDialog(null)} onChanged={onEmailChanged} />
      <DeleteAccountDialog open={dialog === 'delete'} onClose={() => setDialog(null)} onDeleted={onDeleted} />
    </div>
  );
}
