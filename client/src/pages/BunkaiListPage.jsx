import { useEffect, useState, useMemo, useRef } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { listBunkai } from '../api/bunkai';
import { listKata } from '../api/kata';
import { useFavoritesStore } from '../store/favoritesStore';
import StatusBadge from '../components/StatusBadge';
import VideoModal from '../components/VideoModal';
import { HankoSeal, ShotokanTiger, DojoDivider, SearchIcon } from '../components/ui/JapaneseDecor';
import { Heart, Video, X, Swords } from 'lucide-react';
import LazySection from '../components/ui/LazySection';
import './BunkaiListPage.css';

// Задача 16: Уровни сложности бункаев
const DIFFICULTY_MAP = {
  beginner: 'Базовый уровень (Кю)',
  intermediate: 'Средний уровень (Сэнтэй)',
  advanced: 'Продвинутый уровень',
  master: 'Мастерский уровень (Дан)',
};

function getBunkaiDifficulty(b) {
  const t = (b.Kata_Title || b.Title || '').toLowerCase();
  if (t.includes('heian') || t.includes('хэйан')) {
    return 'beginner'; // Бункай Хэйан — базовый
  }
  if (
    t.includes('unsu') || t.includes('унсу') ||
    t.includes('gankaku') || t.includes('ганкаку') ||
    t.includes('sochin') || t.includes('сочин') ||
    t.includes('nijushiho') || t.includes('нидзюсихо') ||
    t.includes('gojushiho') || t.includes('годзюсихо') ||
    t.includes('meikyo') || t.includes('мэйкё') ||
    t.includes('chinte') || t.includes('чинтэ') ||
    t.includes('wankan') || t.includes('ванкан')
  ) {
    return 'master'; // Бункай Унсу и высших ката — мастерский
  }
  return 'intermediate';
}

function isStandardBunkai(b) {
  const authorName = (b.Author?.Username || b.Author?.Display_Name || '').toLowerCase();
  return !b.Author || authorName === 'admin' || authorName.includes('мастер') || !b.Author?.Display_Name;
}

export default function BunkaiListPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, pageSize: 12 });
  const [loading, setLoading] = useState(true);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [activeVideo, setActiveVideo] = useState(null);
  const [selectedDifficulty, setSelectedDifficulty] = useState('all');
  const [selectedKataId, setSelectedKataId] = useState(params.get('kataId') || 'all');
  const [selectedBunkaiId, setSelectedBunkaiId] = useState(null);
  const [kataList, setKataList] = useState([]);

  useEffect(() => {
    listKata({ pageSize: 50 })
      .then((res) => {
        if (res && res.data) setKataList(res.data);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const kId = params.get('kataId');
    if (kId && kId !== selectedKataId) {
      setSelectedKataId(kId);
    } else if (!kId && selectedKataId !== 'all') {
      setSelectedKataId('all');
    }
  }, [params]);

  const availableKatas = useMemo(() => {
    const map = new Map();
    if (Array.isArray(kataList)) {
      kataList.forEach((k) => {
        const id = String(k.Kata_ID || k.id);
        map.set(id, { id, title: k.Title || k.name || `Ката #${id}` });
      });
    }
    if (Array.isArray(items)) {
      items.forEach((b) => {
        const id = String(b.Kata_ID || b.Kata?.Kata_ID || '');
        const title = b.Kata?.Title || b.Kata_Title;
        if (id && title && !map.has(id)) {
          map.set(id, { id, title });
        }
      });
    }
    return Array.from(map.values()).sort((a, b) => Number(a.id) - Number(b.id));
  }, [kataList, items]);
  const searchBoxRef = useRef(null);
  const [onlyFavorites, setOnlyFavorites] = useState(false);

  // Избранные бункай (Задача 8)
  const { bunkaiFavorites, isBunkaiFavorite, toggle: toggleFavorite, fetchFavorites, loaded: favsLoaded } = useFavoritesStore();

  useEffect(() => {
    if (!favsLoaded) fetchFavorites();
  }, [favsLoaded, fetchFavorites]);

  const search = params.get('search') || '';
  const sort = params.get('sort') || 'newest';
  const page = Number(params.get('page') || 1);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    listBunkai({ sort, page: 1, pageSize: 100 })
      .then((res) => {
        if (cancelled) return;
        setItems(res.data || []);
        setMeta(res.meta || { total: res.data?.length || 0 });
      })
      .finally(() => !cancelled && setLoading(false));

    return () => {
      cancelled = true;
    };
  }, [sort]);

  useEffect(() => {
    function handleClickOutside(e) {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target)) {
        setShowSuggestions(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  function updateParam(key, value) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next);
  }

  // Задача 2: Динамические подсказки в поиске бункай
  const suggestions = useMemo(() => {
    const q = (search || '').trim().toLowerCase();
    if (!q || q.length < 2) return [];
    return items
      .filter((b) => (b.Title || '').toLowerCase().includes(q))
      .slice(0, 6);
  }, [items, search]);

  function handleSelectSuggestion(bunkai) {
    updateParam('search', bunkai.Title);
    setShowSuggestions(false);
  }

  // Задача 15: поиск по названию бункай + фильтр избранного (Задача 8) + фильтр сложности
  const filteredItems = useMemo(() => {
    const q = (search || '').trim().toLowerCase();
    return items.filter((b) => {
      if (onlyFavorites && !bunkaiFavorites.includes(Number(b.Bunkai_ID))) {
        return false;
      }
      if (selectedDifficulty !== 'all') {
        const diff = getBunkaiDifficulty(b);
        if (diff !== selectedDifficulty) return false;
      }
      if (selectedKataId !== 'all') {
        const kId = String(b.Kata_ID || b.Kata?.Kata_ID || '');
        if (kId !== String(selectedKataId)) return false;
      }
      if (!q) return true;
      const title = (b.Title || '').toLowerCase();
      const kataTitle = (b.Kata?.Title || b.Kata_Title || '').toLowerCase();
      const desc = (b.Description || '').toLowerCase();
      return title.includes(q) || kataTitle.includes(q) || desc.includes(q);
    });
  }, [items, search, onlyFavorites, bunkaiFavorites, selectedDifficulty, selectedKataId]);

  const activeBunkai = useMemo(() => {
    if (!filteredItems.length) return null;
    return filteredItems.find((b) => b.Bunkai_ID === selectedBunkaiId) || filteredItems[0];
  }, [filteredItems, selectedBunkaiId]);

  const activeBunkaiSummary = useMemo(() => {
    if (!activeBunkai) return { tori: 'Атака Тори (Цуки / Гэри)', uke: 'Защита и контратака Укэ', phases: 1 };
    const firstStep = activeBunkai.Steps?.[0] || activeBunkai.Episodes?.[0] || null;
    const desc = String(firstStep?.Description || firstStep?.description || '');
    const toriMatch = desc.match(/1\s*\(Тори\):\s*([^\n.]+)/i);
    const ukeMatch = desc.match(/2\s*\(Укэ\):\s*([^\n.]+)/i);
    return {
      tori: toriMatch?.[1]?.trim() || 'Ой-цуки / Маэ-гэри',
      uke: ukeMatch?.[1]?.trim() || 'Сюто-укэ / Контрудар',
      phases: activeBunkai.Steps?.length || activeBunkai.Episodes?.length || 1,
    };
  }, [activeBunkai]);

  return (
    <div className="container bunkai-catalog">
      {/* 1. ЭДИЦИОННАЯ ШАПКА РАЗБОРОВ БУНКАЙ С ДОДЗЁ-АТРИБУТИКОЙ */}
      <header className="bunkai-header">
        <div className="bunkai-header__left">
          <div className="bunkai-header__badge-row">
            <span className="bunkai-header__eyebrow">
              <span className="bunkai-header__eyebrow-kanji">応用分解</span>
              <span>Оё-Бункай · Боевое применение</span>
            </span>
          </div>
          <div className="bunkai-header__title-row">
            <h1 className="bunkai-header__title">Библиотека Бункай 3D</h1>
            <HankoSeal text="分解" size="md" variant="vermilion" shape="square" />
          </div>
          <p className="bunkai-header__subtitle">
            Практическая расшифровка скрытых боевых техник ката против реальных ударов, захватов и вооруженных атак в трёхмерном пространстве.
          </p>
        </div>

        <div className="bunkai-header__actions">
          <span className="bunkai-header__total-count">{filteredItems.length} сценариев</span>
          <Link to="/bunkai/new" className="btn btn-primary">
            <span>+ Сконструировать бункай</span>
          </Link>
        </div>
      </header>

      {/* 2. ПОИСК И ФИЛЬТРЫ СТИЛЬ 2 */}
      <section className="bunkai-search-card">
        <div className="bunkai-search-top-row">
          <div className="bunkai-search-field-wrap" ref={searchBoxRef}>
            <div className="bunkai-search-icon-box">
              <SearchIcon size={17} color="var(--gold)" />
            </div>
            <input
              type="text"
              className="bunkai-search-input"
              value={search}
              onFocus={() => setShowSuggestions(true)}
              onChange={(e) => {
                updateParam('search', e.target.value);
                setShowSuggestions(true);
              }}
              placeholder="Поиск по названию бункай или ката (Хэйан, Бассай-дай, Канку-дай, Унсу)…"
            />
            {search && (
              <button
                type="button"
                className="bunkai-search-clear-btn"
                onClick={() => {
                  updateParam('search', '');
                  setShowSuggestions(false);
                }}
                title="Очистить поиск"
                aria-label="Очистить поиск"
                style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
              >
                <X size={13} />
              </button>
            )}

            {showSuggestions && suggestions.length > 0 && (
              <div className="bunkai-search-suggestions">
                <div className="bunkai-search-suggestions-header">
                  Подходящие сценарии бункай ({suggestions.length}):
                </div>
                {suggestions.map((b) => (
                  <div
                    key={b.Bunkai_ID}
                    className="bunkai-suggestion-item"
                    onMouseDown={() => handleSelectSuggestion(b)}
                  >
                    <span className="bunkai-suggestion-icon"><Swords size={14} /></span>
                    <div className="bunkai-suggestion-text">
                      <span className="bunkai-suggestion-title">{b.Title}</span>
                      <span className="bunkai-suggestion-meta">
                        {b.Difficulty ? `Сложность: ${b.Difficulty}` : 'Канонический разбор'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <select
            className="bunkai-sort-select"
            value={sort}
            onChange={(e) => updateParam('sort', e.target.value)}
            aria-label="Сортировка каталога бункай"
          >
            <option value="newest">Сначала новые сценарии</option>
            <option value="oldest">Сначала ранние сценарии</option>
            <option value="title">По алфавиту (А–Я)</option>
          </select>
        </div>

        <div className="bunkai-filters-toolbar">
          <div className="bunkai-filters-toolbar__left">
            <div className="bunkai-kata-filter-wrap">
              <select
                id="bunkai-kata-select"
                className="bunkai-kata-select"
                value={selectedKataId}
                onChange={(e) => {
                  setSelectedKataId(e.target.value);
                  updateParam('kataId', e.target.value === 'all' ? '' : e.target.value);
                }}
                aria-label="Фильтр сценариев по ката"
                title="Фильтровать по форме ката"
              >
                <option value="all">Все формы ката ({items.length})</option>
                {availableKatas.map((k) => {
                  const count = items.filter((b) => String(b.Kata_ID || b.Kata?.Kata_ID || '') === k.id).length;
                  return (
                    <option key={k.id} value={k.id}>
                      {k.title} {count > 0 ? `(${count})` : ''}
                    </option>
                  );
                })}
              </select>
            </div>

            <div className="bunkai-difficulty-pills">
              <button
                type="button"
                className={`bunkai-diff-pill ${selectedDifficulty === 'all' ? 'active' : ''}`}
                onClick={() => setSelectedDifficulty('all')}
              >
                Все уровни
              </button>
              <button
                type="button"
                className={`bunkai-diff-pill ${selectedDifficulty === 'beginner' ? 'active' : ''}`}
                onClick={() => setSelectedDifficulty('beginner')}
              >
                Базовый (Кю)
              </button>
              <button
                type="button"
                className={`bunkai-diff-pill ${selectedDifficulty === 'intermediate' ? 'active' : ''}`}
                onClick={() => setSelectedDifficulty('intermediate')}
              >
                Сэнтэй
              </button>
              <button
                type="button"
                className={`bunkai-diff-pill ${selectedDifficulty === 'master' ? 'active' : ''}`}
                onClick={() => setSelectedDifficulty('master')}
              >
                Мастер (Дан)
              </button>
            </div>

            <button
              type="button"
              className={`bunkai-fav-toggle-btn ${onlyFavorites ? 'active' : ''}`}
              onClick={() => setOnlyFavorites(!onlyFavorites)}
              title={onlyFavorites ? 'Показать все сценарии' : 'Показать только избранные'}
            >
              {onlyFavorites ? <Heart size={13} fill="#ef4444" color="#ef4444" /> : <Heart size={13} color="#a8a29e" />}
              <span>Избранное</span>
              <span className="bunkai-fav-toggle-badge">({bunkaiFavorites.length})</span>
            </button>

            {(search || onlyFavorites || selectedDifficulty !== 'all' || selectedKataId !== 'all') && (
              <button
                type="button"
                className="bunkai-reset-filters-btn"
                onClick={() => {
                  updateParam('search', '');
                  updateParam('kataId', '');
                  setSelectedKataId('all');
                  setSelectedDifficulty('all');
                  setOnlyFavorites(false);
                  setShowSuggestions(false);
                }}
              >
                <X size={13} />
                <span>Сбросить</span>
              </button>
            )}
          </div>

          <div className="bunkai-filters-toolbar__right">
            <span className="bunkai-results-count">
              {items.length === filteredItems.length
                ? <>Всего: <strong>{items.length}</strong></>
                : <>Показано: <strong>{filteredItems.length}</strong> из {items.length}</>
              }
            </span>
          </div>
        </div>
      </section>

      {/* 3. СТИЛЬ 2: 2-КОЛОНОЧНЫЙ ВЕРСТАК (ИЗБРАННЫЙ СЦЕНАРИЙ + СЕТКА СЦЕНАРИЕВ) */}
      {loading ? (
        <p className="loading">Загрузка боевых сценариев…</p>
      ) : filteredItems.length === 0 ? (
        <p className="empty-state">Боевые сценарии бункай не найдены.</p>
      ) : (
        <div className="bunkai-workbench">
          {/* ЛЕВАЯ ПАНЕЛЬ — АКТИВНЫЙ РАЗБОР */}
          {activeBunkai && (
            <aside className="bunkai-featured">
              <div className="bunkai-featured__eyebrow">
                <span>
                  {isStandardBunkai(activeBunkai)
                    ? 'Канонический разбор'
                    : `Инструктор: ${activeBunkai.Author?.Display_Name || activeBunkai.Author?.Username}`}
                  {' · '}
                  {DIFFICULTY_MAP[getBunkaiDifficulty(activeBunkai)] || 'Практика'}
                </span>
                <HankoSeal text="分解" size="sm" variant="vermilion" shape="square" />
              </div>

              <div>
                <h2 className="bunkai-featured__title">{activeBunkai.Title}</h2>
                {(activeBunkai.Kata?.Title || activeBunkai.Kata_Title) && (
                  <div className="bunkai-featured__kata-ref">
                    <Swords size={13} color="var(--gold)" />
                    <span>Ката: {activeBunkai.Kata?.Title || activeBunkai.Kata_Title}</span>
                  </div>
                )}
              </div>

              <div className="bunkai-featured__duel-box">
                <div className="bunkai-featured__role-col">
                  <span className="bunkai-featured__role-label bunkai-featured__role-label--tori">
                    Тори · Атака (Угольное доги)
                  </span>
                  <span className="bunkai-featured__role-tech">{activeBunkaiSummary.tori}</span>
                </div>
                <div className="bunkai-featured__role-col">
                  <span className="bunkai-featured__role-label bunkai-featured__role-label--uke">
                    Укэ · Защита (Белое доги)
                  </span>
                  <span className="bunkai-featured__role-tech">{activeBunkaiSummary.uke}</span>
                </div>
              </div>

              <div className="bunkai-featured__metrics">
                <span>
                  Дистанция: <strong>{activeBunkaiSummary.phases > 1 ? 'Многофазный бой' : 'Иссоку-итто'}</strong>
                </span>
                <span>
                  Шагов: <strong>{activeBunkaiSummary.phases}</strong>
                </span>
              </div>

              <p className="bunkai-featured__desc">
                {activeBunkai.Description ||
                  'Пошаговый тактический разбор выхода на дистанцию контратаки с выведением противника из равновесия.'}
              </p>

              <div className="bunkai-featured__actions">
                <Link
                  to={`/bunkai/${activeBunkai.Bunkai_ID}`}
                  className="btn btn-primary bunkai-featured__launch"
                >
                  <span>Запустить 3D-сцену</span>
                  <span>→</span>
                </Link>

                <div className="bunkai-featured__secondary-actions">
                  <button
                    type="button"
                    className={`btn btn-sm ${isBunkaiFavorite(activeBunkai.Bunkai_ID) ? 'btn-primary' : 'btn-subtle'}`}
                    onClick={() => toggleFavorite('bunkai', activeBunkai.Bunkai_ID)}
                  >
                    {isBunkaiFavorite(activeBunkai.Bunkai_ID) ? (
                      <><Heart size={14} fill="#ef4444" color="#ef4444" /> В избранном</>
                    ) : (
                      <><Heart size={14} /> В избранное</>
                    )}
                  </button>
                  {activeBunkai.Video_URL && (
                    <button
                      type="button"
                      className="bunkai-video-btn"
                      onClick={() =>
                        setActiveVideo({
                          url: activeBunkai.Video_URL,
                          title: activeBunkai.Title,
                          subtitle: 'Оё-Бункай (боевой разбор) · Мастера JKS',
                        })
                      }
                    >
                      <Video size={13} /> Видео JKS
                    </button>
                  )}
                </div>
              </div>
            </aside>
          )}

          {/* ПРАВАЯ КОЛОНКА — СЕТКА СЦЕНАРИЕВ 2xN */}
          <div className="bunkai-ledger-grid">
            {filteredItems.map((b) => {
              const diffKey = getBunkaiDifficulty(b);
              const diffLabel = DIFFICULTY_MAP[diffKey]?.split(' ')[0] || 'Практика';
              const isSelected = activeBunkai?.Bunkai_ID === b.Bunkai_ID;
              const phaseCount = b.Steps?.length || b.Episodes?.length || 1;
              const kataName = b.Kata?.Title || b.Kata_Title || 'Шотокан';

              return (
                <div
                  key={b.Bunkai_ID}
                  className={`bunkai-tile ${isSelected ? 'active' : ''}`}
                  onClick={() => setSelectedBunkaiId(b.Bunkai_ID)}
                  onDoubleClick={() => navigate(`/bunkai/${b.Bunkai_ID}`)}
                  role="button"
                  tabIndex={0}
                  title="Нажмите для обзора слева или «Открыть 3D →»"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') navigate(`/bunkai/${b.Bunkai_ID}`);
                    else if (e.key === ' ') {
                      e.preventDefault();
                      setSelectedBunkaiId(b.Bunkai_ID);
                    }
                  }}
                >
                  <div>
                    <div className="bunkai-tile__preview">
                      <img
                        src={b.Thumbnail_URL || ['/assets/budo/bunkai_combat.jpg', '/assets/budo/kata_gedan.jpg', '/assets/budo/hero_motion.jpg'][(Number(b.Bunkai_ID) || 0) % 3]}
                        alt={b.Title}
                        loading="lazy"
                      />
                      <div className="bunkai-tile__preview-scrim" />
                      <span className="bunkai-tile__preview-pill">3D БУНКАЙ</span>
                    </div>
                    <div className="bunkai-tile__top">
                      <span className="bunkai-tile__kicker">{kataName}</span>
                      <div className="bunkai-tile__top-actions">
                        <span className="bunkai-tile__diff">{diffLabel}</span>
                        <button
                          type="button"
                          className="bunkai-fav-btn"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleFavorite('bunkai', b.Bunkai_ID);
                          }}
                          title={isBunkaiFavorite(b.Bunkai_ID) ? 'Удалить из избранного' : 'В избранное'}
                          aria-label="Избранное"
                        >
                          {isBunkaiFavorite(b.Bunkai_ID) ? (
                            <Heart size={14} fill="#ef4444" color="#ef4444" />
                          ) : (
                            <Heart size={14} color="#a8a29e" strokeWidth={2} />
                          )}
                        </button>
                      </div>
                    </div>

                    <h3 className="bunkai-tile__title">{b.Title}</h3>
                    <p className="bunkai-tile__desc">
                      {b.Description ||
                        'Пошаговый тактический разбор выхода на дистанцию контратаки с выведением противника.'}
                    </p>
                  </div>

                  <div className="bunkai-tile__footer">
                    <span className="bunkai-tile__meta">
                      2 Аватара · {phaseCount > 1 ? `${phaseCount} фаз` : 'Иссоку-итто'}
                    </span>
                    <Link
                      to={`/bunkai/${b.Bunkai_ID}`}
                      className="bunkai-tile__open"
                      onClick={(e) => e.stopPropagation()}
                    >
                      Открыть 3D →
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Модальное окно просмотра канонического японского видео бункая с таймкода */}
      <VideoModal
        isOpen={!!activeVideo}
        onClose={() => setActiveVideo(null)}
        videoUrl={activeVideo?.url}
        title={activeVideo?.title}
        subtitle={activeVideo?.subtitle}
      />
    </div>
  );
}
