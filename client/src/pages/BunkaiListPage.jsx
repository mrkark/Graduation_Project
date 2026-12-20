import { useEffect, useState, useMemo, useRef } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { listBunkai } from '../api/bunkai';
import { listKata } from '../api/kata';
import { useFavoritesStore } from '../store/favoritesStore';
import VideoModal from '../components/VideoModal';
import { HankoSeal, ShotokanTiger, SearchIcon } from '../components/ui/JapaneseDecor';
import { Heart, Video, X, Swords } from 'lucide-react';
import { useMediaQuery } from '../utils/useMediaQuery';
import './bunkai/modules/bunkaiArchive.css';

const DIFFICULTY_MAP = {
  beginner: 'Базовый · кю',
  intermediate: 'Сэнтэй · средний',
  advanced: 'Продвинутый',
  master: 'Мастерский · дан',
};

const DIFFICULTY_TITLES = {
  beginner: 'Базовый уровень · Кю',
  intermediate: 'Сэнтэй · главные формы',
  advanced: 'Продвинутый уровень',
  master: 'Мастерский уровень · Дан',
};

const DIFFICULTY_ORDER = ['beginner', 'intermediate', 'advanced', 'master'];

function getBunkaiDifficulty(b) {
  const t = (b.Kata_Title || b.Title || '').toLowerCase();
  if (t.includes('heian') || t.includes('хэйан')) return 'beginner';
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
    return 'master';
  }
  return 'intermediate';
}

function isStandardBunkai(b) {
  const authorName = (b.Author?.Username || b.Author?.Display_Name || '').toLowerCase();
  return !b.Author || authorName === 'admin' || authorName.includes('мастер') || !b.Author?.Display_Name;
}

const BUNKAI_KATA_IMAGE_MAP = [
  ['heian shodan', 'kata_heian_shodan.jpg'],
  ['heian nidan', 'kata_heian_nidan.jpg'],
  ['heian sandan', 'kata_heian_sandan.jpg'],
  ['heian yondan', 'kata_heian_yondan.jpg'],
  ['heian godan', 'kata_heian_godan.jpg'],
  ['tekki shodan', 'kata_tekki_shodan.jpg'],
  ['tekki nidan', 'kata_tekki_nidan.jpg'],
  ['tekki sandan', 'kata_tekki_sandan.jpg'],
  ['bassai dai', 'kata_bassai_dai.jpg'],
  ['bassai sho', 'kata_bassai_sho.jpg'],
  ['kanku dai', 'kata_kanku_dai.jpg'],
  ['kanku sho', 'kata_kanku_sho.jpg'],
  ['jion', 'kata_jion.jpg'],
  ['ji\'in', 'kata_jiin.jpg'],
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
  ['gojushiho dai', 'kata_gojushiho_dai.jpg'],
  ['gojushiho sho', 'kata_gojushiho_sho.jpg'],
  ['chinte', 'kata_chinte.jpg'],
];

function getBunkaiThumbnail(b) {
  const raw = b?.Thumbnail_URL;
  if (raw) {
    if (raw.startsWith('http') || raw.startsWith('data:')) return raw;
    if (raw.startsWith('/uploads/thumbnails/')) {
      return `/images/kata/${raw.slice('/uploads/thumbnails/'.length)}`;
    }
    return raw.startsWith('/') ? raw : `/${raw}`;
  }
  const t = `${b?.Kata?.Title || ''} ${b?.Kata_Title || ''} ${b?.Title || ''}`.toLowerCase();
  for (const [key, file] of BUNKAI_KATA_IMAGE_MAP) {
    if (t.includes(key)) return `/images/kata/${file}`;
  }
  return '/assets/budo/bunkai_combat.jpg';
}

function isTestScenario(b) {
  return String(b?.Title || '').trim().toLowerCase() === 'тест';
}

export default function BunkaiListPage() {
  const navigate = useNavigate();
  const isCompact = useMediaQuery('(max-width: 960px)');
  const [params, setParams] = useSearchParams();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [activeVideo, setActiveVideo] = useState(null);
  const [selectedDifficulty, setSelectedDifficulty] = useState('all');
  const [selectedKataId, setSelectedKataId] = useState(params.get('kataId') || 'all');
  const [selectedBunkaiId, setSelectedBunkaiId] = useState(null);
  const [kataList, setKataList] = useState([]);
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const searchBoxRef = useRef(null);

  useEffect(() => {
    listKata({ pageSize: 50 })
      .then((res) => { if (res && res.data) setKataList(res.data); })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const kId = params.get('kataId');
    if (kId && kId !== selectedKataId) setSelectedKataId(kId);
    else if (!kId && selectedKataId !== 'all') setSelectedKataId('all');
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
        if (id && title && !map.has(id)) map.set(id, { id, title });
      });
    }
    return Array.from(map.values()).sort((a, b) => Number(a.id) - Number(b.id));
  }, [kataList, items]);

  const { bunkaiFavorites, isBunkaiFavorite, toggle: toggleFavorite, fetchFavorites, loaded: favsLoaded } = useFavoritesStore();

  useEffect(() => {
    if (!favsLoaded) fetchFavorites();
  }, [favsLoaded, fetchFavorites]);

  const search = params.get('search') || '';
  const sort = params.get('sort') || 'newest';

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    listBunkai({ sort, page: 1, pageSize: 100 })
      .then((res) => {
        if (cancelled) return;
        setItems((res.data || []).filter((b) => !isTestScenario(b)));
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

  const suggestions = useMemo(() => {
    const q = (search || '').trim().toLowerCase();
    if (!q || q.length < 2) return [];
    return items.filter((b) => (b.Title || '').toLowerCase().includes(q)).slice(0, 6);
  }, [items, search]);

  function handleSelectSuggestion(bunkai) {
    updateParam('search', bunkai.Title);
    setShowSuggestions(false);
  }

  const filteredItems = useMemo(() => {
    const q = (search || '').trim().toLowerCase();
    return items.filter((b) => {
      if (onlyFavorites && !bunkaiFavorites.includes(Number(b.Bunkai_ID))) return false;
      if (selectedDifficulty !== 'all' && getBunkaiDifficulty(b) !== selectedDifficulty) return false;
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
    if (!activeBunkai) return { tori: 'Атака тори', uke: 'Защита и контратака укэ', phases: 1 };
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

  const hasFilters = Boolean(search) || onlyFavorites || selectedDifficulty !== 'all' || selectedKataId !== 'all';
  const cleanCanonicalView = !search && !onlyFavorites && selectedDifficulty === 'all' && selectedKataId === 'all';

  const ledgerGroups = useMemo(() => {
    if (!cleanCanonicalView) return [{ key: 'flat', title: null, items: filteredItems }];
    return DIFFICULTY_ORDER
      .map((key) => ({
        key,
        title: DIFFICULTY_TITLES[key],
        items: filteredItems.filter((b) => getBunkaiDifficulty(b) === key),
      }))
      .filter((g) => g.items.length > 0);
  }, [filteredItems, cleanCanonicalView]);

  const resetFilters = () => {
    updateParam('search', '');
    updateParam('kataId', '');
    setSelectedKataId('all');
    setSelectedDifficulty('all');
    setOnlyFavorites(false);
    setShowSuggestions(false);
  };

  const renderRow = (b, idx) => {
    const diffKey = getBunkaiDifficulty(b);
    const isActive = activeBunkai && activeBunkai.Bunkai_ID === b.Bunkai_ID;
    const phaseCount = b.Steps?.length || b.Episodes?.length || 1;
    const kataName = b.Kata?.Title || b.Kata_Title || 'Шотокан';
    const openItem = () => {
      if (isCompact) navigate(`/bunkai/${b.Bunkai_ID}`);
      else setSelectedBunkaiId(b.Bunkai_ID);
    };
    return (
      <div key={b.Bunkai_ID} className="bx-index__item" role="listitem">
        <div
          role="button"
          tabIndex={0}
          className={`bx-row ${isActive ? 'is-active' : ''}`}
          onClick={openItem}
          onMouseEnter={() => { if (!isCompact) setSelectedBunkaiId(b.Bunkai_ID); }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              openItem();
            }
          }}
          title={isCompact ? 'Открыть сценарий' : 'Показать досье слева'}
        >
          <span className="bx-row__no">{String(idx + 1).padStart(2, '0')}</span>
          <span className="bx-row__main">
            <strong className="bx-row__title">{b.Title}</strong>
            <span className="bx-row__sub">
              <span>{kataName}</span>
              <span className="bx-row__dot" aria-hidden="true">·</span>
              <span>{DIFFICULTY_MAP[diffKey]?.split('·')[0]?.trim() || 'Практика'}</span>
              <span className="bx-row__phases"> · {phaseCount > 1 ? `${phaseCount} фаз` : 'Иссоку-итто'}</span>
            </span>
          </span>
          <span className={`bx-row__level bx-row__level--${diffKey}`} aria-hidden="true">
            {diffKey === 'beginner' ? '基' : diffKey === 'master' ? '極' : diffKey === 'advanced' ? '練' : '選'}
          </span>
          <button
            type="button"
            className={`bx-row__fav ${isBunkaiFavorite(b.Bunkai_ID) ? 'is-active' : ''}`}
            onClick={(e) => { e.stopPropagation(); toggleFavorite('bunkai', b.Bunkai_ID); }}
            aria-label={isBunkaiFavorite(b.Bunkai_ID) ? 'Убрать из избранного' : 'В избранное'}
          >
            <Heart size={15} fill={isBunkaiFavorite(b.Bunkai_ID) ? '#c93b32' : 'none'} color={isBunkaiFavorite(b.Bunkai_ID) ? '#FF7A72' : '#8f8273'} />
          </button>
          <span className="bx-row__arrow" aria-hidden="true">→</span>
        </div>
      </div>
    );
  };

  let runningIndex = -1;

  return (
    <div className="container bx-page">
      <header className="bx-head">
        <div className="bx-head__main">
          <span className="bx-label">応用分解 · оё-бункай</span>
          <h1 className="bx-title">Библиотека бункай</h1>
          <p className="bx-sub">
            Боевые досье к формам Шотокан: атака тори, защита и контратака укэ, дистанция
            ма-ай и пошаговые 3D-сцены. Выберите сценарий в реестре — досье раскроется рядом.
          </p>
        </div>
        <div className="bx-head__side">
          <span className="bx-title__kanji" aria-hidden="true">分解</span>
          <div className="bx-head__count">
            <strong>{filteredItems.length}</strong>
            <span>сценариев</span>
          </div>
          <Link to="/bunkai/new" className="btn btn-primary bx-create">
            + Создать бункай
          </Link>
        </div>
      </header>

      <section className="bx-controls" aria-label="Поиск и фильтры бункай">
        <div className="bx-controls__row">
          <div className="bx-search" ref={searchBoxRef}>
            <SearchIcon size={16} color="var(--gold)" />
            <input
              type="text"
              className="bx-search__input"
              value={search}
              onFocus={() => setShowSuggestions(true)}
              onChange={(e) => { updateParam('search', e.target.value); setShowSuggestions(true); }}
              onKeyDown={(e) => { if (e.key === 'Escape') setShowSuggestions(false); }}
              placeholder="Поиск бункай или ката…"
              aria-label="Поиск бункай"
            />
            {search && (
              <button
                type="button"
                className="bx-search__clear"
                onClick={() => { updateParam('search', ''); setShowSuggestions(false); }}
                aria-label="Очистить поиск"
              >
                <X size={14} />
              </button>
            )}
            {showSuggestions && suggestions.length > 0 && (
              <div className="bx-suggest">
                <div className="bx-suggest__head">Подходящие сценарии</div>
                {suggestions.map((b) => (
                  <button
                    key={b.Bunkai_ID}
                    type="button"
                    className="bx-suggest__item"
                    onMouseDown={() => handleSelectSuggestion(b)}
                  >
                    <Swords size={14} />
                    <span>
                      <strong>{b.Title}</strong>
                      <em>{b.Kata?.Title || b.Kata_Title || 'Шотокан'} · {DIFFICULTY_MAP[getBunkaiDifficulty(b)]}</em>
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="bx-controls__selects">
            <label className="bx-select bx-select--kata">
              <span>Форма ката</span>
              <select
                value={selectedKataId}
                onChange={(e) => {
                  setSelectedKataId(e.target.value);
                  updateParam('kataId', e.target.value === 'all' ? '' : e.target.value);
                }}
                aria-label="Фильтр по ката"
              >
                <option value="all">Все формы ката ({items.length})</option>
                {availableKatas.map((k) => (
                  <option key={k.id} value={k.id}>{k.title}</option>
                ))}
              </select>
            </label>
            <label className="bx-select">
              <span>Порядок</span>
              <select value={sort} onChange={(e) => updateParam('sort', e.target.value)} aria-label="Сортировка">
                <option value="newest">Новые сначала</option>
                <option value="oldest">Ранние сначала</option>
                <option value="title">По алфавиту</option>
              </select>
            </label>
          </div>
        </div>

        <div className="bx-controls__bottom">
          <div className="bx-tabs" role="tablist" aria-label="Уровень сложности">
            <button type="button" role="tab" aria-selected={selectedDifficulty === 'all'} className={`bx-tab ${selectedDifficulty === 'all' ? 'is-active' : ''}`} onClick={() => setSelectedDifficulty('all')}>
              Все уровни <span>{items.length}</span>
            </button>
            {DIFFICULTY_ORDER.map((key) => {
              const count = items.filter((b) => getBunkaiDifficulty(b) === key).length;
              if (!count) return null;
              return (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={selectedDifficulty === key}
                  className={`bx-tab ${selectedDifficulty === key ? 'is-active' : ''}`}
                  onClick={() => setSelectedDifficulty(key)}
                >
                  {key === 'beginner' ? 'Кю' : key === 'master' ? 'Дан' : key === 'advanced' ? 'Продвинутый' : 'Сэнтэй'} <span>{count}</span>
                </button>
              );
            })}
            <button
              type="button"
              role="tab"
              aria-selected={onlyFavorites}
              className={`bx-tab bx-tab--fav ${onlyFavorites ? 'is-active' : ''}`}
              onClick={() => setOnlyFavorites((v) => !v)}
            >
              <Heart size={12} fill={onlyFavorites ? '#c93b32' : 'none'} /> Избранное <span>{bunkaiFavorites.length}</span>
            </button>
          </div>
          <div className="bx-found">
            <span>Показано <strong>{filteredItems.length}</strong> из {items.length}</span>
            {hasFilters && (
              <button type="button" className="bx-reset" onClick={resetFilters}><X size={12} /> Сбросить</button>
            )}
          </div>
        </div>
      </section>

      {loading ? (
        <div className="bx-loading" role="status">Загрузка сценариев бункай…</div>
      ) : filteredItems.length === 0 ? (
        <div className="bx-empty">
          <ShotokanTiger size={46} color="var(--gold)" opacity={0.4} />
          <h3>Сценарии не найдены</h3>
          <p>Измените запрос или сбросьте фильтры — в библиотеке останутся все разборы.</p>
          <button type="button" className="btn btn-subtle btn-sm" onClick={resetFilters}>Показать все сценарии</button>
        </div>
      ) : (
        <div className="bx-layout">
          <aside className="bx-dossier-wrap" aria-live="polite">
            {activeBunkai && (
              <article className="bx-dossier">
                <div className="bx-dossier__media">
                  <img
                    key={getBunkaiThumbnail(activeBunkai)}
                    src={getBunkaiThumbnail(activeBunkai)}
                    alt={`${activeBunkai.Title} — сцена бункай`}
                    onError={(e) => {
                      const img = e.currentTarget;
                      if (!img.dataset.fallbackApplied) {
                        img.dataset.fallbackApplied = '1';
                        img.src = '/assets/budo/bunkai_combat.jpg';
                      }
                    }}
                  />
                  <div className="bx-dossier__scrim" aria-hidden="true" />
                  <div className="bx-dossier__stamp">
                    <HankoSeal text="分解" size="sm" variant="vermilion" shape="square" />
                  </div>
                  <div className="bx-dossier__roles" aria-hidden="true">
                    <span className="bx-dossier__role bx-dossier__role--tori">Тори · атака</span>
                    <Swords size={13} />
                    <span className="bx-dossier__role bx-dossier__role--uke">Укэ · защита</span>
                  </div>
                </div>

                <div className="bx-dossier__body">
                  <div className="bx-dossier__eyebrow">
                    <span>
                      {isStandardBunkai(activeBunkai)
                        ? 'Канонический разбор'
                        : `Инструктор: ${activeBunkai.Author?.Display_Name || activeBunkai.Author?.Username}`}
                    </span>
                    <span className="bx-dossier__level">{DIFFICULTY_MAP[getBunkaiDifficulty(activeBunkai)]}</span>
                  </div>
                  <h2 className="bx-dossier__title">{activeBunkai.Title}</h2>
                  {(activeBunkai.Kata?.Title || activeBunkai.Kata_Title) && (
                    <div className="bx-dossier__kata">
                      <Swords size={12} />
                      <span>Ката: {activeBunkai.Kata?.Title || activeBunkai.Kata_Title}</span>
                    </div>
                  )}

                  <div className="bx-duel">
                    <div className="bx-duel__side bx-duel__side--tori">
                      <span>Тори · атака</span>
                      <strong>{activeBunkaiSummary.tori}</strong>
                    </div>
                    <div className="bx-duel__vs" aria-hidden="true">×</div>
                    <div className="bx-duel__side bx-duel__side--uke">
                      <span>Укэ · защита</span>
                      <strong>{activeBunkaiSummary.uke}</strong>
                    </div>
                  </div>

                  <div className="bx-dossier__metrics">
                    <span>Дистанция: <strong>{activeBunkaiSummary.phases > 1 ? 'Многофазный бой' : 'Иссоку-итто'}</strong></span>
                    <span>Шагов: <strong>{activeBunkaiSummary.phases}</strong></span>
                  </div>

                  <p className="bx-dossier__desc">
                    {activeBunkai.Description ||
                      'Пошаговый тактический разбор выхода на дистанцию контратаки с выведением противника из равновесия.'}
                  </p>

                  <div className="bx-dossier__actions">
                    <Link to={`/bunkai/${activeBunkai.Bunkai_ID}`} className="btn btn-primary bx-dossier__cta">
                      Запустить 3D-сцену <span aria-hidden="true">→</span>
                    </Link>
                    <div className="bx-dossier__secondary">
                      <button
                        type="button"
                        className={`bx-dossier__link ${isBunkaiFavorite(activeBunkai.Bunkai_ID) ? 'is-active' : ''}`}
                        onClick={() => toggleFavorite('bunkai', activeBunkai.Bunkai_ID)}
                      >
                        <Heart size={13} fill={isBunkaiFavorite(activeBunkai.Bunkai_ID) ? '#c93b32' : 'none'} />
                        {isBunkaiFavorite(activeBunkai.Bunkai_ID) ? 'В избранном' : 'В избранное'}
                      </button>
                      {activeBunkai.Video_URL && (
                        <button
                          type="button"
                          className="bx-dossier__link"
                          onClick={() => setActiveVideo({
                            url: activeBunkai.Video_URL,
                            title: activeBunkai.Title,
                            subtitle: 'Оё-Бункай · мастера JKS',
                          })}
                        >
                          <Video size={13} /> Видео JKS
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            )}
          </aside>

          <div className="bx-ledger" role="list" aria-label="Реестр сценариев бункай">
            {ledgerGroups.map((group) => (
              <div key={group.key} className="bx-ledger__group">
                {group.title && (
                  <div className="bx-group">
                    <span className="bx-group__kanji" aria-hidden="true">{group.key === 'beginner' ? '基' : group.key === 'master' ? '極' : '選'}</span>
                    <span>{group.title}</span>
                    <i>{group.items.length}</i>
                  </div>
                )}
                {group.items.map((b) => {
                  runningIndex += 1;
                  return renderRow(b, runningIndex);
                })}
              </div>
            ))}
          </div>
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
