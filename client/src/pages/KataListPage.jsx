import { useEffect, useState, useMemo, useRef } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { listKata } from '../api/kata';
import { useAuthStore } from '../store/authStore';
import { useFavoritesStore } from '../store/favoritesStore';
import VideoModal from '../components/VideoModal';
import {
  HankoSeal,
  ShotokanTiger,
  SearchIcon,
  BeltBadge,
  BELT_GRADATION,
  getKataBeltInfo,
} from '../components/ui/JapaneseDecor';
import { Heart, X, BookOpen, Play, Layers } from 'lucide-react';
import { useMediaQuery } from '../utils/useMediaQuery';
import './kata/modules/kataArchive.css';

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
    title: 'Хэйан · базовые формы',
    kanji: '平安',
    matcher: (item) => {
      const t = (item.Title || '').toLowerCase();
      return t.includes('heian') || t.includes('хэйан');
    },
  },
  {
    id: 'sentei',
    label: 'Сэнтэй',
    title: 'Сэнтэй · главные формы',
    kanji: '選定',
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
    title: 'Высшие формы · юданся',
    kanji: '極',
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

function formatSteps(count) {
  const c = Number(count) || 0;
  const n = Math.abs(c) % 100;
  const n1 = n % 10;
  if (n > 10 && n < 20) return `${c} шагов`;
  if (n1 > 1 && n1 < 5) return `${c} шага`;
  if (n1 === 1) return `${c} шаг`;
  return `${c} шагов`;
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
  const isCompact = useMediaQuery('(max-width: 960px)');
  const user = useAuthStore((s) => s.user);
  const isAdmin = user?.role === 'admin';
  const [params, setParams] = useSearchParams();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState('archive');
  const [selectedId, setSelectedId] = useState(null);
  const [selectedBelt, setSelectedBelt] = useState('all');
  const [selectedPavilion, setSelectedPavilion] = useState('all');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [activeVideo, setActiveVideo] = useState(null);
  const searchBoxRef = useRef(null);
  const searchInputRef = useRef(null);

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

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

  function handleSelectPavilion(pavId) {
    if (search) updateParam('search', '');
    const next = selectedPavilion === pavId ? 'all' : pavId;
    setSelectedPavilion(next);
    if (next === 'favorites') setSelectedBelt('all');
  }

  function handleSelectBelt(beltId) {
    if (search) updateParam('search', '');
    setSelectedBelt((prev) => (prev === beltId ? 'all' : beltId));
  }

  function handleSearchChange(val) {
    updateParam('search', val);
    if (val.trim()) {
      setSelectedPavilion('all');
      setSelectedBelt('all');
      setShowSuggestions(true);
    } else {
      setShowSuggestions(false);
    }
  }

  const sortedItems = useMemo(() => {
    const list = [...items];
    if (sort === 'newest') return list.sort((a, b) => (Number(b.Kata_ID) || 0) - (Number(a.Kata_ID) || 0));
    if (sort === 'title') return list.sort((a, b) => (a.Title || '').localeCompare(b.Title || ''));
    return list.sort((a, b) => (Number(a.Kata_ID) || 0) - (Number(b.Kata_ID) || 0));
  }, [items, sort]);

  const suggestions = useMemo(() => {
    const q = (search || '').trim().toLowerCase();
    if (!q || q.length < 2) return [];
    const normQ = q.replace(/[-–—]/g, ' ');
    return items
      .filter((k) => {
        const title = (k.Title || '').toLowerCase().replace(/[-–—]/g, ' ');
        const kanji = (getKataKanji(k) || '').toLowerCase();
        return title.includes(normQ) || kanji.includes(normQ);
      })
      .slice(0, 6);
  }, [items, search]);

  function handleSelectSuggestion(kata) {
    const mainTitle = (kata.Title || '').split('(')[0].trim();
    setSelectedPavilion('all');
    setSelectedBelt('all');
    updateParam('search', mainTitle);
    setSelectedId(kata.Kata_ID);
    setShowSuggestions(false);
  }

  const filteredItems = useMemo(() => {
    const rawQ = (search || '').trim().toLowerCase();
    const searchWords = rawQ.replace(/[-–—]/g, ' ').split(/\s+/).filter(Boolean);

    if (searchWords.length > 0) {
      const matches = (item, strict) => {
        const titleNorm = (item.Title || '').toLowerCase().replace(/[-–—]/g, ' ');
        const descNorm = (item.Description || '').toLowerCase().replace(/[-–—]/g, ' ');
        const kanji = (getKataKanji(item) || '').toLowerCase();
        return searchWords.every((w) => titleNorm.includes(w) || kanji.includes(w) || (!strict && descNorm.includes(w)));
      };
      let base = sortedItems.filter((i) => matches(i, true));
      if (!base.length) base = sortedItems.filter((i) => matches(i, false));
      if (selectedBelt !== 'all') {
        const withBelt = base.filter((i) => getKataBeltInfo(i).id === selectedBelt);
        if (withBelt.length) base = withBelt;
      }
      return base;
    }

    let list = sortedItems;
    if (selectedPavilion === 'favorites') {
      list = sortedItems.filter((i) => kataFavorites.includes(Number(i.Kata_ID)));
    } else if (selectedPavilion !== 'all') {
      const pav = CANON_PAVILIONS.find((p) => p.id === selectedPavilion);
      if (pav) list = sortedItems.filter(pav.matcher);
    }
    if (selectedBelt !== 'all') {
      const beltMatches = list.filter((i) => getKataBeltInfo(i).id === selectedBelt);
      if (beltMatches.length) return beltMatches;
    }
    return list;
  }, [sortedItems, selectedBelt, selectedPavilion, search, kataFavorites]);

  const activeKata = useMemo(() => {
    if (!filteredItems.length) return null;
    return filteredItems.find((k) => k.Kata_ID === selectedId) || filteredItems[0];
  }, [filteredItems, selectedId]);

  const activeMeta = useMemo(() => {
    if (!activeKata) return null;
    return {
      title: parseKataTitle(activeKata),
      belt: getKataBeltInfo(activeKata),
      steps: getKataSteps(activeKata),
      thumb: getKataThumbnail(activeKata),
    };
  }, [activeKata]);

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

  const showGroupHeaders = !search && selectedPavilion === 'all' && selectedBelt === 'all' && sort === 'oldest';
  const groupOf = (item) => {
    if (CANON_PAVILIONS[0].matcher(item)) return CANON_PAVILIONS[0];
    if (CANON_PAVILIONS[1].matcher(item)) return CANON_PAVILIONS[1];
    return CANON_PAVILIONS[2];
  };

  return (
    <div className="container kx-page">
      <header className="kx-head">
        <div className="kx-head__main">
          <span className="kx-label">松濤館流 · канон 26 форм</span>
          <h1 className="kx-title">Атлас ката</h1>
          <p className="kx-sub">
            Архив форм Шотокан в формате свитка: выберите ката в индексе — плита справа
            раскроет форму, кандзи, пояс и переход в 3D-додзё.
          </p>
        </div>
        <div className="kx-head__side">
          <span className="kx-title__kanji" aria-hidden="true">型</span>
          <div className="kx-viewtoggle" role="tablist" aria-label="Режим просмотра каталога">
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'archive'}
              className={`kx-viewtoggle__btn ${viewMode === 'archive' ? 'is-active' : ''}`}
              onClick={() => setViewMode('archive')}
            >
              <Layers size={14} /> Свиток
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'table'}
              className={`kx-viewtoggle__btn ${viewMode === 'table' ? 'is-active' : ''}`}
              onClick={() => setViewMode('table')}
            >
              <BookOpen size={14} /> Реестр
            </button>
          </div>
          {isAdmin && (
            <Link to="/kata/create" className="btn btn-primary btn-sm kx-admin-create">
              + Создать форму
            </Link>
          )}
        </div>
      </header>

      <section className="kx-controls" aria-label="Поиск и фильтры каталога">
        <div className="kx-controls__row">
          <div className="kx-search" ref={searchBoxRef}>
            <SearchIcon size={16} color="var(--gold)" />
            <input
              ref={searchInputRef}
              type="text"
              className="kx-search__input"
              value={search}
              onFocus={() => setShowSuggestions(true)}
              onChange={(e) => handleSearchChange(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Escape') setShowSuggestions(false); }}
              placeholder="Поиск ката или кандзи…"
              aria-label="Поиск ката"
            />
            {search ? (
              <button type="button" className="kx-search__clear" onClick={() => { updateParam('search', ''); setShowSuggestions(false); }} aria-label="Очистить поиск">
                <X size={14} />
              </button>
            ) : (
              <span className="kx-search__kbd">⌘K</span>
            )}
            {showSuggestions && suggestions.length > 0 && (
              <div className="kx-suggest">
                <div className="kx-suggest__head">Найденные формы</div>
                {suggestions.map((k) => (
                  <button
                    key={k.Kata_ID}
                    type="button"
                    className="kx-suggest__item"
                    onMouseDown={() => handleSelectSuggestion(k)}
                  >
                    <BookOpen size={14} />
                    <span>
                      <strong>{parseKataTitle(k).main}</strong>
                      <em>{parseKataTitle(k).english || getKataBeltInfo(k).name} · {getKataKanji(k)}</em>
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="kx-controls__selects">
            <label className="kx-select">
              <span>Оби</span>
              <select
                value={selectedBelt}
                onChange={(e) => handleSelectBelt(e.target.value)}
                aria-label="Фильтр по поясу"
              >
                <option value="all">Все пояса</option>
                {BELT_GRADATION.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.kyu} · {b.name} ({items.filter((i) => getKataBeltInfo(i).id === b.id).length})
                  </option>
                ))}
              </select>
            </label>
            <label className="kx-select">
              <span>Порядок</span>
              <select
                value={sort}
                onChange={(e) => updateParam('sort', e.target.value)}
                aria-label="Сортировка каталога"
              >
                <option value="oldest">Канонический</option>
                <option value="newest">Новые сначала</option>
                <option value="title">По алфавиту</option>
              </select>
            </label>
          </div>
        </div>

        <div className="kx-controls__bottom">
          <div className="kx-tabs" role="tablist" aria-label="Разделы канона">
            <button
              type="button"
              role="tab"
              aria-selected={selectedPavilion === 'all'}
              className={`kx-tab ${selectedPavilion === 'all' ? 'is-active' : ''}`}
              onClick={() => handleSelectPavilion('all')}
            >
              Все формы <span>{items.length}</span>
            </button>
            {CANON_PAVILIONS.map((p) => (
              <button
                key={p.id}
                type="button"
                role="tab"
                aria-selected={selectedPavilion === p.id}
                className={`kx-tab ${selectedPavilion === p.id ? 'is-active' : ''}`}
                onClick={() => handleSelectPavilion(p.id)}
              >
                <i aria-hidden="true">{p.kanji}</i> {p.label} <span>{pavilionCounts[p.id] || 0}</span>
              </button>
            ))}
            <button
              type="button"
              role="tab"
              aria-selected={selectedPavilion === 'favorites'}
              className={`kx-tab kx-tab--fav ${selectedPavilion === 'favorites' ? 'is-active' : ''}`}
              onClick={() => handleSelectPavilion('favorites')}
            >
              <Heart size={12} /> Избранное <span>{kataFavorites.length}</span>
            </button>
          </div>
          <div className="kx-found">
            <span>Показано <strong>{filteredItems.length}</strong> из {items.length}</span>
            {hasFilters && (
              <button type="button" className="kx-reset" onClick={resetFilters}>
                <X size={12} /> Сбросить
              </button>
            )}
          </div>
        </div>
      </section>

      {loading ? (
        <div className="kx-loading" role="status">Загрузка архива ката…</div>
      ) : filteredItems.length === 0 ? (
        <div className="kx-empty">
          <ShotokanTiger size={46} color="var(--gold)" opacity={0.4} />
          <h3>{selectedPavilion === 'favorites' ? 'В избранном пока нет форм' : 'Формы не найдены'}</h3>
          <p>
            {selectedPavilion === 'favorites'
              ? 'Отметьте ката сердцем в индексе, чтобы собрать личный свиток.'
              : 'Измените запрос или сбросьте фильтры.'}
          </p>
          <button type="button" className="btn btn-subtle btn-sm" onClick={resetFilters}>Показать все формы</button>
        </div>
      ) : viewMode === 'archive' ? (
        <div className="kx-layout">
          {/* INDEX — editorial table of contents / vertical scroll */}
          <div className="kx-index" role="list" aria-label="Индекс ката">
            {filteredItems.map((item, idx) => {
              const meta = parseKataTitle(item);
              const belt = getKataBeltInfo(item);
              const steps = getKataSteps(item);
              const group = groupOf(item);
              const prevGroup = idx > 0 ? groupOf(filteredItems[idx - 1]) : null;
              const showGroup = showGroupHeaders && (!prevGroup || prevGroup.id !== group.id);
              const isActive = activeKata && item.Kata_ID === activeKata.Kata_ID;
              const openItem = () => {
                if (isCompact) navigate(`/kata/${item.Kata_ID}`);
                else setSelectedId(item.Kata_ID);
              };
              return (
                <div key={item.Kata_ID} className="kx-index__item" role="listitem">
                  {showGroup && (
                    <div className="kx-group">
                      <span className="kx-group__kanji" aria-hidden="true">{group.kanji}</span>
                      <span>{group.title}</span>
                    </div>
                  )}
                  <div
                    role="button"
                    tabIndex={0}
                    className={`kx-row ${isActive ? 'is-active' : ''}`}
                    style={{ '--obi': belt.colorHex }}
                    onClick={openItem}
                    onMouseEnter={() => { if (!isCompact) setSelectedId(item.Kata_ID); }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        openItem();
                      }
                    }}
                    title={isCompact ? 'Открыть форму' : 'Показать плиту справа'}
                  >
                    <span className="kx-row__no">{String(idx + 1).padStart(2, '0')}</span>
                    <span className="kx-row__main">
                      <strong className="kx-row__title">{meta.main}</strong>
                      <span className="kx-row__sub">
                        {meta.english && <span>{meta.english}</span>}
                        <span className="kx-row__dot" aria-hidden="true">·</span>
                        <span>{belt.kyu} · {belt.name}</span>
                        <span className="kx-row__steps"> · {formatSteps(steps)}</span>
                      </span>
                    </span>
                    <span className="kx-row__kanji" aria-hidden="true">{meta.kanji}</span>
                    <button
                      type="button"
                      className={`kx-row__fav ${isKataFavorite(item.Kata_ID) ? 'is-active' : ''}`}
                      onClick={(e) => { e.stopPropagation(); toggleFavorite('kata', item.Kata_ID); }}
                      aria-label={isKataFavorite(item.Kata_ID) ? 'Убрать из избранного' : 'В избранное'}
                    >
                      <Heart size={15} fill={isKataFavorite(item.Kata_ID) ? '#c93b32' : 'none'} color={isKataFavorite(item.Kata_ID) ? '#FF7A72' : '#8f8273'} />
                    </button>
                    <span className="kx-row__arrow" aria-hidden="true">→</span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* PLATE — live preview / featured artifact */}
          <aside className="kx-plate-wrap" aria-live="polite">
            {activeKata && activeMeta ? (
              <article className="kx-plate" style={{ '--obi': activeMeta.belt.colorHex }}>
                <div className="kx-plate__media">
                  <img
                    key={activeMeta.thumb}
                    src={activeMeta.thumb}
                    alt={`${activeMeta.title.main} — ${activeMeta.title.english || 'ката Шотокан'}`}
                    onError={(e) => { e.currentTarget.src = '/assets/budo/kata_gedan.jpg'; }}
                  />
                  <div className="kx-plate__scrim" aria-hidden="true" />
                  <span className="kx-plate__kanji" aria-hidden="true">{activeMeta.title.kanji}</span>
                  <button
                    type="button"
                    className={`kx-plate__fav ${isKataFavorite(activeKata.Kata_ID) ? 'is-active' : ''}`}
                    onClick={() => toggleFavorite('kata', activeKata.Kata_ID)}
                    aria-label="Избранное"
                  >
                    <Heart size={16} fill={isKataFavorite(activeKata.Kata_ID) ? '#c93b32' : 'none'} color={isKataFavorite(activeKata.Kata_ID) ? '#FFC2BD' : '#d6c7b3'} />
                  </button>
                  <span className="kx-plate__stamp">
                    <HankoSeal text={activeMeta.title.kanji.slice(0, 2)} size="sm" variant="vermilion" shape="square" />
                  </span>
                </div>

                <div className="kx-plate__body">
                  <div className="kx-plate__eyebrow">
                    <span>{activeMeta.belt.name} · {activeMeta.belt.kyu}</span>
                    <span className="kx-plate__num">№ {String(activeKata.Kata_ID).padStart(2, '0')}</span>
                  </div>
                  <h2 className="kx-plate__title">{activeMeta.title.main}</h2>
                  <div className="kx-plate__alt">
                    {activeMeta.title.english && <span>{activeMeta.title.english}</span>}
                    <span className="kx-plate__jp">{activeMeta.title.kanji}</span>
                  </div>
                  <p className="kx-plate__desc">
                    {activeKata.Description ||
                      'Каноническая форма Шотокан с выверенной биомеханикой перемещений, траекторией эмбусэн и концентрацией силы кимэ.'}
                  </p>
                  <dl className="kx-plate__stats">
                    <div><dt>Шаги</dt><dd>{activeMeta.steps}</dd></div>
                    <div><dt>Пояс</dt><dd>{activeMeta.belt.kyu}</dd></div>
                    <div><dt>Стиль</dt><dd>{activeKata.Style || 'Шотокан'}</dd></div>
                  </dl>
                  <div className="kx-plate__actions">
                    <Link to={`/kata/${activeKata.Kata_ID}`} className="btn btn-primary kx-plate__cta">
                      Открыть 3D-додзё <span aria-hidden="true">→</span>
                    </Link>
                    <div className="kx-plate__secondary">
                      <Link to={`/bunkai?kataId=${activeKata.Kata_ID}`} className="kx-plate__link">
                        Разборы бункай
                      </Link>
                      {activeKata.Video_URL && (
                        <button
                          type="button"
                          className="kx-plate__link kx-plate__link--btn"
                          onClick={() => setActiveVideo({
                            url: activeKata.Video_URL,
                            title: activeKata.Title,
                            subtitle: `${activeMeta.title.kanji} · Мастера JKS`,
                          })}
                        >
                          <Play size={12} fill="currentColor" /> Видео JKS
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            ) : (
              <div className="kx-empty kx-empty--plate">
                <ShotokanTiger size={40} color="var(--gold)" opacity={0.35} />
                <h3>Нет выбранной формы</h3>
                <p>Сбросьте фильтр или выберите ката в индексе.</p>
              </div>
            )}
          </aside>
        </div>
      ) : (
        <div className="kx-table-wrap">
          <table className="kx-table">
            <thead>
              <tr>
                <th>№</th>
                <th>Плита</th>
                <th>Форма</th>
                <th>Ступень</th>
                <th>Шаги</th>
                <th>Действие</th>
              </tr>
            </thead>
            <tbody>
              {filteredItems.map((item, idx) => {
                const meta = parseKataTitle(item);
                const belt = getKataBeltInfo(item);
                const steps = getKataSteps(item);
                return (
                  <tr key={item.Kata_ID}>
                    <td className="kx-table__no">{String(idx + 1).padStart(2, '0')}</td>
                    <td>
                      <img
                        src={getKataThumbnail(item)}
                        alt=""
                        className="kx-table__thumb"
                        loading="lazy"
                        onError={(e) => { e.currentTarget.src = '/assets/budo/kata_gedan.jpg'; }}
                      />
                    </td>
                    <td>
                      <Link to={`/kata/${item.Kata_ID}`} className="kx-table__title">{meta.main}</Link>
                      <span className="kx-table__sub">{meta.english} {meta.kanji}</span>
                    </td>
                    <td><BeltBadge belt={belt} size="sm" /></td>
                    <td>{steps}</td>
                    <td>
                      <div className="kx-table__actions">
                        <button
                          type="button"
                          className={`kx-iconbtn ${isKataFavorite(item.Kata_ID) ? 'is-active' : ''}`}
                          onClick={() => toggleFavorite('kata', item.Kata_ID)}
                          aria-label="Избранное"
                        >
                          <Heart size={14} fill={isKataFavorite(item.Kata_ID) ? '#c93b32' : 'none'} />
                        </button>
                        {item.Video_URL && (
                          <button
                            type="button"
                            className="kx-iconbtn"
                            title="Видео JKS"
                            onClick={() => setActiveVideo({
                              url: item.Video_URL,
                              title: item.Title,
                              subtitle: `${meta.kanji} · Мастера JKS`,
                            })}
                          >
                            <Play size={13} />
                          </button>
                        )}
                        <Link to={`/kata/${item.Kata_ID}`} className="btn btn-primary btn-sm">
                          Открыть <span aria-hidden="true">→</span>
                        </Link>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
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
