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
import { Heart, Star, Video, X, Layers, BookOpen, Play } from 'lucide-react';
import LazySection from '../components/ui/LazySection';
import './KataListPage.css';

// Каллиграфическая роспись для 26 канонических ката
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
  'bassai-sho': '披塞小',
  'kanku-dai': '観空大',
  'kanku-sho': '観空小',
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
  'gojushiho-sho': '五十四歩小',
  'chinte': '珍手',
};

// Канонические павильоны Шотокан
const CANON_PAVILIONS = [
  {
    id: 'heian',
    title: 'Ступень Хэйан · Базовые Формы Спокойствия',
    kanji: '平安 · 9–4 Кю',
    seal: '平',
    badgeText: '5 Базовых Ката',
    description: 'Основа каратэдо мастера Гитина Фунакоси: постановка равновесия, базовые блоки и удары. 5 ступеней от белого до красного пояса.',
    matcher: (item) => {
      const t = (item.Title || '').toLowerCase();
      return t.includes('heian') || t.includes('хэйан');
    },
  },
  {
    id: 'sentei',
    title: '4 Главных Ката (Сэнтэй-Ката)',
    kanji: '選定形 · 3–1 Кю / 1 Дан',
    seal: '選',
    badgeText: '4 Главных Ката',
    description: 'Обязательные классические формы канона Шотокан: Бассай-дай («Взятие крепости»), Дзион, Эмпи, Канку-дай («Взгляд в небеса»).',
    matcher: (item) => {
      const t = (item.Title || '').toLowerCase();
      return (
        (t.includes('bassai') && (t.includes('dai') || t.includes('дай'))) ||
        (t.includes('kanku') && (t.includes('dai') || t.includes('дай'))) ||
        t.includes('jion') ||
        t.includes('дзион') ||
        t.includes('джион') ||
        t.includes('empi') ||
        t.includes('эмпи')
      );
    },
  },
  {
    id: 'yudansha',
    title: 'Высшие Мастерские Формы (Юданся · Даны)',
    kanji: '有段者 · 1–5 Даны',
    seal: '極',
    badgeText: '21 Высшее Ката',
    description: 'Все 21 высшие формы канона Шотокан (все ката кроме Хэйан 1–5): Тэкки, Бассай-дай, Канку-дай, Дзион, Эмпи, Хангэцу, Ганкаку, Сочин, Нидзюсихо, Унсу и другие.',
    matcher: (item) => {
      const t = (item.Title || '').toLowerCase();
      return !t.includes('heian') && !t.includes('хэйан');
    },
    // В сводном режиме "Все 26 Ката" отображает остальные высшие формы без дублирования 4 главных
    sectionMatcher: (item) => {
      const t = (item.Title || '').toLowerCase();
      const isHeian = t.includes('heian') || t.includes('хэйан');
      const isSentei =
        (t.includes('bassai') && (t.includes('dai') || t.includes('дай'))) ||
        (t.includes('kanku') && (t.includes('dai') || t.includes('дай'))) ||
        t.includes('jion') ||
        t.includes('дзион') ||
        t.includes('джион') ||
        t.includes('empi') ||
        t.includes('эмпи');
      return !isHeian && !isSentei;
    },
  },
];

// Определение флагманских ката, которые отображаются в увеличенном размере (Bento Hero Cards)
function isHeroKata(item) {
  if (!item) return false;
  const id = Number(item.Kata_ID);
  if ([1, 6, 9, 11, 18, 22].includes(id)) return true;
  const t = (item.Title || '').toLowerCase();
  return (
    t.includes('heian shodan') ||
    t.includes('хэйан шодан') ||
    t.includes('хэйан шодан') ||
    t.includes('tekki shodan') ||
    t.includes('тэкки шодан') ||
    t.includes('bassai-dai') ||
    t.includes('bassai dai') ||
    t.includes('бассай-дай') ||
    t.includes('kanku-dai') ||
    t.includes('kanku dai') ||
    t.includes('канку-дай') ||
    t.includes('unsu') ||
    t.includes('унсу') ||
    t.includes('gankaku') ||
    t.includes('ганкаку')
  );
}

// Получение URL постера ката
function getKataThumbnail(item) {
  if (item?.Thumbnail_URL) {
    const raw = item.Thumbnail_URL;
    if (raw.startsWith('http') || raw.startsWith('data:')) return raw;
    const clean = raw.startsWith('/') ? raw : `/${raw}`;
    return clean;
  }
  const title = (item?.Title || '').toLowerCase();
  const fileKeys = [
    { key: 'shodan', file: 'kata_heian_shodan.jpg' },
    { key: 'nidan', file: 'kata_heian_nidan.jpg' },
    { key: 'sandan', file: 'kata_heian_sandan.jpg' },
    { key: 'yondan', file: 'kata_heian_yondan.jpg' },
    { key: 'godan', file: 'kata_heian_godan.jpg' },
    { key: 'tekki_shodan', file: 'kata_tekki_shodan.jpg' },
    { key: 'tekki_nidan', file: 'kata_tekki_nidan.jpg' },
    { key: 'tekki_sandan', file: 'kata_tekki_sandan.jpg' },
    { key: 'bassai-dai', file: 'kata_bassai_dai.jpg' },
    { key: 'bassai_dai', file: 'kata_bassai_dai.jpg' },
    { key: 'bassai-sho', file: 'kata_bassai_sho.jpg' },
    { key: 'bassai_sho', file: 'kata_bassai_sho.jpg' },
    { key: 'kanku-dai', file: 'kata_kanku_dai.jpg' },
    { key: 'kanku_dai', file: 'kata_kanku_dai.jpg' },
    { key: 'kanku-sho', file: 'kata_kanku_sho.jpg' },
    { key: 'kanku_sho', file: 'kata_kanku_sho.jpg' },
    { key: 'jion', file: 'kata_jion.jpg' },
    { key: 'jiin', file: 'kata_jiin.jpg' },
    { key: 'jitte', file: 'kata_jitte.jpg' },
    { key: 'empi', file: 'kata_empi.jpg' },
    { key: 'hangetsu', file: 'kata_hangetsu.jpg' },
    { key: 'gankaku', file: 'kata_gankaku.jpg' },
    { key: 'sochin', file: 'kata_sochin.jpg' },
    { key: 'nijushiho', file: 'kata_nijushiho.jpg' },
    { key: 'meikyo', file: 'kata_meikyo.jpg' },
    { key: 'unsu', file: 'kata_unsu.jpg' },
    { key: 'wankan', file: 'kata_wankan.jpg' },
    { key: 'gojushiho-dai', file: 'kata_gojushiho_dai.jpg' },
    { key: 'gojushiho-sho', file: 'kata_gojushiho_sho.jpg' },
    { key: 'chinte', file: 'kata_chinte.jpg' },
  ];
  for (const m of fileKeys) {
    if (title.includes(m.key)) {
      return `/uploads/thumbnails/${m.file}`;
    }
  }
  return '/uploads/thumbnails/sensei-preview.jpg';
}

function getKataKanji(item) {
  const t = (item?.Title || '').toLowerCase();
  for (const [k, v] of Object.entries(KATA_KANJI_MAP)) {
    if (t.includes(k)) return v;
  }
  return item?.Title?.match(/[\u4e00-\u9faf]{1,4}/)?.[0] || '型';
}

// Склонение слова "шаг" для правильного русского языка (1 шаг, 2 шага, 5 шагов, 21 шаг, 34 шага)
function formatSteps(count) {
  const c = Number(count) || 0;
  const n = Math.abs(c) % 100;
  const n1 = n % 10;
  if (n > 10 && n < 20) return `${c} шагов`;
  if (n1 > 1 && n1 < 5) return `${c} шага`;
  if (n1 === 1) return `${c} шаг`;
  return `${c} шагов`;
}

export default function KataListPage() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const isAdmin = user?.role === 'admin';
  const [params, setParams] = useSearchParams();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState('atlas'); // 'atlas' | 'table'
  const [selectedId, setSelectedId] = useState(null);
  const [selectedBelt, setSelectedBelt] = useState('all');
  const [selectedPavilion, setSelectedPavilion] = useState('all');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [activeVideo, setActiveVideo] = useState(null);
  const searchBoxRef = useRef(null);

  // Избранные ката (Задача 8)
  const { kataFavorites, isKataFavorite, toggle: toggleFavorite, fetchFavorites, loaded: favsLoaded } = useFavoritesStore();

  useEffect(() => {
    if (!favsLoaded) fetchFavorites();
  }, [favsLoaded, fetchFavorites]);

  const search = params.get('search') || '';
  const sort = params.get('sort') || 'oldest';

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    // Загружаем полный реестр 26 ката (поиск выполняется мгновенно на клиенте)
    listKata({ sort, page: 1, pageSize: 40 })
      .then((res) => {
        if (cancelled) return;
        const kataList = res.data || [];
        setItems(kataList);
        if (kataList.length > 0 && !selectedId) {
          // Канонически первой ката является Хэйан Шодан (#1)
          const first = kataList.find((k) => Number(k.Kata_ID) === 1) || kataList[0];
          setSelectedId(first.Kata_ID);
        }
      })
      .finally(() => !cancelled && setLoading(false));

    return () => {
      cancelled = true;
    };
  }, [sort]);

  // Закрывать выпадающие подсказки при клике вне поля поиска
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

  // Быстрые фильтры перекрывают поисковый фильтр
  function handleSelectPavilion(pavId) {
    if (search) {
      updateParam('search', '');
    }
    const nextPav = selectedPavilion === pavId ? 'all' : pavId;
    setSelectedPavilion(nextPav);

    // При выборе Избранного сбрасываем пояс, чтобы показать все избранные формы любых рангов
    if (nextPav === 'favorites') {
      setSelectedBelt('all');
      return;
    }

    // Приоритет основного раздела над поясом: сбрасываем пояс, если в павильоне нет такого ранга
    if (nextPav !== 'all' && selectedBelt !== 'all') {
      const pav = CANON_PAVILIONS.find((p) => p.id === nextPav);
      const hasBelt = items.some((item) => pav?.matcher(item) && getKataBeltInfo(item).id === selectedBelt);
      if (!hasBelt) {
        setSelectedBelt('all');
      }
    }
  }

  function handleSelectBelt(beltId) {
    if (search) {
      updateParam('search', '');
    }
    const nextBelt = selectedBelt === beltId ? 'all' : beltId;
    setSelectedBelt(nextBelt);

    // Если был выбран раздел (кроме избранного), проверяем наличие пояса
    if (nextBelt !== 'all' && selectedPavilion !== 'all' && selectedPavilion !== 'favorites') {
      const pav = CANON_PAVILIONS.find((p) => p.id === selectedPavilion);
      const hasBelt = items.some((item) => pav?.matcher(item) && getKataBeltInfo(item).id === nextBelt);
      if (!hasBelt) {
        setSelectedPavilion('all');
      }
    }
  }

  function handleSearchChange(val) {
    updateParam('search', val);
    if (val.trim()) {
      // Поисковый фильтр становится главным: сбрасываем павильоны и пояса для глобального поиска
      setSelectedPavilion('all');
      setSelectedBelt('all');
      setShowSuggestions(true);
    } else {
      setShowSuggestions(false);
    }
  }

  // Клиентская сортировка для идеального канонического порядка ката
  const sortedItems = useMemo(() => {
    const list = [...items];
    if (sort === 'oldest') {
      return list.sort((a, b) => (Number(a.Kata_ID) || 0) - (Number(b.Kata_ID) || 0));
    } else if (sort === 'newest') {
      return list.sort((a, b) => (Number(b.Kata_ID) || 0) - (Number(a.Kata_ID) || 0));
    } else if (sort === 'title') {
      return list.sort((a, b) => (a.Title || '').localeCompare(b.Title || ''));
    }
    return list.sort((a, b) => (Number(a.Kata_ID) || 0) - (Number(b.Kata_ID) || 0));
  }, [items, sort]);

  // Задача 2: Динамические подсказки в строке поиска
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

  // Фильтрация ката с учетом приоритетов:
  // Главным является поисковый фильтр (при вводе запроса в поиск),
  // но быстрые фильтры (павильоны / избранное / пояса) перекрывают поиск при клике
  const filteredItems = useMemo(() => {
    const rawQ = (search || '').trim().toLowerCase();
    const normalizedQ = rawQ.replace(/[-–—]/g, ' ');
    const searchWords = normalizedQ.split(/\s+/).filter(Boolean);

    // 1. Поисковый фильтр (главный, если пользователь ввёл запрос)
    if (searchWords.length > 0) {
      // Строгий приоритет поиска по названию ката и кандзи
      const titleMatches = sortedItems.filter((item) => {
        const titleNorm = (item.Title || '').toLowerCase().replace(/[-–—]/g, ' ');
        const kanji = (getKataKanji(item) || '').toLowerCase();
        return searchWords.every((word) => titleNorm.includes(word) || kanji.includes(word));
      });

      let baseList = titleMatches.length > 0 ? titleMatches : sortedItems.filter((item) => {
        const titleNorm = (item.Title || '').toLowerCase().replace(/[-–—]/g, ' ');
        const descNorm = (item.Description || '').toLowerCase().replace(/[-–—]/g, ' ');
        const kanji = (getKataKanji(item) || '').toLowerCase();
        return searchWords.every(
          (word) => titleNorm.includes(word) || descNorm.includes(word) || kanji.includes(word)
        );
      });

      if (selectedBelt !== 'all') {
        const withBelt = baseList.filter((item) => getKataBeltInfo(item).id === selectedBelt);
        if (withBelt.length > 0) baseList = withBelt;
      }
      return baseList;
    }

    // 2. Быстрые фильтры (Павильон или Избранное)
    let list = sortedItems;
    if (selectedPavilion === 'favorites') {
      list = sortedItems.filter((item) => kataFavorites.includes(Number(item.Kata_ID)));
    } else if (selectedPavilion !== 'all') {
      const pav = CANON_PAVILIONS.find((p) => p.id === selectedPavilion);
      if (pav) {
        list = sortedItems.filter(pav.matcher);
      }
    }

    // Фильтрация по поясу внутри раздела
    if (selectedBelt !== 'all') {
      const beltMatches = list.filter((item) => getKataBeltInfo(item).id === selectedBelt);
      if (beltMatches.length > 0) {
        return beltMatches;
      }
    }

    return list;
  }, [sortedItems, selectedBelt, selectedPavilion, search, kataFavorites]);

  // Активная выбранная ката для блока Spotlight
  const activeKata = useMemo(() => {
    if (!filteredItems.length) return null;
    return filteredItems.find((k) => k.Kata_ID === selectedId) || filteredItems[0];
  }, [filteredItems, selectedId]);

  // Группировка ката по точной градации поясов с учетом активного павильона
  const groupedKataByBelt = useMemo(() => {
    const groups = {
      white: [],
      yellow: [],
      green: [],
      blue: [],
      red: [],
      brown: [],
      black: [],
    };
    items.forEach((item) => {
      const belt = getKataBeltInfo(item);
      if (groups[belt.id]) {
        groups[belt.id].push(item);
      } else {
        groups.black.push(item);
      }
    });
    return groups;
  }, [items]);

  const quickSearchTags = ['Хэйан Шодан', 'Бассай Дай', 'Канку Дай', 'Эмпи', 'Унсу'];

  return (
    <div className="container kata-atlas">
      {/* 1. ЭДИЦИОННЫЙ ЗАГОЛОВОК ДОДЗЁ */}
      <header className="atlas-header">
        <div className="atlas-header__brand-block">
          <div className="atlas-header__eyebrow-row">
            <span className="atlas-header__eyebrow">Шотокан Каратэдо · Традиционный канон (型)</span>
            <HankoSeal text="型" size="sm" variant="vermilion" shape="square" />
          </div>
          <div className="atlas-header__title-row">
            <ShotokanTiger size={38} color="var(--gold)" className="atlas-header__tiger" />
            <h1 className="atlas-header__title">Атлас 26 Ката</h1>
          </div>
          <p className="atlas-header__subtitle">
            Интерактивный свод канонических форм мастера Гитина Фунакоси: биомеханика, пошаговая геометрия и 3D-разбор.
          </p>
        </div>

        <div className="atlas-header__controls">
          <div className="atlas-view-toggle">
            <button
              type="button"
              className={`atlas-view-toggle__btn ${viewMode === 'atlas' ? 'active' : ''}`}
              onClick={() => setViewMode('atlas')}
            >
              Динамический атлас
            </button>
            <button
              type="button"
              className={`atlas-view-toggle__btn ${viewMode === 'table' ? 'active' : ''}`}
              onClick={() => setViewMode('table')}
            >
              Сводный реестр
            </button>
          </div>

          {isAdmin && (
            <Link to="/kata/create" className="btn btn-primary">
              <span>+ Создать форму</span>
              <HankoSeal text="新" size="sm" variant="vermilion" shape="square" />
            </Link>
          )}
        </div>
      </header>

      {/* 2. ПАНЕЛЬ ПОИСКА И СОРТИРОВКИ С АУТЕНТИЧНЫМ ДИЗАЙНОМ */}
      <div className="atlas-search-section">
        <div className="atlas-search-strip">
          <div className="atlas-search-box" ref={searchBoxRef}>
            <div className="atlas-search-icon-badge">
              <SearchIcon size={19} color="#d4a24c" className="atlas-search-icon" />
            </div>
            <input
              type="text"
              className="atlas-search-input"
              value={search}
              style={{ paddingLeft: '3.8rem' }}
              onFocus={() => setShowSuggestions(true)}
              onChange={(e) => handleSearchChange(e.target.value)}
              placeholder="Поиск по названию ката (Хэйан, Бассай-дай, Канку-дай, Эмпи, Унсу)…"
            />
            {search && (
              <button
                type="button"
                className="atlas-search-clear-btn"
                onClick={() => {
                  updateParam('search', '');
                  setShowSuggestions(false);
                }}
                title="Очистить поиск"
                style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
              >
                <X size={14} />
              </button>
            )}

            {/* Задача 2: Выпадающие динамические подсказки */}
            {showSuggestions && suggestions.length > 0 && (
              <div className="atlas-search-suggestions">
                <div className="atlas-search-suggestions-header">
                  Рекомендуемые формы ({suggestions.length}):
                </div>
                {suggestions.map((k) => (
                  <div
                    key={k.Kata_ID}
                    className="atlas-suggestion-item"
                    onMouseDown={() => handleSelectSuggestion(k)}
                  >
                    <span className="atlas-suggestion-icon"><BookOpen size={14} /></span>
                    <div className="atlas-suggestion-text">
                      <span className="atlas-suggestion-title">{k.Title}</span>
                      <span className="atlas-suggestion-meta">
                        {getKataBeltInfo(k).kyu} · {getKataBeltInfo(k).name} · {getKataKanji(k)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="atlas-search-meta-group">
            <span className="atlas-found-badge">
              Найдено: <strong>{filteredItems.length}</strong> ката
            </span>

            <select
              className="atlas-sort-select"
              value={sort}
              onChange={(e) => updateParam('sort', e.target.value)}
            >
              <option value="oldest">Традиционный порядок</option>
              <option value="newest">Сначала новые добавления</option>
              <option value="title">По алфавиту (А–Я)</option>
            </select>
          </div>
        </div>

        {/* Быстрые теги подсказок */}
        <div className="atlas-quick-tags">
          <span className="quick-tags-label">Быстрый выбор:</span>
          {quickSearchTags.map((tag) => {
            const normSearch = search.toLowerCase().replace(/[-–—]/g, ' ').trim();
            const normTag = tag.toLowerCase().replace(/[-–—]/g, ' ').trim();
            const isActive = normSearch === normTag;
            return (
              <button
                key={tag}
                type="button"
                className={`quick-tag-chip ${isActive ? 'active' : ''}`}
                onClick={() => {
                  setSelectedPavilion('all');
                  setSelectedBelt('all');
                  updateParam('search', isActive ? '' : tag);
                }}
              >
                {tag}
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. ПАНЕЛЬ ГРАДАЦИИ ПОЯСОВ (КЮ И ДАНЫ) */}
      <div className="atlas-belt-strip" role="tablist" aria-label="Фильтрация по рангам поясов" style={{ marginBottom: '1.25rem' }}>
        <button
          type="button"
          className={`atlas-belt-pill ${selectedBelt === 'all' ? 'active' : ''}`}
          onClick={() => handleSelectBelt('all')}
        >
          <span>Все {items.length} ката</span>
        </button>
        {BELT_GRADATION.map((b) => {
          const count = groupedKataByBelt[b.id]?.length || 0;
          return (
            <button
              key={b.id}
              type="button"
              className={`atlas-belt-pill atlas-belt-pill--${b.id} ${selectedBelt === b.id ? 'active' : ''}`}
              onClick={() => handleSelectBelt(b.id)}
            >
              <span className="atlas-belt-dot" style={{ backgroundColor: b.colorHex, borderColor: b.borderColor }} />
              <span className="atlas-belt-kyu">{b.kyu}</span>
              <span className="atlas-belt-name">{b.name}</span>
              <span className="atlas-belt-count">({count})</span>
            </button>
          );
        })}
      </div>

      {loading ? (
        <p className="loading">Загрузка атласа ката…</p>
      ) : filteredItems.length === 0 && selectedPavilion !== 'favorites' ? (
        <div className="empty-state-box">
          <ShotokanTiger size={56} color="var(--gold-soft)" opacity={0.35} />
          <h3>Ката не найдены</h3>
          <p>Попробуйте изменить поисковый запрос или сбросить фильтры поясов.</p>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => {
              updateParam('search', '');
              setSelectedBelt('all');
              setSelectedPavilion('all');
            }}
          >
            Сбросить все фильтры
          </button>
        </div>
      ) : viewMode === 'atlas' ? (
        /* 4. СТИЛЬ 2 «БУДО-ДЗЁ» — 2-КОЛОНОЧНЫЙ ВЕРСТАК (СПОТЛАЙТ + РЕЕСТР КАТА) */
        <div className="atlas-workbench">
          {/* ЛЕВАЯ КОЛОНКА: ИЗБРАННАЯ КАТА В ФОКУСЕ */}
          {activeKata ? (
            <aside className="atlas-spotlight">
              <div className="atlas-spotlight__eyebrow">
                <div className="atlas-spotlight__eyebrow-left">
                  <BeltBadge belt={getKataBeltInfo(activeKata)} size="sm" />
                  <span className="atlas-spotlight__badge-kanji">
                    {getKataKanji(activeKata)} · {formatSteps(activeKata.Steps?.length || (activeKata.Difficulty === 'beginner' ? 21 : 34))}
                  </span>
                </div>
                <HankoSeal
                  text={getKataKanji(activeKata).slice(0, 2)}
                  size="sm"
                  variant="vermilion"
                  shape="square"
                />
              </div>

              <div>
                <h2 className="atlas-spotlight__title">{activeKata.Title}</h2>
                <div className="atlas-spotlight__subtitle-meta">
                  {activeKata.Style || 'Шотокан Каратэдо'} · 3D-разбор с моделью додзё
                </div>
              </div>

              <div className="atlas-spotlight__visual">
                <img
                  src={getKataThumbnail(activeKata)}
                  alt={activeKata.Title}
                  className="atlas-spotlight__img"
                  loading="eager"
                  fetchpriority="high"
                  decoding="async"
                />
                <button
                  type="button"
                  className={`atlas-spotlight__fav-btn ${isKataFavorite(activeKata.Kata_ID) ? 'active' : ''}`}
                  onClick={() => toggleFavorite('kata', activeKata.Kata_ID)}
                  title={isKataFavorite(activeKata.Kata_ID) ? 'Удалить из избранного' : 'Добавить в избранное'}
                  aria-label="Избранное"
                >
                  {isKataFavorite(activeKata.Kata_ID) ? (
                    <Heart size={16} fill="#ef4444" color="#ef4444" />
                  ) : (
                    <Heart size={16} color="#efe6d5" strokeWidth={2} />
                  )}
                </button>
                <span className="atlas-spotlight__visual-caption">
                  3D Аватар · Биомеханика и эмбусэн
                </span>
              </div>

              <p className="atlas-spotlight__desc">
                {activeKata.Description ||
                  'Каноническая форма Шотокан с выверенной биомеханикой перемещений и концентрацией силы кимэ.'}
              </p>

              <div className="atlas-spotlight__stats">
                <div className="atlas-spotlight__stat-item">
                  <span className="atlas-spotlight__stat-val">
                    {activeKata.Steps?.length || (activeKata.Difficulty === 'beginner' ? 21 : 34)}
                  </span>
                  <span className="atlas-spotlight__stat-lbl">Движений</span>
                </div>
                <div className="atlas-spotlight__stat-item">
                  <span className="atlas-spotlight__stat-val">
                    {activeKata.Style || 'Шотокан'}
                  </span>
                  <span className="atlas-spotlight__stat-lbl">Традиция</span>
                </div>
                <div className="atlas-spotlight__stat-item">
                  <span className="atlas-spotlight__stat-val">3D</span>
                  <span className="atlas-spotlight__stat-lbl">Пошагово</span>
                </div>
              </div>

              <div className="atlas-spotlight__actions">
                <Link
                  to={`/kata/${activeKata.Kata_ID}`}
                  className="btn btn-primary atlas-spotlight__launch"
                >
                  <span>Запустить 3D-разбор</span>
                  <span>→</span>
                </Link>

                <div className="atlas-spotlight__secondary">
                  <Link
                    to={`/bunkai?search=${encodeURIComponent(activeKata.Title?.split(' ')[0] || '')}`}
                    className="btn btn-secondary btn-sm"
                  >
                    Бункай ката
                  </Link>
                  <button
                    type="button"
                    className={`btn btn-sm ${isKataFavorite(activeKata.Kata_ID) ? 'btn-primary' : 'btn-subtle'}`}
                    onClick={() => toggleFavorite('kata', activeKata.Kata_ID)}
                  >
                    {isKataFavorite(activeKata.Kata_ID) ? (
                      <><Heart size={14} fill="#ef4444" color="#ef4444" /> В избранном</>
                    ) : (
                      <><Heart size={14} /> В избранное</>
                    )}
                  </button>
                  {activeKata.Video_URL && (
                    <button
                      type="button"
                      className="btn btn-subtle btn-sm"
                      onClick={() =>
                        setActiveVideo({
                          url: activeKata.Video_URL,
                          title: activeKata.Title,
                          subtitle: `${getKataKanji(activeKata)} · Мастера JKS / Масао Кагава`,
                        })
                      }
                    >
                      <Play size={12} fill="currentColor" /> Видео JKS
                    </button>
                  )}
                </div>
              </div>
            </aside>
          ) : (
            <aside className="atlas-spotlight">
              <div className="empty-state-box">
                <Heart size={32} color="var(--gold)" />
                <h3>Нет выбранной ката</h3>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.84rem' }}>
                  Сбросьте фильтр или выберите раздел справа.
                </p>
              </div>
            </aside>
          )}

          {/* ПРАВАЯ КОЛОНКА: ПАВИЛЬОНЫ + 2-КОЛОНОЧНАЯ СЕТКА КЕДРОВЫХ ЯЧЕЕК */}
          <div className="atlas-ledger-col">
            <div className="atlas-pavilion-tabs">
              <button
                type="button"
                className={`pavilion-tab ${selectedPavilion === 'all' ? 'active' : ''}`}
                onClick={() => handleSelectPavilion('all')}
              >
                <span className="tab-title">Все ката</span>
                <span className="tab-count">({items.length})</span>
              </button>
              {CANON_PAVILIONS.map((pav) => {
                const count = items.filter(pav.matcher).length;
                return (
                  <button
                    key={pav.id}
                    type="button"
                    className={`pavilion-tab ${selectedPavilion === pav.id ? 'active' : ''}`}
                    onClick={() => handleSelectPavilion(pav.id)}
                  >
                    <span className="tab-seal">{pav.seal}</span>
                    <span className="tab-title">{pav.badgeText}</span>
                    <span className="tab-count">({count})</span>
                  </button>
                );
              })}
              <button
                type="button"
                className={`pavilion-tab ${selectedPavilion === 'favorites' ? 'active' : ''}`}
                onClick={() => handleSelectPavilion('favorites')}
                title="Только избранные ката"
              >
                <Heart size={13} fill="#ef4444" color="#ef4444" />
                <span className="tab-title">Избранное</span>
                <span className="tab-count">({kataFavorites.length})</span>
              </button>
            </div>

            {filteredItems.length === 0 ? (
              <div className="empty-state-box">
                <Heart size={36} color="var(--gold-soft)" />
                <h3>В избранном пока нет ката</h3>
                <p style={{ color: 'var(--text-muted)' }}>
                  Нажмите на сердечко на любой плитке каталога, чтобы добавить форму в избранное.
                </p>
                <button
                  type="button"
                  className="btn btn-subtle btn-sm"
                  onClick={() => handleSelectPavilion('all')}
                >
                  Показать все ката
                </button>
              </div>
            ) : (
              <div className="atlas-ledger-grid">
                {filteredItems.map((item, idx) => {
                  const isSelected = item.Kata_ID === activeKata?.Kata_ID;
                  const kanji = getKataKanji(item);
                  const belt = getKataBeltInfo(item);
                  const stepsCount = item.Steps?.length || (belt.id === 'white' ? 21 : 34);

                  return (
                    <div
                      key={item.Kata_ID}
                      className={`atlas-tile ${isSelected ? 'active' : ''}`}
                      onClick={() => setSelectedId(item.Kata_ID)}
                      onDoubleClick={() => navigate(`/kata/${item.Kata_ID}`)}
                      role="button"
                      tabIndex={0}
                      title="Нажмите для обзора слева или «Открыть 3D →» для перехода в 3D-додзё"
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') navigate(`/kata/${item.Kata_ID}`);
                        else if (e.key === ' ') {
                          e.preventDefault();
                          setSelectedId(item.Kata_ID);
                        }
                      }}
                    >
                      <div className="atlas-tile__media">
                        <img
                          src={getKataThumbnail(item)}
                          alt={item.Title}
                          className="atlas-tile__img"
                          loading="lazy"
                          decoding="async"
                        />
                        <div className="atlas-tile__media-overlay" />
                        <button
                          type="button"
                          className={`atlas-tile__fav-btn ${isKataFavorite(item.Kata_ID) ? 'active' : ''}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleFavorite('kata', item.Kata_ID);
                          }}
                          title={isKataFavorite(item.Kata_ID) ? 'Удалить из избранного' : 'В избранное'}
                          aria-label="Избранное"
                        >
                          {isKataFavorite(item.Kata_ID) ? (
                            <Heart size={15} fill="#ef4444" color="#ef4444" />
                          ) : (
                            <Heart size={15} color="#efe6d5" strokeWidth={2} />
                          )}
                        </button>
                        <div
                          className="atlas-tile__belt-ribbon"
                          style={{ backgroundColor: belt.colorHex }}
                        />
                      </div>

                      <div className="atlas-tile__content">
                        <div>
                          <div className="atlas-tile__top">
                            <span className="atlas-tile__num-kyu">
                              #{String(idx + 1).padStart(2, '0')} · {belt.kyu}
                            </span>
                            <span className="atlas-tile__kanji">{kanji}</span>
                          </div>

                          <h4 className="atlas-tile__title">{item.Title}</h4>
                        </div>

                        <div className="atlas-tile__footer">
                          <span className="atlas-tile__meta">
                            {formatSteps(stepsCount)} · {belt.name}
                          </span>
                          <Link
                            to={`/kata/${item.Kata_ID}`}
                            className="atlas-tile__open"
                            onClick={(e) => e.stopPropagation()}
                          >
                            Открыть 3D →
                          </Link>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* 7. СВОДНЫЙ ТАБЛИЧНЫЙ РЕЕСТР */
        <div className="atlas-table-wrap">
          <table className="atlas-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Превью</th>
                <th>Название Ката</th>
                <th>Ступень / Пояс</th>
                <th>Стиль</th>
                <th>Движений</th>
                <th>Действие</th>
              </tr>
            </thead>
            <tbody>
              {filteredItems.map((item, idx) => (
                <tr key={item.Kata_ID}>
                  <td>{String(idx + 1).padStart(2, '0')}</td>
                  <td>
                    <img
                      src={getKataThumbnail(item)}
                      alt={item.Title}
                      className="atlas-table__thumb"
                      loading="lazy"
                      decoding="async"
                    />
                  </td>
                  <td>
                    <Link to={`/kata/${item.Kata_ID}`} className="atlas-table__title">
                      {item.Title}
                    </Link>
                    <span className="atlas-table__kanji-sub">{getKataKanji(item)}</span>
                  </td>
                  <td>
                    <BeltBadge belt={getKataBeltInfo(item)} size="sm" />
                  </td>
                  <td>{item.Style || 'Шотокан'}</td>
                  <td>{item.Steps?.length || (item.Difficulty === 'beginner' ? 21 : 34)}</td>
                  <td className="atlas-table__actions-cell">
                    <div className="atlas-table-actions">
                      <button
                        type="button"
                        className={`btn btn-subtle btn-sm btn-fav ${isKataFavorite(item.Kata_ID) ? 'active' : ''}`}
                        onClick={() => toggleFavorite('kata', item.Kata_ID)}
                        title={isKataFavorite(item.Kata_ID) ? 'Удалить из избранного' : 'В избранное'}
                      >
                        {isKataFavorite(item.Kata_ID) ? (
                          <Heart size={14} fill="#ef4444" color="#ef4444" />
                        ) : (
                          <Heart size={14} color="#f3f4f6" strokeWidth={2} />
                        )}
                      </button>
                      {item.Video_URL && (
                        <button
                          type="button"
                          className="btn btn-subtle btn-sm btn-video"
                          onClick={() =>
                            setActiveVideo({
                              url: item.Video_URL,
                              title: item.Title,
                              subtitle: `${getKataKanji(item)} · Мастера JKS (Japan Karate Shoto Federation) / Масао Кагава`,
                            })
                          }
                          title="Смотреть эталонное видео мастеров JKS"
                        >
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                            <Play size={12} fill="currentColor" /> Видео
                          </span>
                        </button>
                      )}
                      <Link
                        to={`/kata/${item.Kata_ID}`}
                        className="btn btn-primary btn-sm btn-view-3d"
                      >
                        <span>Открыть 3D →</span>
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Модальное окно просмотра канонического видео */}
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
