import { Link } from 'react-router-dom';
import { HankoSeal, ShotokanTiger } from '../components/ui/JapaneseDecor';
import HeroKamaeMotion from '../components/motion/HeroKamaeMotion';
import './home/modules/homeRedesignV3.css';

const HEIAN_FORMS = [
  { id: 1, no: '01', title: 'Хэйан Шодан', kanji: '平安初段', belt: 'Белый пояс', kyu: '9–8 кю', steps: 21, color: '#efeae1', note: 'Гэдан-барай, ой-цуки, ось эмбусэн' },
  { id: 2, no: '02', title: 'Хэйан Нидан', kanji: '平安二段', belt: 'Жёлтый пояс', kyu: '7 кю', steps: 26, color: '#d9a426', note: 'Маэ-гэри, кокуцу-дати, сюто-укэ' },
  { id: 3, no: '03', title: 'Хэйан Сандан', kanji: '平安三段', belt: 'Зелёный пояс', kyu: '6 кю', steps: 29, color: '#2e7d4b', note: 'Повороты корпуса, маваси-укэ' },
  { id: 4, no: '04', title: 'Хэйан Ёндан', kanji: '平安四段', belt: 'Синий пояс', kyu: '5 кю', steps: 27, color: '#2b66a1', note: 'Тэтцуи, хидза-гэри, работа бёдер' },
  { id: 5, no: '05', title: 'Хэйан Годан', kanji: '平安五段', belt: 'Красный пояс', kyu: '4 кю', steps: 34, color: '#c9332b', note: 'Кэагэ-укэ, маэ-гэри, финальный разворот' },
];

const AI_POINTS = [
  'Оценка техники 0–100 по 6 компонентам: форма, эталоны, схема, биомеханика, кимэ и перемещения',
  'Компенсация ракурса камеры (±45°) по 3D-скелету MediaPipe для съёмки сбоку или по диагонали',
  'Локальные интервалы ошибок схемы и исполнения с фазой эталона и рекомендациями',
];

const AI_SUBSCORES_MOCK = [
  { label: 'Экспертность', value: 86 },
  { label: 'Эталон DTW', value: 91 },
  { label: 'Полная схема', value: 88 },
  { label: 'Биомеханика', value: 82 },
  { label: 'Кимэ · акцент', value: 89 },
  { label: 'Перемещения', value: 85 },
];

function ScoreRingMock() {
  const r = 54;
  const c = 2 * Math.PI * r;
  const value = 86;
  return (
    <div className="hx-ai-mock__ring" aria-hidden="true">
      <svg viewBox="0 0 128 128" role="presentation">
        <circle cx="64" cy="64" r={r} className="hx-ai-mock__ring-track" />
        <circle
          cx="64"
          cy="64"
          r={r}
          className="hx-ai-mock__ring-val"
          strokeDasharray={`${(c * value) / 100} ${c}`}
          transform="rotate(-90 64 64)"
        />
      </svg>
      <div className="hx-ai-mock__ring-label">
        <strong>86</strong>
        <span>из 100</span>
      </div>
    </div>
  );
}

export default function HomePage() {
  return (
    <div className="hx-home">
      {/* ── HERO: editorial split + non-interactive Canvas 2D motion ───────── */}
      <section className="hx-hero" aria-labelledby="hx-hero-title">
        <div className="container hx-hero__grid">
          <div className="hx-hero__copy">
            <div className="hx-kicker">
              <HankoSeal text="正伝" size="sm" variant="vermilion" shape="square" title="Каноническая традиция Шотокан" />
              <span className="hx-kicker__jp">松濤館流 · 空手道</span>
              <span className="hx-kicker__line" aria-hidden="true" />
              <span className="hx-kicker__en">Bunkai Explorer</span>
            </div>

            <h1 id="hx-hero-title" className="hx-hero__title">
              Путь истинной
              <span>формы и удара.</span>
            </h1>

            <p className="hx-hero__lede">
              Живая энциклопедия Шотокан: 26 канонических ката, боевая биомеханика бункай
              и AI-разбор вашей техники по видео — в одном пространстве.
            </p>

            <div className="hx-hero__actions">
              <Link to="/kata" className="btn btn-primary hx-btn hx-btn--lg">
                Открыть атлас ката <span aria-hidden="true">→</span>
              </Link>
              <Link to="/kata-ai" className="btn btn-subtle hx-btn hx-btn--lg hx-btn--ai">
                <span className="hx-btn__pulse" aria-hidden="true" />
                AI-разбор видео
              </Link>
            </div>

            <dl className="hx-hero__facts">
              <div>
                <dt>Канон</dt>
                <dd>26 ката</dd>
              </div>
              <div>
                <dt>Направления</dt>
                <dd>4 оси эмбусэн</dd>
              </div>
              <div>
                <dt>AI-анализ</dt>
                <dd>6 метрик · ±45°</dd>
              </div>
            </dl>
          </div>

          <div className="hx-hero__stage">
            <HeroKamaeMotion />
          </div>
        </div>
        <div className="hx-hero__rule" aria-hidden="true" />
      </section>

      {/* ── THREE PILLARS: editorial ruled columns, no card boxes ─────────── */}
      <section className="container hx-section hx-pillars" aria-labelledby="hx-pillars-title">
        <div className="hx-section__head">
          <div>
            <span className="hx-label">松濤館 · три опоры</span>
            <h2 id="hx-pillars-title" className="hx-section__title">Три столпа платформы</h2>
          </div>
          <p className="hx-section__aside">
            От первого поклона до точного расчёта дистанции — каждая грань Шотокан
            раскрывается в собственной среде.
          </p>
        </div>

        <div className="hx-pillars__grid">
          <article className="hx-pillar">
            <div className="hx-pillar__top">
              <span className="hx-pillar__kanji">線</span>
              <span className="hx-label">Эмбусэн · геометрия</span>
            </div>
            <h3>Атлас 26 ката</h3>
            <p>
              Пространственная геометрия шагов, скручивания бёдер коси и разворотов
              на оси боя в 3D-зале. Интерактивные шаги и эталонные видео JKS.
            </p>
            <Link to="/kata" className="hx-link">
              Перейти к атласу <span aria-hidden="true">↗</span>
            </Link>
          </article>

          <article className="hx-pillar">
            <div className="hx-pillar__top">
              <span className="hx-pillar__kanji hx-pillar__kanji--red">極</span>
              <span className="hx-label">Кимэ · биомеханика</span>
            </div>
            <h3>Библиотека бункай</h3>
            <p>
              Боевая расшифровка техник ката: дистанция ма-ай, тай-сабаки, работа
              тори и укэ в сценах с двумя и тремя каратэками.
            </p>
            <Link to="/bunkai" className="hx-link">
              Открыть бункай <span aria-hidden="true">↗</span>
            </Link>
          </article>

          <article className="hx-pillar">
            <div className="hx-pillar__top">
              <span className="hx-pillar__kanji">間</span>
              <span className="hx-label">Кан · движение</span>
            </div>
            <h3>AI-анализ и мокап</h3>
            <p>
              Захват движения со смартфонов по QR-коду и разбор собственного видео:
              оценка техники, ошибки схемы и подсказки по исполнению.
            </p>
            <div className="hx-pillar__links">
              <Link to="/kata-ai" className="hx-link">AI-разбор <span aria-hidden="true">↗</span></Link>
              <Link to="/karate-studio" className="hx-link hx-link--muted">Мокап 3D</Link>
            </div>
          </article>
        </div>
      </section>

      {/* ── KATA PREVIEW: editorial table of contents, not a card grid ────── */}
      <section className="container hx-section hx-atlas-preview" aria-labelledby="hx-atlas-title">
        <div className="hx-atlas__visual">
          <img
            src="/images/kata/kata_heian_shodan.jpg"
            alt="Хэйан Шодан — базовая форма Шотокан"
            loading="lazy"
            decoding="async"
          />
          <div className="hx-atlas__visual-scrim" aria-hidden="true" />
          <div className="hx-atlas__visual-copy">
            <span className="hx-atlas__visual-kanji">平安</span>
            <span className="hx-label">Пять форм спокойствия</span>
            <strong>Хэйан · врата в Шотокан</strong>
          </div>
        </div>

        <div className="hx-atlas__body">
          <div className="hx-section__head hx-section__head--compact">
            <div>
              <span className="hx-label">型 · канон 26 форм</span>
              <h2 id="hx-atlas-title" className="hx-section__title">Атлас ката</h2>
            </div>
            <HankoSeal text="型" size="sm" variant="gold" shape="square" />
          </div>
          <p className="hx-atlas__lead">
            От белого пояса до дан-форм. Откройте каталог в формате архивного индекса:
            выберите форму в списке — плита справа оживёт.
          </p>

          <div className="hx-atlas__list">
            {HEIAN_FORMS.map((k) => (
              <Link key={k.id} to={`/kata/${k.id}`} className="hx-atlas-row" style={{ '--obi': k.color }}>
                <span className="hx-atlas-row__no">{k.no}</span>
                <span className="hx-atlas-row__main">
                  <strong>{k.title}</strong>
                  <span className="hx-atlas-row__note">{k.note}</span>
                </span>
                <span className="hx-atlas-row__kanji">{k.kanji}</span>
                <span className="hx-atlas-row__meta">{k.belt} · {k.steps} шагов</span>
                <span className="hx-atlas-row__arrow" aria-hidden="true">→</span>
              </Link>
            ))}
          </div>

          <div className="hx-atlas__foot">
            <Link to="/kata" className="btn btn-primary hx-btn">
              Все 26 форм <span aria-hidden="true">→</span>
            </Link>
            <span className="hx-atlas__foot-note">4 павильона · 7 ступеней оби · 3D и видео</span>
          </div>
        </div>
      </section>

      {/* ── AI KATA ANALYZER: embedded teaser with working route ──────────── */}
      <section className="container hx-section" aria-labelledby="hx-ai-title">
        <div className="hx-ai-band">
          <div className="hx-ai-band__copy">
            <div className="hx-ai-band__kicker">
              <span className="hx-ai-band__kanji">解析</span>
              <span className="hx-label">AI-лаборатория · анализ видео</span>
            </div>
            <h2 id="hx-ai-title" className="hx-ai-band__title">
              Разберите своё ката
              <span>по кадрам и смыслам.</span>
            </h2>
            <p className="hx-ai-band__lede">
              Загрузите видео исполнения — модель MediaPipe Pose и экспертный банк
              эталонов Шотокан оценят форму, схему и технику. В ответе — балл,
              компоненты и конкретные временные интервалы ошибок.
            </p>
            <ul className="hx-ai-points">
              {AI_POINTS.map((p) => (
                <li key={p}><span className="hx-ai-points__mark" aria-hidden="true">◆</span>{p}</li>
              ))}
            </ul>
            <div className="hx-ai-band__actions">
              <Link to="/kata-ai" className="btn btn-primary hx-btn hx-btn--lg">
                Запустить AI-разбор <span aria-hidden="true">→</span>
              </Link>
              <span className="hx-ai-band__hint">MP4 / MOV · до 90 секунд · 26 ката</span>
            </div>
          </div>

          <div className="hx-ai-mock" aria-hidden="true">
            <div className="hx-ai-mock__top">
              <div>
                <span className="hx-label">Отчёт · Хэйан Шодан · ракурс +45°</span>
                <strong>Техническая форма</strong>
              </div>
              <span className="hx-ai-mock__status">готово</span>
            </div>
            <div className="hx-ai-mock__main">
              <ScoreRingMock />
              <div className="hx-ai-mock__bars">
                {AI_SUBSCORES_MOCK.map((item) => (
                  <div key={item.label}>
                    <span>{item.label}</span>
                    <i><b style={{ width: `${item.value}%` }} /></i>
                    <em>{item.value}</em>
                  </div>
                ))}
              </div>
            </div>
            <div className="hx-ai-mock__issues">
              <div className="hx-ai-mock__issue">
                <span className="hx-ai-mock__pill hx-ai-mock__pill--scheme">схема · 49–54%</span>
                <p>Фрагмент 60.8–68.7 с расходится с эталоном — проверьте переход.</p>
              </div>
              <div className="hx-ai-mock__issue">
                <span className="hx-ai-mock__pill hx-ai-mock__pill--exec">кимэ · акцент</span>
                <p>18.2–22.4 с: слабая фиксация формы после пика удара.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── BUNKAI STUDIO: cinematic callout ──────────────────────────────── */}
      <section className="container hx-section" aria-labelledby="hx-bunkai-title">
        <div className="hx-bunkai">
          <div className="hx-bunkai__media">
            <img src="/assets/budo/bunkai_combat.jpg" alt="Сцена бункай: тори и укэ" decoding="async" />
            <div className="hx-bunkai__media-scrim" aria-hidden="true" />
            <div className="hx-bunkai__stamp">
              <HankoSeal text="分解" size="md" variant="vermilion" shape="square" />
              <span>応用 · боевое применение</span>
            </div>
          </div>
          <div className="hx-bunkai__copy">
            <span className="hx-label">分解 · тактика и дистанция</span>
            <h2 id="hx-bunkai-title" className="hx-section__title">Студия бункай</h2>
            <p>
              Собирайте собственные боевые сценарии: атака тори, защита и контратака
              укэ, углы ухода тай-сабаки и точная дистанция ма-ай в 3D-симуляции.
            </p>
            <div className="hx-bunkai__actions">
              <Link to="/bunkai" className="btn btn-primary hx-btn">Библиотека бункай <span aria-hidden="true">→</span></Link>
              <Link to="/bunkai/new" className="btn btn-subtle hx-btn">Создать сценарий</Link>
            </div>
          </div>
        </div>
      </section>

      {/* ── Funakoshi quote / philosophy ──────────────────────────────────── */}
      <section className="container hx-section hx-quote-section" aria-label="Наставление мастера Фунакоси">
        <div className="hx-quote">
          <ShotokanTiger size={34} color="var(--gold-soft)" />
          <blockquote>
            «Каратэ начинается и заканчивается с поклона. В каратэ нет первого нападения.»
          </blockquote>
          <div className="hx-quote__meta">
            <span>Гитин Фунакоси · основатель Шотокан</span>
            <span className="hx-quote__jp">船越 義珍 · 二十条</span>
          </div>
          <HankoSeal text="松濤" size="md" variant="vermilion" shape="square" className="hx-quote__seal" />
        </div>
      </section>
    </div>
  );
}
