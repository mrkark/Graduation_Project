import { useEffect, useState, useMemo, useRef } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { listKata } from '../api/kata';
import { useAuthStore } from '../store/authStore';
import { useFavoritesStore } from '../store/favoritesStore';
import VideoModal from '../components/VideoModal';
import {
  HankoSeal,
  SearchIcon,
  BeltBadge,
  BELT_GRADATION,
  getKataBeltInfo,
} from '../components/ui/JapaneseDecor';
import { Heart, X, Play, Compass, LayoutGrid, ChevronLeft, ChevronRight } from 'lucide-react';
import './kata/modules/kataRadial.css';

const KATA_KANJI_MAP = {
  'heian shodan': '平安初段',
  'heian nidan': '平安二段',
  'heian sandan': '平安三段',
  'heian yondan': '平安四段',
  'heian godan': '平安五段',
  'tekki shodan': '鉄騎初段',
  'tekki nidan': '鉄騎二段',
  'tekki sandan': '鉄騎三段',
  'bassai-dai': '披塞大',
  'bassai dai': '披塞大',
  'bassai-sho': '披塞小',
  'bassai sho': '披塞小',
  'kanku-dai': '観空大',
  'kanku dai': '観空大',
  'kanku-sho': '観空小',
  'kanku sho': '観空小',
  'jion': '慈恩',
  'jiin': '慈陰',
  'jitte': '十手',
  'empi': '燕飛',
  'hangetsu': '半月',
  'gankaku': '岩鶴',
  'sochin': '壯鎭',
  'nijushiho': '二十四歩',
  'meikyo': '明鏡',
  'unsu': '雲手',
  'wankan': '王冠',
  'gojushiho-dai': '五十四歩大',
  'gojushiho dai': '五十四歩大',
  'gojushiho-sho': '五十四歩小',
  'gojushiho sho': '五十四歩小',
  'chinte': '珍手',
};

const CANON_PAVILIONS = [
  {
    id: 'heian',
    label: 'Хэйан',
    title: 'Хэйан',
    matcher: (item) => {
      const t = (item.Title || '').toLowerCase();
      return t.includes('heian') || t.includes('хэйан');
    },
  },
  {
    id: 'sentei',
    label: 'Сэнтэй',
    title: 'Сэнтэй',
    matcher: (item) => {
      const t = (item.Title || '').toLowerCase();
      return (
        (t.includes('bassai') && (t.includes('dai') || t.includes('дай'))) ||
        (t.includes('kanku') && (t.includes('dai') || t.includes('дай'))) ||
        t.includes('jion') || t.includes('дзион') || t.includes('джион') ||
        t.includes('empi') || t.includes('эмпи')
      );
    },
  },
  {
    id: 'higher',
    label: 'Высшие',
    title: 'Юданся',
    matcher: (item) => {
      const t = (item.Title || '').toLowerCase();
      const isHeian = t.includes('heian') || t.includes('хэйан');
      const isSentei = CANON_PAVILIONS[1].matcher(item);
      return !isHeian && !isSentei;
    },
  },
];

function getKataThumbnail(item) {
  if (item?.Thumbnail_URL) {
    const raw = item.Thumbnail_URL;
    if (raw.startsWith('http') || raw.startsWith('data:')) return raw;
    if (raw.startsWith('/uploads/thumbnails/')) {
      return `/images/kata/${raw.slice('/uploads/thumbnails/'.length)}`;
    }
    return raw.startsWith('/') ? raw : `/${raw}`;
  }
  const title = (item?.Title || '').toLowerCase();
  const fileKeys = [
    ['shodan', 'kata_heian_shodan.jpg'],
    ['nidan', 'kata_heian_nidan.jpg'],
    ['sandan', 'kata_heian_sandan.jpg'],
    ['yondan', 'kata_heian_yondan.jpg'],
    ['godan', 'kata_heian_godan.jpg'],
    ['tekki shodan', 'kata_tekki_shodan.jpg'],
    ['tekki nidan', 'kata_tekki_nidan.jpg'],
    ['tekki sandan', 'kata_tekki_sandan.jpg'],
    ['bassai-dai', 'kata_bassai_dai.jpg'],
    ['bassai dai', 'kata_bassai_dai.jpg'],
    ['bassai-sho', 'kata_bassai_sho.jpg'],
    ['bassai sho', 'kata_bassai_sho.jpg'],
    ['kanku-dai', 'kata_kanku_dai.jpg'],
    ['kanku dai', 'kata_kanku_dai.jpg'],
    ['kanku-sho', 'kata_kanku_sho.jpg'],
    ['kanku sho', 'kata_kanku_sho.jpg'],
    ['jion', 'kata_jion.jpg'],
    ['jiin', 'kata_jiin.jpg'],
    ['jitte', 'kata_jitte.jpg'],
    ['empi', 'kata_empi.jpg'],
    ['hangetsu', 'kata_hangetsu.jpg'],
    ['gankaku', 'kata_gankaku.jpg'],
    ['sochin', 'kata_sochin.jpg'],
    ['nijushiho', 'kata_nijushiho.jpg'],
    ['meikyo', 'kata_meikyo.jpg'],
    ['unsu', 'kata_unsu.jpg'],
    ['wankan', 'kata_wankan.jpg'],
    ['gojushiho-dai', 'kata_gojushiho_dai.jpg'],
    ['gojushiho dai', 'kata_gojushiho_dai.jpg'],
    ['gojushiho-sho', 'kata_gojushiho_sho.jpg'],
    ['gojushiho sho', 'kata_gojushiho_sho.jpg'],
    ['chinte', 'kata_chinte.jpg'],
  ];
  for (const [key, file] of fileKeys) {
    if (title.includes(key)) return `/images/kata/${file}`;
  }
  return '/assets/budo/kata_gedan.jpg';
}

function getKataKanji(item) {
  const t = (item?.Title || '').toLowerCase();
  for (const [k, v] of Object.entries(KATA_KANJI_MAP)) {
    if (t.includes(k)) return v;
  }
  return item?.Title?.match(/[\u4e00-\u9faf]{1,4}/)?.[0] || '型';
}

function parseKataTitle(item) {
  const raw = String(item?.Title || 'Ката').trim();
  const idx = raw.indexOf('(');
  let main = raw;
  let inner = '';
  if (idx > 0 && raw.endsWith(')')) {
    main = raw.slice(0, idx).trim();
    inner = raw.slice(idx + 1, -1);
  }
  const parts = inner.split('/').map((s) => s.trim()).filter(Boolean);
  const kanji = parts.find((p) => /[\u3000-\u9fff]/.test(p)) || getKataKanji(item);
  const english = parts.find((p) => !/[\u3000-\u9fff]/.test(p)) || '';
  return { main, english, kanji };
}

function getKataSteps(item) {
  const belt = getKataBeltInfo(item);
  const stored = item?.Steps?.length || 0;
  if (stored > 0) return stored;
  if (Number(item?.Kata_ID) === 1) return 21;
  if (belt.id === 'white') return 21;
  return 34;
}

export default function KataListPage() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const isAdmin = user?.role === 'admin';
  const [params, setParams] = useSearchParams();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState('compass');
  const [selectedId, setSelectedId] = useState(null);
  const [selectedBelt, setSelectedBelt] = useState('all');
  const [selectedPavilion, setSelectedPavilion] = useState('all');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [activeVideo, setActiveVideo] = useState(null);
  const searchBoxRef = useRef(null);
  const searchInputRef = useRef(null);

  const { kataFavorites, isKataFavorite, toggle: toggleFavorite, fetchFavorites, loaded: favsLoaded } = useFavoritesStore();

  useEffect(() => {
    if (!favsLoaded) fetchFavorites();
  }, [favsLoaded, fetchFavorites]);

  const search = params.get('search') || '';
  const sort = params.get('sort') || 'oldest';

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    listKata({ sort, page: 1, pageSize: 40 })
      .then((res) => {
        if (cancelled) return;
        const list = res.data || [];
        setItems(list);
        if (list.length > 0) {
          const first = list.find((k) => Number(k.Kata_ID) === 1) || list[0];
          setSelectedId(first.Kata_ID);
        }
      })
      .finally(() => !cancelled && setLoading(false));
    return () => { cancelled = true; };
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

  const sortedItems = useMemo(() => {
    const list = [...items];
    if (sort === 'newest') return list.sort((a, b) => (Number(b.Kata_ID) || 0) - (Number(a.Kata_ID) || 0));
    if (sort === 'title') return list.sort((a, b) => (a.Title || '').localeCompare(b.Title || ''));
    return list.sort((a, b) => (Number(a.Kata_ID) || 0) - (Number(b.Kata_ID) || 0));
  }, [items, sort]);

  const filteredItems = useMemo(() => {
    const rawQ = (search || '').trim().toLowerCase();
    const words = rawQ.replace(/[-–—]/g, ' ').split(/\s+/).filter(Boolean);
    let list = sortedItems;

    if (words.length > 0) {
      list = sortedItems.filter((item) => {
        const titleNorm = (item.Title || '').toLowerCase().replace(/[-–—]/g, ' ');
        const descNorm = (item.Description || '').toLowerCase().replace(/[-–—]/g, ' ');
        const kanji = getKataKanji(item).toLowerCase();
        return words.every((w) => titleNorm.includes(w) || kanji.includes(w) || descNorm.includes(w));
      });
    } else if (selectedPavilion === 'favorites') {
      list = sortedItems.filter((i) => kataFavorites.includes(Number(i.Kata_ID)));
    } else if (selectedPavilion !== 'all') {
      const pav = CANON_PAVILIONS.find((p) => p.id === selectedPavilion);
      if (pav) list = sortedItems.filter(pav.matcher);
    }

    if (selectedBelt !== 'all') {
      const bm = list.filter((i) => getKataBeltInfo(i).id === selectedBelt);
      if (bm.length || words.length === 0) return bm;
    }
    return list;
  }, [sortedItems, search, selectedPavilion, selectedBelt, kataFavorites]);

  const activeIdx = useMemo(() => {
    if (!filteredItems.length) return -1;
    const idx = filteredItems.findIndex((k) => k.Kata_ID === selectedId);
    return idx >= 0 ? idx : 0;
  }, [filteredItems, selectedId]);

  const activeKata = activeIdx >= 0 ? filteredItems[activeIdx] : null;
  const activeMeta = useMemo(() => {
    if (!activeKata) return null;
    const pav = CANON_PAVILIONS.find((p) => p.matcher(activeKata));
    return {
      title: parseKataTitle(activeKata),
      belt: getKataBeltInfo(activeKata),
      steps: getKataSteps(activeKata),
      thumb: getKataThumbnail(activeKata),
      pavilion: pav?.title || 'Шотокан',
    };
  }, [activeKata]);

  const stepActive = (delta) => {
    if (!filteredItems.length) return;
    const nextIdx = (activeIdx + delta + filteredItems.length) % filteredItems.length;
    setSelectedId(filteredItems[nextIdx].Kata_ID);
  };

  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
        return;
      }
      if (document.activeElement?.tagName === 'INPUT') return;
      if (e.key === 'ArrowRight') stepActive(1);
      if (e.key === 'ArrowLeft') stepActive(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const suggestions = useMemo(() => {
    const q = (search || '').trim().toLowerCase();
    if (q.length < 2) return [];
    return items.filter((k) => (k.Title || '').toLowerCase().includes(q) || getKataKanji(k).includes(q)).slice(0, 6);
  }, [items, search]);

  const pavilionCounts = useMemo(() => {
    const out = {};
    CANON_PAVILIONS.forEach((p) => { out[p.id] = items.filter(p.matcher).length; });
    return out;
  }, [items]);

  const hasFilters = Boolean(search) || selectedBelt !== 'all' || selectedPavilion !== 'all';
  const resetFilters = () => {
    updateParam('search', '');
    setSelectedBelt('all');
    setSelectedPavilion('all');
    setShowSuggestions(false);
  };

  const beltPalette = Object.values(BELT_GRADATION || {}).slice(0, 8);

  return (
    <div className="container kr-page">
      <header className="kr-topbar">
        <div className="kr-topbar__left">
          <h1 className="kr-title">Атлас ката</h1>
          <span className="kr-kicker">松濤館 · {filteredItems.length} / {items.length || 26} форм</span>
        </div>
        <div className="kr-topbar__right">
          <div className="kr-toggle" role="tablist" aria-label="Режим просмотра ката">
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'compass'}
              className={`kr-toggle__btn ${viewMode === 'compass' ? 'is-active' : ''}`}
              onClick={() => setViewMode('compass')}
            >
              <Compass size={14} /> Компас
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'grid'}
              className={`kr-toggle__btn ${viewMode === 'grid' ? 'is-active' : ''}`}
              onClick={() => setViewMode('grid')}
            >
              <LayoutGrid size={14} /> Сетка
            </button>
          </div>
          {isAdmin && (
            <Link to="/kata/create" className="btn btn-primary btn-sm">+ Создать</Link>
          )}
        </div>
      </header>

      {loading ? (
        <div className="loading">Загрузка атласа ката…</div>
      ) : viewMode === 'compass' ? (
        <div className="kr-layout">
          {/* Left compact rail */}
          <aside className="kr-rail" aria-label="Фильтры каталога">
            <div className="kr-search" ref={searchBoxRef}>
              <SearchIcon size={15} color="var(--gold-soft)" />
              <input
                ref={searchInputRef}
                type="text"
                value={search}
                onFocus={() => setShowSuggestions(true)}
                onChange={(e) => {
                  updateParam('search', e.target.value);
                  setShowSuggestions(true);
                }}
                placeholder="Поиск ката… (⌘K)"
                aria-label="Поиск ката"
              />
              {search && (
                <button type="button" className="kr-search__clear" onClick={() => updateParam('search', '')} aria-label="Очистить">
                  <X size={14} />
                </button>
              )}
              {showSuggestions && suggestions.length > 0 && (
                <div className="kr-suggest">
                  {suggestions.map((k) => {
                    const m = parseKataTitle(k);
                    return (
                      <button
                        key={k.Kata_ID}
                        type="button"
                        className="kr-suggest__item"
                        onMouseDown={() => {
                          setSelectedId(k.Kata_ID);
                          updateParam('search', '');
                          setShowSuggestions(false);
                        }}
                      >
                        <span>{m.main}</span>
                        <span>{m.kanji}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="kr-rail__block">
              <div className="kr-rail__label">Разделы канона</div>
              <div className="kr-rail__chapters">
                <button
                  type="button"
                  className={`kr-chapter ${selectedPavilion === 'all' ? 'is-active' : ''}`}
                  onClick={() => setSelectedPavilion('all')}
                >
                  <span>Все ката</span>
                  <em>{items.length}</em>
                </button>
                {CANON_PAVILIONS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className={`kr-chapter ${selectedPavilion === p.id ? 'is-active' : ''}`}
                    onClick={() => setSelectedPavilion(selectedPavilion === p.id ? 'all' : p.id)}
                  >
                    <span>{p.label}</span>
                    <em>{pavilionCounts[p.id] || 0}</em>
                  </button>
                ))}
                <button
                  type="button"
                  className={`kr-chapter ${selectedPavilion === 'favorites' ? 'is-active' : ''}`}
                  onClick={() => setSelectedPavilion(selectedPavilion === 'favorites' ? 'all' : 'favorites')}
                >
                  <span>Избранное</span>
                  <em>{kataFavorites.length}</em>
                </button>
              </div>
            </div>

            <div className="kr-rail__block">
              <div className="kr-rail__label">Пояс (Оби)</div>
              <div className="kr-belts">
                {beltPalette.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    className={`kr-belt-btn ${selectedBelt === b.id ? 'is-active' : ''}`}
                    onClick={() => setSelectedBelt(selectedBelt === b.id ? 'all' : b.id)}
                    title={`${b.name} (${b.kyu})`}
                  >
                    <i style={{ background: b.colorHex || '#10b981' }} />
                    <span>{(b.name || b.id || '').replace(' пояс', '')}</span>
                  </button>
                ))}
              </div>
            </div>

            {hasFilters && (
              <button type="button" className="kr-reset" onClick={resetFilters}>
                Сбросить фильтры
              </button>
            )}
          </aside>

          {/* Center Interactive Radial Compass */}
          <div className="kr-wheel-wrap">
            {filteredItems.length > 0 ? (
              <>
                <div className="kr-wheel" role="listbox" aria-label="Радиальный компас ката">
                  <svg viewBox="0 0 600 600" className="kr-wheel__svg" aria-hidden="true">
                    <circle cx="300" cy="300" r="286" fill="none" stroke="rgba(16,185,129,0.14)" strokeWidth="1" />
                    <circle cx="300" cy="300" r="244" fill="none" stroke="rgba(16,185,129,0.22)" strokeWidth="1" strokeDasharray="4 8" />
                    <circle cx="300" cy="300" r="196" fill="none" stroke="rgba(16,185,129,0.14)" strokeWidth="1" />
                    <line x1="300" y1="22" x2="300" y2="578" stroke="rgba(16,185,129,0.08)" strokeWidth="1" />
                    <line x1="22" y1="300" x2="578" y2="300" stroke="rgba(16,185,129,0.08)" strokeWidth="1" />
                  </svg>

                  <div className="kr-ticks">
                    {filteredItems.map((item, idx) => {
                      const angle = (360 / Math.max(1, filteredItems.length)) * idx + 180;
                      const belt = getKataBeltInfo(item);
                      const isActive = activeKata?.Kata_ID === item.Kata_ID;
                      const meta = parseKataTitle(item);
                      return (
                        <button
                          key={item.Kata_ID}
                          type="button"
                          role="option"
                          aria-selected={isActive}
                          aria-label={`${meta.main} (${belt.name || belt.kyu || ''})`}
                          title={`${idx + 1}. ${meta.main} · ${meta.kanji}`}
                          className={`kr-tick ${isActive ? 'is-active' : ''}`}
                          style={{
                            transform: `rotate(${angle}deg)`,
                            '--deg': `${angle}deg`,
                            '--tick-color': belt.colorHex || '#10b981',
                          }}
                          onMouseEnter={() => setSelectedId(item.Kata_ID)}
                          onFocus={() => setSelectedId(item.Kata_ID)}
                          onClick={() => {
                            if (isActive) navigate(`/kata/${item.Kata_ID}`);
                            else setSelectedId(item.Kata_ID);
                          }}
                        >
                          <span className="kr-tick__bar" />
                          <span className="kr-tick__idx">{String(idx + 1).padStart(2, '0')}</span>
                        </button>
                      );
                    })}
                  </div>

                  {activeKata && activeMeta && (
                    <Link to={`/kata/${activeKata.Kata_ID}`} className="kr-center">
                      <img
                        src={activeMeta.thumb}
                        alt={activeMeta.title.main}
                        onError={(e) => { e.currentTarget.src = '/assets/budo/kata_gedan.jpg'; }}
                      />
                      <span className="kr-center__scrim" aria-hidden="true" />
                      <span className="kr-center__caption">
                        <strong>{activeMeta.title.main}</strong>
                        <span>{activeMeta.title.kanji}</span>
                      </span>
                    </Link>
                  )}
                </div>

                <div className="kr-wheel__hint">
                  <button type="button" className="kr-step-btn" onClick={() => stepActive(-1)} aria-label="Предыдущая ката">
                    <ChevronLeft size={15} />
                  </button>
                  <span>{String(activeIdx + 1).padStart(2, '0')} / {String(filteredItems.length).padStart(2, '0')} · ← / →</span>
                  <button type="button" className="kr-step-btn" onClick={() => stepActive(1)} aria-label="Следующая ката">
                    <ChevronRight size={15} />
                  </button>
                </div>
              </>
            ) : (
              <div className="kr-empty">
                <p>Формы не найдены. Попробуйте сбросить фильтры.</p>
                {hasFilters && <button type="button" className="kr-reset" onClick={resetFilters}>Сбросить</button>}
              </div>
            )}
          </div>

          {/* Right Focus Detail Card */}
          <aside className="kr-focus" aria-live="polite">
            {activeKata && activeMeta ? (
              <>
                <div className="kr-focus__top">
                  <span className="kr-focus__belt-line" style={{ background: activeMeta.belt.colorHex || '#f2f5f3' }} />
                  <HankoSeal text="型" size="sm" variant="vermilion" shape="square" />
                </div>

                <div>
                  <h2 className="kr-focus__title">{activeMeta.title.main}</h2>
                  <span className="kr-focus__jp">{activeMeta.title.kanji}</span>
                </div>

                <BeltBadge belt={activeMeta.belt} size="sm" />

                <p className="kr-focus__desc">
                  {activeKata.Description || 'Каноническая форма Шотокан с интерактивной схемой шагов, 3D-разбором и эталонным видео.'}
                </p>

                <div className="kr-focus__stats">
                  <div className="kr-stat">
                    <strong>{activeMeta.steps}</strong>
                    <span>Шагов</span>
                  </div>
                  <div className="kr-stat">
                    <strong>{activeMeta.pavilion}</strong>
                    <span>Раздел</span>
                  </div>
                  <div className="kr-stat">
                    <strong>{String(activeIdx + 1).padStart(2, '0')}</strong>
                    <span>Номер</span>
                  </div>
                </div>

                <div className="kr-focus__actions">
                  <Link to={`/kata/${activeKata.Kata_ID}`} className="btn btn-primary kr-focus__cta">
                    Открыть в 3D <span aria-hidden="true">→</span>
                  </Link>
                  <div className="kr-focus__subactions">
                    <button
                      type="button"
                      className={`kr-subbtn ${isKataFavorite(activeKata.Kata_ID) ? 'is-active' : ''}`}
                      onClick={() => toggleFavorite('kata', activeKata.Kata_ID)}
                    >
                      <Heart size={13} fill={isKataFavorite(activeKata.Kata_ID) ? '#d13830' : 'none'} />
                      {isKataFavorite(activeKata.Kata_ID) ? 'В избранном' : 'Избранное'}
                    </button>
                    {activeKata.Video_URL && (
                      <button
                        type="button"
                        className="kr-subbtn"
                        onClick={() => setActiveVideo({
                          url: activeKata.Video_URL,
                          title: activeKata.Title,
                          subtitle: `${activeMeta.title.kanji} · Мастера JKS`,
                        })}
                      >
                        <Play size={13} /> Видео
                      </button>
                    )}
                  </div>
                </div>
              </>
            ) : (
              <div className="kr-empty">Выберите форму на компасе</div>
            )}
          </aside>
        </div>
      ) : (
        <div className="kr-grid">
          {filteredItems.map((item) => {
            const meta = parseKataTitle(item);
            const belt = getKataBeltInfo(item);
            return (
              <Link key={item.Kata_ID} to={`/kata/${item.Kata_ID}`} className="kr-card">
                <div className="kr-card__media">
                  <img
                    src={getKataThumbnail(item)}
                    alt={meta.main}
                    loading="lazy"
                    onError={(e) => { e.currentTarget.src = '/assets/budo/kata_gedan.jpg'; }}
                  />
                </div>
                <div className="kr-card__body">
                  <div className="kr-card__head">
                    <strong>{meta.main}</strong>
                    <span>{meta.kanji}</span>
                  </div>
                  <div className="kr-card__meta">
                    <BeltBadge belt={belt} size="sm" />
                    <span>{getKataSteps(item)} шагов</span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}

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
