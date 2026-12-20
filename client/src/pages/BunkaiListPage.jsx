import { useEffect, useState, useMemo, useRef } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { listBunkai } from '../api/bunkai';
import { listKata } from '../api/kata';
import { useFavoritesStore } from '../store/favoritesStore';
import VideoModal from '../components/VideoModal';
import { HankoSeal, SearchIcon } from '../components/ui/JapaneseDecor';
import { Heart, Video, X, Swords, ChevronLeft, ChevronRight, ArrowRight } from 'lucide-react';
import './bunkai/modules/bunkaiCinema.css';

const DIFFICULTY_MAP = {
  beginner: 'Базовый',
  intermediate: 'Сэнтэй',
  advanced: 'Продвинутый',
  master: 'Мастерский',
};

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
  ["ji'in", 'kata_jiin.jpg'],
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

function getDuelSummary(b) {
  if (!b) return { tori: 'Атака', uke: 'Защита и контратака', phases: 1 };
  const firstStep = b.Steps?.[0] || b.Episodes?.[0] || null;
  const desc = String(firstStep?.Description || firstStep?.description || '');
  const toriMatch = desc.match(/1\s*\(Тори\):\s*([^\n.]+)/i);
  const ukeMatch = desc.match(/2\s*\(Укэ\):\s*([^\n.]+)/i);
  return {
    tori: toriMatch?.[1]?.trim() || 'Ой-цуки / Маэ-гэри',
    uke: ukeMatch?.[1]?.trim() || 'Сюто-укэ / Контрудар',
    phases: b.Steps?.length || b.Episodes?.length || 1,
  };
}

export default function BunkaiListPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeVideo, setActiveVideo] = useState(null);
  const [selectedDifficulty, setSelectedDifficulty] = useState('all');
  const [selectedKataId, setSelectedKataId] = useState(params.get('kataId') || 'all');
  const [selectedBunkaiId, setSelectedBunkaiId] = useState(null);
  const [kataList, setKataList] = useState([]);
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const searchBoxRef = useRef(null);

  const { bunkaiFavorites, isBunkaiFavorite, toggle: toggleFavorite, fetchFavorites, loaded: favsLoaded } = useFavoritesStore();

  useEffect(() => {
    if (!favsLoaded) fetchFavorites();
  }, [favsLoaded, fetchFavorites]);

  useEffect(() => {
    listKata({ pageSize: 50 })
      .then((res) => { if (res?.data) setKataList(res.data); })
      .catch(() => {});
  }, []);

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

  function updateParam(key, value) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next);
  }

  const availableKatas = useMemo(() => {
    const map = new Map();
    kataList.forEach((k) => {
      const id = String(k.Kata_ID || k.id);
      map.set(id, { id, title: k.Title || k.name || `Ката #${id}` });
    });
    items.forEach((b) => {
      const id = String(b.Kata_ID || b.Kata?.Kata_ID || '');
      const title = b.Kata?.Title || b.Kata_Title;
      if (id && title && !map.has(id)) map.set(id, { id, title });
    });
    return Array.from(map.values()).sort((a, b) => Number(a.id) - Number(b.id));
  }, [kataList, items]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((b) => {
      if (onlyFavorites && !bunkaiFavorites.includes(Number(b.Bunkai_ID))) return false;
      if (selectedDifficulty !== 'all' && getBunkaiDifficulty(b) !== selectedDifficulty) return false;
      if (selectedKataId !== 'all' && String(b.Kata_ID || b.Kata?.Kata_ID || '') !== String(selectedKataId)) return false;
      if (!q) return true;
      return (
        (b.Title || '').toLowerCase().includes(q) ||
        (b.Kata?.Title || b.Kata_Title || '').toLowerCase().includes(q) ||
        (b.Description || '').toLowerCase().includes(q)
      );
    });
  }, [items, search, onlyFavorites, bunkaiFavorites, selectedDifficulty, selectedKataId]);

  const activeIdx = useMemo(() => {
    if (!filteredItems.length) return -1;
    const idx = filteredItems.findIndex((b) => b.Bunkai_ID === selectedBunkaiId);
    return idx >= 0 ? idx : 0;
  }, [filteredItems, selectedBunkaiId]);

  const activeBunkai = activeIdx >= 0 ? filteredItems[activeIdx] : null;
  const activeSummary = useMemo(() => getDuelSummary(activeBunkai), [activeBunkai]);

  const stepFeatured = (delta) => {
    if (!filteredItems.length) return;
    const nextIdx = (activeIdx + delta + filteredItems.length) % filteredItems.length;
    setSelectedBunkaiId(filteredItems[nextIdx].Bunkai_ID);
  };

  return (
    <div className="container bc-page">
      {/* ── Full-Width Cinematic Featured Stage ───────────────────────────── */}
      {loading ? (
        <div className="loading">Загрузка сценариев бункай…</div>
      ) : (
        <>
          {activeBunkai && (
            <section className="bc-hero" aria-label="Избранный сценарий бункай">
              <img
                src={getBunkaiThumbnail(activeBunkai)}
                alt={activeBunkai.Title}
                className="bc-hero__bg"
                onError={(e) => { e.currentTarget.src = '/assets/budo/bunkai_combat.jpg'; }}
              />
              <div className="bc-hero__scrim" aria-hidden="true" />
              <div className="bc-hero__content">
                <div className="bc-hero__copy">
                  <div className="bc-hero__eyebrow">
                    <HankoSeal text="分解" size="sm" variant="vermilion" shape="square" />
                    <span className="bc-pill">{activeBunkai.Kata?.Title || activeBunkai.Kata_Title || 'Шотокан'}</span>
                    <span className="bc-pill bc-pill--red">{DIFFICULTY_MAP[getBunkaiDifficulty(activeBunkai)]}</span>
                  </div>
                  <h1 className="bc-hero__title">{activeBunkai.Title}</h1>
                  <p className="bc-hero__desc">
                    {activeBunkai.Description || 'Пошаговая 3D-сцена боевой расшифровки: атака тори, защита, выведение из равновесия и контратака укэ.'}
                  </p>
                  <div className="bc-hero__duel">
                    <span>Тори: <strong>{activeSummary.tori}</strong></span>
                    <Swords size={13} color="var(--gold-soft)" aria-hidden="true" />
                    <span>Укэ: <strong>{activeSummary.uke}</strong></span>
                    <span>· {activeSummary.phases} фаз</span>
                  </div>
                  <div className="bc-hero__actions">
                    <Link to={`/bunkai/${activeBunkai.Bunkai_ID}`} className="btn btn-primary">
                      Открыть 3D-сцену <span aria-hidden="true">→</span>
                    </Link>
                    {activeBunkai.Video_URL && (
                      <button
                        type="button"
                        className="btn btn-subtle"
                        onClick={() => setActiveVideo({
                          url: activeBunkai.Video_URL,
                          title: activeBunkai.Title,
                          subtitle: 'Оё-бункай · JKS',
                        })}
                      >
                        <Video size={14} /> Видео
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-subtle"
                      onClick={() => toggleFavorite('bunkai', activeBunkai.Bunkai_ID)}
                      aria-label={isBunkaiFavorite(activeBunkai.Bunkai_ID) ? 'Убрать из избранного' : 'В избранное'}
                    >
                      <Heart size={14} fill={isBunkaiFavorite(activeBunkai.Bunkai_ID) ? '#d13830' : 'none'} />
                    </button>
                  </div>
                </div>

                {filteredItems.length > 1 && (
                  <div className="bc-hero__pager">
                    <button type="button" className="bc-pager-btn" onClick={() => stepFeatured(-1)} aria-label="Предыдущий разбор">
                      <ChevronLeft size={16} />
                    </button>
                    <span className="bc-pager-count">
                      {String(activeIdx + 1).padStart(2, '0')} / {String(filteredItems.length).padStart(2, '0')}
                    </span>
                    <button type="button" className="bc-pager-btn" onClick={() => stepFeatured(1)} aria-label="Следующий разбор">
                      <ChevronRight size={16} />
                    </button>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* ── Compact Filter Bar ──────────────────────────────────────────── */}
          <section className="bc-bar" aria-label="Фильтры библиотеки бункай">
            <div className="bc-bar__left">
              <div className="bc-search" ref={searchBoxRef}>
                <SearchIcon size={15} color="var(--gold-soft)" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => updateParam('search', e.target.value)}
                  placeholder="Поиск бункай…"
                  aria-label="Поиск бункай"
                />
                {search && (
                  <button type="button" className="bc-search__clear" onClick={() => updateParam('search', '')} aria-label="Очистить">
                    <X size={13} />
                  </button>
                )}
              </div>
              <div className="bc-chips">
                {[
                  ['all', 'Все'],
                  ['beginner', 'Базовый'],
                  ['intermediate', 'Сэнтэй'],
                  ['master', 'Мастерский'],
                ].map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    className={`bc-chip ${selectedDifficulty === key ? 'is-active' : ''}`}
                    onClick={() => setSelectedDifficulty(key)}
                  >
                    {label}
                  </button>
                ))}
                <button
                  type="button"
                  className={`bc-chip ${onlyFavorites ? 'is-active' : ''}`}
                  onClick={() => setOnlyFavorites((v) => !v)}
                >
                  <Heart size={12} fill={onlyFavorites ? '#d13830' : 'none'} /> Избранное
                </button>
              </div>
            </div>

            <div className="bc-bar__right">
              <select
                className="bc-select"
                value={selectedKataId}
                onChange={(e) => {
                  setSelectedKataId(e.target.value);
                  updateParam('kataId', e.target.value === 'all' ? '' : e.target.value);
                }}
                aria-label="Фильтр по ката"
              >
                <option value="all">Все ката ({items.length})</option>
                {availableKatas.map((k) => (
                  <option key={k.id} value={k.id}>{k.title}</option>
                ))}
              </select>
              <Link to="/bunkai/new" className="btn btn-primary btn-sm">+ Создать</Link>
            </div>
          </section>

          {/* ── Clean 16:9 Card Grid ────────────────────────────────────────── */}
          {filteredItems.length > 0 ? (
            <div className="bc-grid" role="list">
              {filteredItems.map((b) => {
                const diffKey = getBunkaiDifficulty(b);
                const isActive = activeBunkai?.Bunkai_ID === b.Bunkai_ID;
                const phaseCount = b.Steps?.length || b.Episodes?.length || 1;
                return (
                  <article
                    key={b.Bunkai_ID}
                    role="listitem"
                    className={`bc-card ${isActive ? 'is-active' : ''}`}
                    onClick={() => setSelectedBunkaiId(b.Bunkai_ID)}
                    onDoubleClick={() => navigate(`/bunkai/${b.Bunkai_ID}`)}
                  >
                    <div className="bc-card__media">
                      <img
                        src={getBunkaiThumbnail(b)}
                        alt={b.Title}
                        loading="lazy"
                        onError={(e) => { e.currentTarget.src = '/assets/budo/bunkai_combat.jpg'; }}
                      />
                      <div className="bc-card__media-scrim" aria-hidden="true" />
                      <div className="bc-card__top">
                        <span className="bc-pill">{DIFFICULTY_MAP[diffKey]}</span>
                        <button
                          type="button"
                          className="bc-card__fav"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleFavorite('bunkai', b.Bunkai_ID);
                          }}
                          aria-label={isBunkaiFavorite(b.Bunkai_ID) ? 'Убрать из избранного' : 'В избранное'}
                        >
                          <Heart size={13} fill={isBunkaiFavorite(b.Bunkai_ID) ? '#d13830' : 'none'} />
                        </button>
                      </div>
                    </div>

                    <div className="bc-card__body">
                      <span className="bc-card__meta">{b.Kata?.Title || b.Kata_Title || 'Шотокан'}</span>
                      <h2 className="bc-card__title">{b.Title}</h2>
                      <p className="bc-card__desc">
                        {b.Description || 'Тактический разбор взаимодействия тори и укэ в 3D.'}
                      </p>
                      <div className="bc-card__foot">
                        <span>{phaseCount > 1 ? `${phaseCount} фаз` : 'Иссоку-итто'}</span>
                        <Link
                          to={`/bunkai/${b.Bunkai_ID}`}
                          className="bc-card__open"
                          onClick={(e) => e.stopPropagation()}
                        >
                          Открыть <ArrowRight size={13} />
                        </Link>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="bc-empty">
              <p>Сценарии не найдены. Измените фильтры или строку поиска.</p>
            </div>
          )}
        </>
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
