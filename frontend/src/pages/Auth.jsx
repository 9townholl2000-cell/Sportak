import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Gift } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Alert } from '../components/ui';

function AuthShell({ title, subtitle, children }) {
  return (
    <div className="container page auth">
      <div className="auth__card">
        <h1>{title}</h1>
        <p className="muted">{subtitle}</p>
        {children}
      </div>
      <div className="auth__aside">
        <Gift size={40} />
        <h2>500 бонусов за регистрацию</h2>
        <p>Копите бонусы с каждой покупки и оплачивайте ими до 30% следующих заказов. Чем больше покупок — тем выше уровень и процент начисления.</p>
      </div>
    </div>
  );
}

export function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const user = await login(form.email, form.password);
      navigate(location.state?.from || (user.role === 'admin' ? '/admin' : '/account'), { replace: true });
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  return (
    <AuthShell title="Вход" subtitle="Войдите, чтобы оформлять заказы и копить бонусы">
      <form onSubmit={submit} className="form">
        <label className="field">Email<input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required autoComplete="email" /></label>
        <label className="field">Пароль<input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required autoComplete="current-password" /></label>
        <Alert>{error}</Alert>
        <button className="btn btn--dark btn--block btn--lg" disabled={busy}>{busy ? 'Входим…' : 'Войти'}</button>
      </form>
      <p className="auth__switch">Нет аккаунта? <Link to="/register" state={location.state}>Зарегистрироваться</Link></p>
    </AuthShell>
  );
}

export function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ full_name: '', email: '', phone: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await register(form);
      navigate(location.state?.from || '/account', { replace: true });
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  return (
    <AuthShell title="Регистрация" subtitle="Создайте аккаунт — это займёт минуту">
      <form onSubmit={submit} className="form">
        <label className="field">Имя и фамилия<input value={form.full_name} onChange={set('full_name')} required autoComplete="name" /></label>
        <label className="field">Email<input type="email" value={form.email} onChange={set('email')} required autoComplete="email" /></label>
        <label className="field">Телефон<input value={form.phone} onChange={set('phone')} placeholder="+7 900 000-00-00" autoComplete="tel" /></label>
        <label className="field">Пароль<input type="password" value={form.password} onChange={set('password')} minLength={6} required autoComplete="new-password" /><small className="muted">Не короче 6 символов</small></label>
        <Alert>{error}</Alert>
        <button className="btn btn--accent btn--block btn--lg" disabled={busy}>{busy ? 'Создаём аккаунт…' : 'Зарегистрироваться'}</button>
      </form>
      <p className="auth__switch">Уже есть аккаунт? <Link to="/login" state={location.state}>Войти</Link></p>
    </AuthShell>
  );
}
