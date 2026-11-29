import { Link } from 'react-router-dom';
import { HankoSeal, ShotokanTiger, DojoDivider } from '../components/ui/JapaneseDecor';
import LazySection from '../components/ui/LazySection';
import './HomePage.css';

export default function HomePage() {
  return (
    <div className="home fade-in">
      {/* 1. СТИЛЬ 2 · АРХИТЕКТУРНАЯ ДВУХСЕКЦИОННАЯ СЦЕНА ДОДЗЁ (УРУСИ, СЁДЗИ И ХИНОКИ) */}
      <section className="hero-dojo">
        <div className="hero-dojo__timber-top" />

        <div className="hero-dojo__stage">
          {/* Левый пролёт: подсвеченная решётка Сёдзи, типографика и философия */}
          <div className="hero-dojo__left">
            <div className="hero-dojo__left-top">
              <div className="hero-dojo__kicker-wrap">
                <HankoSeal text="正伝" size="sm" variant="vermilion" shape="square" title="Каноническая традиция Шотокан" />
                <span className="hero-dojo__kicker">
                  Архитектура традиционного Додзё · 松濤館流
                </span>
              </div>

              <h1 className="hero-dojo__headline">
                Путь истинной <br />
                формы и удара.
              </h1>

              <p className="hero-dojo__description">
                Трёхмерная среда для изучения 26 канонических ката мастера Гитина Фунакоси,
                векторов эмбусэн и боевой биомеханики бункай на виртуальном татами.
              </p>

              <div className="hero-dojo__actions">
                <Link to="/kata" className="btn btn-primary hero-dojo__btn-main">
                  <span>Войти в зал Ката (3D)</span>
                  <span className="btn-arrow">→</span>
                </Link>
                <Link to="/bunkai" className="btn btn-subtle hero-dojo__btn-secondary">
                  <span>Боевые разборы Бункай</span>
                  <HankoSeal text="解" size="sm" variant="vermilion" shape="square" />
                </Link>
              </div>
            </div>

            <div className="hero-dojo__kun-bar">
              <span className="hero-dojo__kun-quote">«Каратэ начинается и заканчивается поклоном.»</span>
              <span className="hero-dojo__kun-jp">礼に始まり礼に終る</span>
            </div>
          </div>

          {/* Правый пролёт: сцена мастера в зале Додзё + вертикальная табличка + Кинцуги телеметрия */}
          <div className="hero-dojo__right">
            <img
              src="/karate_master_realistic.jpg"
              fetchpriority="high"
              loading="eager"
              decoding="async"
              className="hero-dojo__bg-img"
              alt="Мастер традиционного каратэдо Шотокан"
            />
            <div className="hero-dojo__right-scrim" />

            <div className="hero-dojo__kakejiku-plate" aria-label="Свиток Шотокан">
              <span>松濤館</span>
              <HankoSeal text="道" size="sm" variant="vermilion" shape="square" />
            </div>

            <div className="hero-dojo__kintsugi-hud">
              <div className="hero-dojo__hud-cell">
                <span className="hero-dojo__hud-label">Канонические формы</span>
                <strong className="hero-dojo__hud-val">26 Ката</strong>
              </div>
              <div className="hero-dojo__hud-cell">
                <span className="hero-dojo__hud-label">Боевое применение</span>
                <strong className="hero-dojo__hud-val">3D Бункай</strong>
              </div>
              <div className="hero-dojo__hud-cell">
                <span className="hero-dojo__hud-label">Геометрия шагов</span>
                <strong className="hero-dojo__hud-val">Эмбусэн</strong>
              </div>
            </div>
          </div>
        </div>

        {/* 2. СВЯЗАННЫЕ КЕДРОВЫЕ ПРОЛЁТЫ (ТРИ СТОЛПА МАСТЕРСТВА) */}
        <div className="pillars-dock">
          <div className="pillars-grid">
            <div className="pillar-item">
              <div className="pillar-header">
                <h3 className="pillar-title">Эмбусэн · Векторы</h3>
                <span className="pillar-kanji-box">線</span>
              </div>
              <p className="pillar-text">
                Пространственная геометрия шагов, скручивания бёдер (Коси) и разворотов на оси боя в 3D-пространстве.
              </p>
              <Link to="/kata" className="pillar-link">
                <span>Каталог 26 форм</span>
                <span className="pillar-link-arr">→</span>
              </Link>
            </div>

            <div className="pillar-item">
              <div className="pillar-header">
                <h3 className="pillar-title">Кимэ · Фокус силы</h3>
                <span className="pillar-kanji-box pillar-kanji-box--red">極</span>
              </div>
              <p className="pillar-text">
                Концентрация импульса в точке удара с мгновенной фиксацией суставов и центра Тандэн.
              </p>
              <Link to="/bunkai" className="pillar-link">
                <span>Сценарии бункай</span>
                <span className="pillar-link-arr">→</span>
              </Link>
            </div>

            <div className="pillar-item">
              <div className="pillar-header">
                <h3 className="pillar-title">Ма-ай · Дистанция</h3>
                <span className="pillar-kanji-box">間</span>
              </div>
              <p className="pillar-text">
                Динамический контроль боевой дистанции Тори и Укэ через 3D-симуляцию и захват движений с камер.
              </p>
              <Link to="/karate-studio" className="pillar-link">
                <span>3D Мокап Студия</span>
                <span className="pillar-link-arr">→</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 3. ВИТРИНА НАЧАЛЬНЫХ ФОРМ ХЭЙАН — Отложенная догрузка */}
      <LazySection minHeight="420px" rootMargin="300px">
        <section className="showcase-section container">
          <div className="showcase-header">
            <div>
              <span className="section-kicker">Базовая школа Шотокан · 平安五段</span>
              <h2 className="showcase-title">Пять форм Хэйан (Мирный дух)</h2>
            </div>
            <Link to="/kata" className="showcase-all-link">
              <span>Все 26 ката Шотокан</span>
              <span className="showcase-all-arr">→</span>
            </Link>
          </div>

          <div className="showcase-grid">
            <Link to="/kata/1" className="showcase-card">
              <div className="showcase-card__obi" style={{ background: 'var(--belt-white)' }} />
              <div className="showcase-card__top">
                <span className="showcase-card__tag showcase-card__tag--white">
                  9–7 Кю · Белый / Жёлтый
                </span>
                <HankoSeal text="初段" size="sm" variant="vermilion" shape="square" />
              </div>
              <h3 className="showcase-card__title">Хэйан Шодан</h3>
              <span className="showcase-card__jp">平安初段 · 21 шаг</span>
              <p className="showcase-card__desc">
                Базовые блоки гэдан-барай, прямолинейные выпады ой-цуки и стойка дзэнкуцу-дати. Освоение крестообразной оси эмбусэн.
              </p>
              <span className="showcase-card__action">Изучить в 3D →</span>
            </Link>

            <Link to="/kata/2" className="showcase-card">
              <div className="showcase-card__obi" style={{ background: 'var(--belt-green)' }} />
              <div className="showcase-card__top">
                <span className="showcase-card__tag showcase-card__tag--green">
                  6–5 Кю · Зелёный
                </span>
                <HankoSeal text="二段" size="sm" variant="vermilion" shape="square" />
              </div>
              <h3 className="showcase-card__title">Хэйан Нидан</h3>
              <span className="showcase-card__jp">平安二段 · 26 шагов</span>
              <p className="showcase-card__desc">
                Удары ногами маэ-гэри и ёко-гэри, переход в заднюю защитную стойку кокуцу-дати с блоком сюто-укэ.
              </p>
              <span className="showcase-card__action">Изучить в 3D →</span>
            </Link>

            <Link to="/kata/3" className="showcase-card">
              <div className="showcase-card__obi" style={{ background: 'var(--belt-blue)' }} />
              <div className="showcase-card__top">
                <span className="showcase-card__tag showcase-card__tag--blue">
                  4 Кю · Синий
                </span>
                <HankoSeal text="三段" size="sm" variant="vermilion" shape="square" />
              </div>
              <h3 className="showcase-card__title">Хэйан Сандан</h3>
              <span className="showcase-card__jp">平安三段 · 20 шагов</span>
              <p className="showcase-card__desc">
                Освобождение от захватов, блок ути-укэ и переход в низкую прочную стойку киба-дати (стойка всадника).
              </p>
              <span className="showcase-card__action">Изучить в 3D →</span>
            </Link>
          </div>
        </section>
      </LazySection>

      {/* Японский орнаментальный разделитель */}
      <LazySection minHeight="40px" rootMargin="250px">
        <DojoDivider kanji="松濤館" />
      </LazySection>

      {/* 4. ТЕМАТИЧЕСКИЙ БАННЕР-СВИТОК «ЭМБУСЭН» (ДЭНСЁ / 伝書) */}
      <LazySection minHeight="240px" rootMargin="300px">
        <section className="container">
          <div className="scroll-banner">
            <div className="scroll-banner__roller scroll-banner__roller--top" />
            <div className="scroll-banner__inner">
              <div className="scroll-banner__left">
                <div className="scroll-banner__stamp-row">
                  <span className="scroll-banner__stamp">演武線の掟 · Канон перемещений</span>
                  <HankoSeal text="演武" size="sm" variant="vermilion" shape="square" />
                </div>
                <h3 className="scroll-banner__title">Священная Линия «Эмбусэн»</h3>
                <p className="scroll-banner__quote">
                  «Ката — это не танец. Каждый шаг на линии эмбусэн — это решение реального поединка, где жизнь и смерть разделены долей секунды.»
                </p>
                <span className="scroll-banner__author">— Мастер Анко Итосу, реформатор окинавского каратэ</span>
              </div>

              <div className="scroll-banner__axis-box">
                <div className="scroll-banner__axis-header">
                  <span>4 Направления боя (Сихо · 四方)</span>
                  <HankoSeal text="方" size="sm" variant="gold" shape="square" />
                </div>
                <div className="scroll-banner__axis-grid">
                  <div className="scroll-banner__axis-item">
                    <strong>Сёмэн (正面)</strong> · Фронт (0°)
                  </div>
                  <div className="scroll-banner__axis-item">
                    <strong>Усиро (後ろ)</strong> · Тыл (180°)
                  </div>
                  <div className="scroll-banner__axis-item">
                    <strong>Миги (右)</strong> · Правый фланг (90°)
                  </div>
                  <div className="scroll-banner__axis-item">
                    <strong>Хидари (左)</strong> · Левый фланг (270°)
                  </div>
                </div>
              </div>
            </div>
            <div className="scroll-banner__roller scroll-banner__roller--bottom" />
          </div>
        </section>
      </LazySection>

      {/* 5. МАСТЕРСКАЯ БОЕВОГО МОДЕЛИРОВАНИЯ (СТУДИЯ БУНКАЙ) */}
      <LazySection minHeight="300px" rootMargin="300px">
        <section className="studio-callout-section">
          <div className="container studio-callout__container">
            <div className="studio-callout__text">
              <div className="studio-callout__crest-row">
                <ShotokanTiger size={42} color="var(--gold)" />
              </div>
              <span className="section-kicker">Трёхмерная симуляция поединка · 応用分解</span>
              <h2 className="studio-callout__title">
                Студия боевого анализа Bunkai
              </h2>
              <p className="studio-callout__desc">
                Конструируйте собственные цепочки поединка, регулируйте углы атаки нападающего и
                дистанцию Ма-ай в трёхмерной симуляции двух и трёх каратек в реальном времени.
              </p>
              <div className="studio-callout__actions">
                <Link to="/bunkai/new" className="btn btn-primary">
                  <span>Открыть мастерскую бункай</span>
                  <HankoSeal text="鍛" size="sm" variant="vermilion" shape="square" />
                </Link>
              </div>
            </div>
          </div>
        </section>
      </LazySection>

      {/* 6. ФИЛОСОФСКОЕ НАСТАВЛЕНИЕ МАСТЕРА ФУНАКОСИ */}
      <LazySection minHeight="200px" rootMargin="300px">
        <section className="quote-section container">
          <div className="quote-editorial-plaque">
            <div className="quote-editorial-plaque__crest">
              <ShotokanTiger size={32} color="var(--gold-soft)" />
            </div>
            <blockquote className="quote-editorial">
              <p className="quote-text">
                «Каратэ начинается и заканчивается с поклона. В каратэ нет первого нападения (Каратэ ни сэнтэ наси).»
              </p>
              <cite className="quote-author">
                <span className="quote-author-name">— Гитин Фунакоси, основатель стиля Шотокан</span>
                <span className="quote-author-jp">船越 義珍 · 二十条</span>
              </cite>
            </blockquote>
            <HankoSeal text="松濤" size="md" variant="vermilion" shape="square" className="quote-editorial-plaque__seal" />
          </div>
        </section>
      </LazySection>
    </div>
  );
}
