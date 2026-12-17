import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { HankoSeal, ShotokanTiger } from '../components/ui/JapaneseDecor';
import './AuthPages.css';

export default function RegisterPage() {
  const register = useAuthStore((s) => s.register);
  const navigate = useNavigate();
  const [form, setForm] = useState({ username: '', email: '', password: '', displayName: '' });
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  // Задача 35: гарантированная очистка всех полей регистрации при входе на страницу
  useEffect(() => {
    setForm({ username: '', email: '', password: '', displayName: '' });
  }, []);

  function update(field) {
    return (e) => setForm((f) => ({ ...f, [field]: e.target.value }));
  }

  async function onSubmit(e) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await register(form);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Не удалось зарегистрироваться');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-page auth-page--register">
      {/* Левый пролёт: Dojo Sanctuary */}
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
          <ShotokanTiger size={32} color="var(--gold)" />
          <div>
            <div className="auth-sanctuary__brand-title">BUNKAI EXPLORER · 松濤館流</div>
            <div className="auth-sanctuary__brand-sub">ШКОЛА ТРАДИЦИОННОГО КАРАТЭДО</div>
          </div>
        </div>

        <div className="auth-sanctuary__card">
          <h2 className="auth-sanctuary__quote" style={{ fontSize: '1.55rem' }}>
            Создайте личный свиток каратэка
          </h2>
          <div className="auth-sanctuary__perks">
            <span>01 · Пошаговый 3D-разбор всех 26 ката Шотокан</span>
            <span>02 · Конструктор боевых сценариев Бункай (2–3 бойца)</span>
            <span>03 · Запись и сравнение техники через AI Мокап</span>
          </div>
        </div>
      </aside>

      {/* Правый пролёт: Регистрация */}
      <div className="auth-stage">
        <div className="auth-card auth-card--wide">
          <div className="auth-card__top">
            <div>
              <span className="auth-card__kicker">РЕЕСТР УЧЕНИКОВ · 登録</span>
              <h1>Регистрация в Додзё</h1>
            </div>
            <HankoSeal text="道" size="md" variant="vermilion" shape="square" />
          </div>

          <p className="auth-sub">
            Заполните данные ученика, чтобы изучать формы ката, проектировать боевые сценарии и повышать свой ранг.
          </p>

          <form onSubmit={onSubmit} className="auth-form" autoComplete="off">
            <div className="auth-form-row">
              <div className="field">
                <label htmlFor="username">Логин</label>
                <input
                  id="username"
                  required
                  value={form.username}
                  onChange={update('username')}
                  placeholder="karateka_2026"
                  autoComplete="off"
                />
              </div>
              <div className="field">
                <label htmlFor="displayName">Имя в Додзё</label>
                <input
                  id="displayName"
                  value={form.displayName}
                  onChange={update('displayName')}
                  placeholder="Иван Иванов"
                  autoComplete="off"
                />
              </div>
            </div>

            <div className="field">
              <label htmlFor="email">Email адрес</label>
              <input
                id="email"
                type="email"
                required
                value={form.email}
                onChange={update('email')}
                placeholder="you@dojo.jp"
                autoComplete="off"
              />
            </div>

            <div className="field">
              <label htmlFor="password">Пароль</label>
              <input
                id="password"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={form.password}
                onChange={update('password')}
                onFocus={() => {
                  if (form.password) {
                    setForm((f) => ({ ...f, password: '' }));
                  }
                }}
                placeholder="Минимум 8 символов"
              />
            </div>

            {error && <p className="auth-error">{error}</p>}

            <button className="btn btn-primary auth-submit-btn" type="submit" disabled={loading}>
              {loading ? 'Внесение в реестр…' : 'Вступить в Додзё →'}
            </button>
          </form>

          <p className="auth-alt">
            Уже есть учётная запись?
            <Link to="/login">Войти в зал</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
