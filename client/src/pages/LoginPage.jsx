import { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { HankoSeal, ShotokanTiger } from '../components/ui/JapaneseDecor';
import './AuthPages.css';

export default function LoginPage() {
  const login = useAuthStore((s) => s.login);
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ username: '', password: '' });
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  // Задача 36: поля должны быть пустыми при входе пока пользователь не начнет вводить текст
  useEffect(() => {
    setForm({ username: '', password: '' });
  }, []);

  function update(field) {
    return (e) => setForm((f) => ({ ...f, [field]: e.target.value }));
  }

  async function onSubmit(e) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await login(form);
      const redirectTo = location.state?.from?.pathname || '/';
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Не удалось войти');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-page">
      {/* Левый пролёт: Dojo Sanctuary Artwork */}
      <aside className="auth-sanctuary" aria-label="Традиционное Додзё Шотокан">
        <img
          src="/assets/budo/dojo_hall.jpg"
          alt="Зал традиционного японского Додзё"
          className="auth-sanctuary__img"
          loading="eager"
          decoding="sync"
        />
        <div className="auth-sanctuary__scrim" />

        <div className="auth-sanctuary__brand">
          <ShotokanTiger size={34} color="var(--gold)" />
          <div>
            <div className="auth-sanctuary__brand-title">BUNKAI EXPLORER</div>
            <div className="auth-sanctuary__brand-sub">ШОТОКАН КАРАТЭДО · 松濤館流</div>
          </div>
        </div>

        <div className="auth-sanctuary__card">
          <blockquote className="auth-sanctuary__quote">
            «Каратэ начинается и заканчивается поклоном.»
          </blockquote>
          <div className="auth-sanctuary__quote-meta">
            <span>Гитин Фунакоси · Основатель Шотокан</span>
            <span className="auth-sanctuary__quote-jp">礼に始まり礼に終る</span>
          </div>
        </div>
      </aside>

      {/* Правый пролёт: карточка авторизации */}
      <div className="auth-stage">
        <div className="auth-card">
          <div className="auth-card__top">
            <div>
              <span className="auth-card__kicker">ВРАТА ДОДЗЁ · 入門</span>
              <h1>Вход в систему</h1>
            </div>
            <HankoSeal text="入門" size="md" variant="vermilion" shape="square" />
          </div>

          <p className="auth-sub">
            Продолжите изучение 26 канонических ката в 3D, конструируйте бункай и тренируйтесь вместе со своей школой.
          </p>

          <form onSubmit={onSubmit} className="auth-form" autoComplete="off">
            <div className="field">
              <label htmlFor="username">Имя пользователя / Каратека</label>
              <input
                id="username"
                required
                value={form.username}
                onChange={update('username')}
                autoComplete="off"
                placeholder="Введите логин..."
              />
            </div>
            <div className="field">
              <label htmlFor="password">Пароль</label>
              <input
                id="password"
                type="password"
                required
                value={form.password}
                onChange={update('password')}
                autoComplete="new-password"
                placeholder="Минимум 8 символов"
              />
            </div>

            {error && <p className="auth-error">{error}</p>}

            <button className="btn btn-primary auth-submit-btn" type="submit" disabled={loading}>
              {loading ? 'Вход…' : 'Войти в зал Додзё →'}
            </button>
          </form>

          <p className="auth-alt">
            Нет аккаунта ученика?
            <Link to="/register">Зарегистрироваться</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
