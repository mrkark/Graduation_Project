import { useState, useRef, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Camera, Loader2, Trash2, Check, Edit3, X } from 'lucide-react';
import api from '../api/client';
import { deleteAccount, uploadAvatar } from '../api/auth';
import { useAuthStore } from '../store/authStore';
import { HankoSeal } from '../components/ui/JapaneseDecor';
import './ProfilePage.css';

const BELT_PRESETS = [
  { id: 'white_9', label: 'Белый пояс · 9 Кю', color: '#e5e0d5', stripes: 0 },
  { id: 'yellow_8', label: 'Жёлтый пояс · 8 Кю', color: '#d4a72c', stripes: 0 },
  { id: 'green_6', label: 'Зелёный пояс · 6 Кю', color: '#2e7d4b', stripes: 0 },
  { id: 'blue_5', label: 'Синий пояс · 5 Кю', color: '#1d4ed8', stripes: 0 },
  { id: 'red_4', label: 'Красный пояс · 4 Кю', color: '#bc2a22', stripes: 0 },
  { id: 'brown_1', label: 'Коричневый пояс · 1 Кю', color: '#6e3f1d', stripes: 0 },
  { id: 'black_1', label: 'Чёрный пояс · 1 Дан', color: '#171412', stripes: 1 },
  { id: 'black_2', label: 'Чёрный пояс · 2 Дан', color: '#171412', stripes: 2 },
  { id: 'black_3', label: 'Чёрный пояс · 3 Дан', color: '#171412', stripes: 3 },
  { id: 'black_4', label: 'Чёрный пояс · 4 Дан', color: '#171412', stripes: 4 },
  { id: 'black_5', label: 'Чёрный пояс · 5 Дан', color: '#171412', stripes: 5 },
];

const BELT_COLORS = [
  { name: 'Белый', color: '#e5e0d5' },
  { name: 'Жёлтый', color: '#d4a72c' },
  { name: 'Зелёный', color: '#2e7d4b' },
  { name: 'Синий', color: '#1d4ed8' },
  { name: 'Красный', color: '#bc2a22' },
  { name: 'Коричневый', color: '#6e3f1d' },
  { name: 'Чёрный', color: '#171412' },
];

export default function ProfilePage() {
  const { user, role, setUser, logout } = useAuthStore();
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const roleLabels = {
    admin: { label: 'Сенсей (Администратор Додзё)', kanji: '師範', belt: 'Чёрный пояс · 5 Дан', stripes: 5, obiBg: '#171412' },
    moderator: { label: 'Сэмпай (Модератор Додзё)', kanji: '先輩', belt: 'Коричневый пояс · 1 Кю', stripes: 0, obiBg: '#6e3f1d' },
    user: { label: 'Каратэка (Ученик Додзё)', kanji: '門生', belt: 'Практикующий Шотокан', stripes: 0, obiBg: '#2e7d4b' },
  };
  const roleInfo = roleLabels[role] || roleLabels.user;

  const [form, setForm] = useState({
    displayName: user?.Display_Name || '',
    bio: user?.Bio || '',
    avatarUrl: user?.Avatar_URL || '',
    beltTitle: user?.Belt_Title || roleInfo.belt,
    beltColor: user?.Belt_Color || roleInfo.obiBg,
    beltStripes: user?.Belt_Stripes ?? roleInfo.stripes,
    karateStyle: user?.Karate_Style || 'Шотокан · 松濤館流',
    dojoRank: user?.Dojo_Rank || roleInfo.label,
  });

  useEffect(() => {
    if (!user) return;
    setForm((prev) => ({
      ...prev,
      displayName: user.Display_Name ?? prev.displayName,
      bio: user.Bio ?? prev.bio,
      avatarUrl: user.Avatar_URL ?? prev.avatarUrl,
      beltTitle: user.Belt_Title || roleInfo.belt,
      beltColor: user.Belt_Color || roleInfo.obiBg,
      beltStripes: user.Belt_Stripes ?? roleInfo.stripes,
      karateStyle: user.Karate_Style || 'Шотокан · 松濤館流',
      dojoRank: user.Dojo_Rank || roleInfo.label,
    }));
  }, [user, role]);

  const [editingScroll, setEditingScroll] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [avatarPreview, setAvatarPreview] = useState(null);
  const [message, setMessage] = useState(null);
  const [error, setError] = useState(null);

  const [password, setPassword] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState(null);

  function update(field) {
    return (e) => setForm((f) => ({ ...f, [field]: e.target.value }));
  }

  async function onAvatarFileChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setError('Пожалуйста, выберите файл изображения (PNG, JPEG, WebP, GIF)');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError('Размер изображения не должен превышать 5 МБ');
      return;
    }

    const previewUrl = URL.createObjectURL(file);
    setAvatarPreview(previewUrl);
    setUploadingAvatar(true);
    setError(null);
    setMessage(null);

    try {
      const res = await uploadAvatar(file);
      const newUrl = res.avatarUrl || res.user?.Avatar_URL;
      setForm((f) => ({ ...f, avatarUrl: newUrl }));
      if (res.user) {
        setUser(res.user);
      }
      setMessage('Аватар успешно загружен с устройства и сохранён');
    } catch (err) {
      setAvatarPreview(null);
      setError(err.response?.data?.error?.message || err.message || 'Ошибка загрузки изображения');
    } finally {
      setUploadingAvatar(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  async function saveProfile(e) {
    if (e) e.preventDefault();
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const isBlackSelected = (form.beltColor || roleInfo.obiBg).toLowerCase() === '#171412';
      const { data } = await api.put('/auth/me', {
        displayName: form.displayName,
        bio: form.bio,
        avatarUrl: form.avatarUrl,
        beltTitle: form.beltTitle,
        beltColor: form.beltColor,
        beltStripes: isBlackSelected ? Math.max(0, Math.min(10, Number(form.beltStripes) || 0)) : 0,
        karateStyle: form.karateStyle,
        dojoRank: form.dojoRank,
      });
      setUser(data.data.user);
      setEditingScroll(false);
      setMessage('Свиток профиля обновлён');
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Не удалось сохранить профиль');
    } finally {
      setSaving(false);
    }
  }

  function cancelScrollEdit() {
    setForm((prev) => ({
      ...prev,
      displayName: user?.Display_Name || '',
      beltTitle: user?.Belt_Title || roleInfo.belt,
      beltColor: user?.Belt_Color || roleInfo.obiBg,
      beltStripes: user?.Belt_Stripes ?? roleInfo.stripes,
      karateStyle: user?.Karate_Style || 'Шотокан · 松濤館流',
      dojoRank: user?.Dojo_Rank || roleInfo.label,
    }));
    setEditingScroll(false);
  }

  async function onDelete(e) {
    e.preventDefault();
    if (!confirm('Аккаунт будет удалён без возможности восстановления. Продолжить?')) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteAccount(password);
      await logout();
      navigate('/register', { replace: true });
    } catch (err) {
      setDeleteError(err.response?.data?.error?.message || 'Не удалось удалить аккаунт');
    } finally {
      setDeleting(false);
    }
  }

  const currentAvatar = avatarPreview || form.avatarUrl || user?.Avatar_URL;
  const activeBeltColor = form.beltColor || roleInfo.obiBg;
  const isBlackBelt = activeBeltColor.toLowerCase() === '#171412';
  const activeBeltTitle = form.beltTitle || roleInfo.belt;
  const activeStripes = isBlackBelt ? Math.max(0, Math.min(10, Number(form.beltStripes ?? roleInfo.stripes) || 0)) : 0;
  const activeKarateStyle = form.karateStyle || 'Шотокан · 松濤館流';
  const activeDojoRank = form.dojoRank || roleInfo.label;

  return (
    <div className="container profile-page">
      <div className="page-header">
        <div>
          <span className="profile-kicker">道場門下生 · Свиток практикующего</span>
          <h1>Профиль каратэка</h1>
          <p className="page-subtitle">Свидетельство Менкё, степень мастерства и личные данные в Додзё</p>
        </div>
        <Link to="/dojos" className="btn btn-subtle">
          Мои залы Додзё →
        </Link>
      </div>

      <div className="profile-layout">
        {/* Левая колонка: Традиционный свиток Менкё на рисовой бумаге Васи (редактируемый) */}
        <aside className="profile-menkyo-scroll">
          <div>
            <div className="profile-menkyo-top">
              <div className="profile-menkyo-identity">
                <div className="profile-avatar-container">
                  <div
                    className="profile-avatar-wrap profile-avatar-wrap--clickable"
                    onClick={() => fileInputRef.current?.click()}
                    title="Нажмите, чтобы загрузить аватар с устройства"
                  >
                    {currentAvatar ? (
                      <img src={currentAvatar} alt={user?.Display_Name || 'Аватар'} className="profile-avatar-img" />
                    ) : (
                      <span>{(form.displayName || user?.Display_Name || user?.Username || 'K')[0].toUpperCase()}</span>
                    )}
                    <div className="profile-avatar-hover-overlay">
                      <Camera size={20} className="profile-avatar-hover-icon" />
                    </div>
                  </div>
                  <button
                    type="button"
                    className="profile-avatar-corner-btn"
                    onClick={() => fileInputRef.current?.click()}
                    title="Загрузить фото с устройства"
                    aria-label="Загрузить фото с устройства"
                  >
                    <Camera size={12} className="profile-avatar-corner-icon" />
                  </button>
                </div>

                <div style={{ minWidth: 0 }}>
                  <span className="profile-menkyo-label">Свидетельство пути · 免許証</span>
                  <h2 className="profile-menkyo-name">{form.displayName || user?.Display_Name || user?.Username}</h2>
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '8px', flexShrink: 0 }}>
                <HankoSeal text={roleInfo.kanji} size="lg" variant="vermilion" shape="square" />
                <button
                  type="button"
                  className="profile-scroll-edit-btn"
                  onClick={() => (editingScroll ? cancelScrollEdit() : setEditingScroll(true))}
                  title={editingScroll ? 'Отменить редактирование свитка' : 'Редактировать пояс и данные свитка'}
                >
                  {editingScroll ? <><X size={13} /> Отмена</> : <><Edit3 size={13} /> Редактировать</>}
                </button>
              </div>
            </div>

            {/* Визуализация пояса Оби и полос Дана */}
            <div className="profile-obi-box">
              <div
                className="profile-obi-strip"
                style={{
                  background: activeBeltColor,
                  border: activeBeltColor.toLowerCase() === '#e5e0d5' || activeBeltColor.toLowerCase() === '#ffffff'
                    ? '1px solid rgba(24, 20, 17, 0.25)'
                    : 'none',
                }}
              >
                {Array.from({ length: activeStripes }).map((_, idx) => (
                  <span key={idx} className="profile-obi-dan-stripe" />
                ))}
              </div>
              <div className="profile-obi-meta">
                <strong>{activeBeltTitle}</strong>
                <span>{roleInfo.kanji}</span>
              </div>
            </div>

            {editingScroll ? (
              <form className="profile-scroll-editor" onSubmit={saveProfile}>
                <div className="profile-scroll-field">
                  <label>Имя в свитке</label>
                  <input
                    value={form.displayName}
                    onChange={update('displayName')}
                    placeholder="Отображаемое имя"
                    maxLength={100}
                  />
                </div>

                <div className="profile-scroll-field">
                  <label>Быстрый выбор пояса</label>
                  <select
                    value={BELT_PRESETS.find((p) => p.label === form.beltTitle)?.id || ''}
                    onChange={(e) => {
                      const preset = BELT_PRESETS.find((p) => p.id === e.target.value);
                      if (preset) {
                        setForm((f) => ({
                          ...f,
                          beltTitle: preset.label,
                          beltColor: preset.color,
                          beltStripes: preset.stripes,
                        }));
                      }
                    }}
                  >
                    <option value="">Выберите степень (Кю / Дан)…</option>
                    {BELT_PRESETS.map((p) => (
                      <option key={p.id} value={p.id}>{p.label}</option>
                    ))}
                  </select>
                </div>

                <div className="profile-scroll-row-2">
                  <div className="profile-scroll-field">
                    <label>Подпись пояса</label>
                    <input
                      value={form.beltTitle}
                      onChange={update('beltTitle')}
                      placeholder="Например: Чёрный пояс · 2 Дан"
                      maxLength={100}
                    />
                  </div>
                  <div className="profile-scroll-field">
                    <label title="Полосы дана доступны только для чёрного пояса">Полосы дана</label>
                    <input
                      type="number"
                      min={0}
                      max={10}
                      disabled={!isBlackBelt}
                      value={isBlackBelt ? activeStripes : 0}
                      onChange={(e) => {
                        if (!isBlackBelt) return;
                        setForm((f) => ({ ...f, beltStripes: Math.max(0, Math.min(10, Number(e.target.value) || 0)) }));
                      }}
                      title={isBlackBelt ? 'Количество полос дана (0–10)' : 'Полосы дана только у чёрного пояса'}
                    />
                  </div>
                </div>

                <div className="profile-scroll-field">
                  <label>Цвет пояса</label>
                  <div className="profile-belt-swatches">
                    {BELT_COLORS.map((c) => (
                      <button
                        key={c.color}
                        type="button"
                        className={`profile-belt-swatch ${activeBeltColor.toLowerCase() === c.color.toLowerCase() ? 'active' : ''}`}
                        style={{ background: c.color }}
                        title={c.name}
                        onClick={() => {
                          const black = c.color.toLowerCase() === '#171412';
                          setForm((f) => ({
                            ...f,
                            beltColor: c.color,
                            beltStripes: black ? (Number(f.beltStripes) > 0 ? Number(f.beltStripes) : 1) : 0,
                          }));
                        }}
                      />
                    ))}
                  </div>
                </div>

                <div className="profile-scroll-field">
                  <label>Статус в школе</label>
                  <input
                    value={form.dojoRank}
                    onChange={update('dojoRank')}
                    placeholder="Например: Ученик Додзё / Сэмпай"
                    maxLength={100}
                  />
                </div>

                <div className="profile-scroll-field">
                  <label>Школа каратэ</label>
                  <input
                    value={form.karateStyle}
                    onChange={update('karateStyle')}
                    placeholder="Шотокан · 松濤館流"
                    maxLength={100}
                  />
                </div>

                <div className="profile-scroll-editor-actions">
                  <button type="submit" className="profile-scroll-save-btn" disabled={saving}>
                    <Check size={14} /> {saving ? 'Сохранение…' : 'Сохранить свиток'}
                  </button>
                  <button type="button" className="profile-scroll-cancel-btn" onClick={cancelScrollEdit} disabled={saving}>
                    Отмена
                  </button>
                </div>
              </form>
            ) : (
              /* Журнал сведений Додзё */
              <div className="profile-ledger">
                <div className="profile-ledger-row">
                  <span>Имя в системе (Логин)</span>
                  <strong>{user?.Username}</strong>
                </div>
                <div className="profile-ledger-row">
                  <span>Статус в школе</span>
                  <strong>{activeDojoRank}</strong>
                </div>
                <div className="profile-ledger-row">
                  <span>Школа каратэ</span>
                  <strong>{activeKarateStyle}</strong>
                </div>
              </div>
            )}
          </div>

          <div className="profile-menkyo-foot">
            <span>Традиция Шотокан Каратэдо</span>
            <span>Хонбу Додзё</span>
          </div>
        </aside>

        {/* Правая колонка: Настройки профиля и опасная зона */}
        <div className="profile-right-col">
          <input
            type="file"
            ref={fileInputRef}
            onChange={onAvatarFileChange}
            accept="image/png,image/jpeg,image/webp,image/gif"
            style={{ display: 'none' }}
          />

          <div className="profile-form-panel">
            <h3>Личные сведения ученика</h3>
            <form onSubmit={saveProfile}>
              <div className="field">
                <label>Отображаемое имя (Имя в Додзё)</label>
                <input value={form.displayName} onChange={update('displayName')} placeholder="Например: Мастер Гитин" />
              </div>
              <div className="field">
                <label>О себе (Опыт, клуб, направление)</label>
                <textarea
                  rows={4}
                  value={form.bio}
                  onChange={update('bio')}
                  placeholder="Расскажите о своем опыте занятий каратэ..."
                  style={{ resize: 'none' }}
                />
              </div>
              <div className="field">
                <label>Аватар профиля</label>
                <div className="profile-avatar-actions">
                  <button
                    type="button"
                    className="btn btn-secondary profile-upload-btn"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploadingAvatar}
                  >
                    {uploadingAvatar ? (
                      <>
                        <Loader2 size={16} className="profile-upload-icon profile-upload-icon--spin" />
                        <span>Загрузка…</span>
                      </>
                    ) : (
                      <>
                        <Camera size={16} className="profile-upload-icon" />
                        <span>Загрузить фото с устройства</span>
                      </>
                    )}
                  </button>
                  {currentAvatar && (
                    <button
                      type="button"
                      className="btn btn-subtle profile-remove-avatar-btn"
                      onClick={() => {
                        setAvatarPreview(null);
                        setForm((f) => ({ ...f, avatarUrl: '' }));
                      }}
                      title="Очистить аватар"
                    >
                      <Trash2 size={14} className="profile-remove-icon" />
                      <span>Удалить фото</span>
                    </button>
                  )}
                </div>
                <div style={{ marginTop: '0.75rem' }}>
                  <span className="profile-avatar-subtext">или укажите прямую ссылку на изображение (URL):</span>
                  <input
                    value={form.avatarUrl}
                    onChange={(e) => {
                      setAvatarPreview(null);
                      update('avatarUrl')(e);
                    }}
                    placeholder="https://..."
                    style={{ marginTop: '0.35rem' }}
                  />
                </div>
              </div>
              {message && <p style={{ color: 'var(--success)', fontSize: '0.88rem', margin: '0.8rem 0', display: 'flex', alignItems: 'center', gap: '5px' }}><Check size={14} /> {message}</p>}
              {error && <p className="error-text" style={{ margin: '0.8rem 0' }}>{error}</p>}
              <button className="btn btn-primary" type="submit" disabled={saving || uploadingAvatar}>
                {saving ? 'Сохранение…' : 'Сохранить свиток профиля'}
              </button>
            </form>
          </div>

          <div className="profile-danger-panel">
            <h3 className="profile-danger-title">Опасная зона</h3>
            <p className="profile-danger-desc">
              Удаление аккаунта необратимо. Все созданные вами материалы останутся в архиве Додзё с пометкой удалённого автора.
            </p>
            <form onSubmit={onDelete}>
              <div className="field">
                <label style={{ color: '#ef4444' }}>Подтвердите удаление паролем</label>
                <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Текущий пароль" />
              </div>
              {deleteError && <p className="error-text" style={{ margin: '0.8rem 0' }}>{deleteError}</p>}
              <button className="btn btn-danger" type="submit" disabled={deleting}>
                {deleting ? 'Удаление аккаунта…' : 'Удалить аккаунт навсегда'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
