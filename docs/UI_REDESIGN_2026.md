# UI Redesign 2026 — Charcoal & Jade (`炭と翡翠 · E`)

## Цветовая палитра (утверждённый вариант E)
Весь интерфейс, PBR-материалы 3D-аватаров и HD-видео камаэ переведены на нейтральную тёмную палитру **«Уголь и Нефрит»**:
- **Фон и поверхности:** `#090B0A` (угольный холст), `#131715` (карточки), `#1A201D` (панели), `#232B27` (тонкие границы).
- **Текст:** `#F2F5F3` (хлопок каратэги), `#B8C4BE` (вторичный), `#7A8A82` (приглушённый, WCAG AA ≥ 5.0:1).
- **Акценты:** `#10B981` (нефрит Хисуи — основные кнопки, активные вкладки и кольца эмбусэн), `#5ED9A9` / `#A7F3D0` (светлые оттенки нефрита), `#D13830` (строго точечно для печатей ханко и ошибок).
- **Примечание по Figma:** файл `https://www.figma.com/design/gjeCodZt5Gq4J78zBjt3K3` был создан до смены палитры (обновление переменных в Figma временно ограничено лимитом вызовов MCP на тарифе Starter).

## Ключевые изменения экранов
- **Главная (`/`):** укрупнена motion-сцена выхода безликой модели в миги-камаэ (`1280×820`, ~64% ширины hero) **без подписей, бейджей и полосы фаз**. Одна скрытая кнопка Pause/Play появляется только при наведении или фокусе с клавиатуры (`prefers-reduced-motion` поддерживается). Чанк `HomePage` не подключает Three.js и framer-motion.
- **Каталог ката (`/kata`):** переделан в **радиальный атлас-компас** (`kataRadial.css`) — кольцо из 26 секторов с цветами поясов оби вокруг крупного центрального превью, слева поиск и фильтры разделов/поясов, справа карточка фокуса; доступно переключение в режим сетки.
- **Каталог бункай (`/bunkai`):** переделан в **кино-сцену во всю ширину сверху** (избранный сценарий, тори/укэ, переключатель эпизодов) + компактная панель фильтров + **чистая сетка карточек 16:9** (`bunkaiCinema.css`).

## Figma-макеты (Desktop · Tablet · Mobile)
Создан новый структурированный файл в Figma с токенами (`Bunkai / Primitives`, `Bunkai / Semantic`, `Bunkai / Layout`), текстовыми стилями (`Cormorant Garamond`, `Inter`, `JetBrains Mono`, `Noto Serif JP`), эффектами и переиспользуемыми компонентами:
- **Файл Figma:** https://www.figma.com/design/gjeCodZt5Gq4J78zBjt3K3
- **`00 · System & Home`:** Foundations & Design Tokens, Reusable Component Library (`HankoSeal`, `Button`, `StatusPill`, `ScoreRing`, `Navbar`, `BottomNav`), **Home Desktop (1440 px)**, спецификация и сториборд **Motion-графики Камаэ без Three.js**, **Home Tablet (834 px)**, **Home Mobile (390 px)** и **Mobile Drawer**.
- **`01 · Catalogs & AI Lab`:** **Kata Atlas «Эмакимоно»** (1440 / 834 / 390), **Bunkai Tactical Dossiers «分解»** (1440 / 834 / 390) и **AI Kata Lab `/kata-ai`** (Desktop Report, Desktop Analyzing, Tablet Report, Mobile Upload, Mobile Report).
- *Примечание по тарифу Figma Starter:* создание третьей страницы (`02 · 3D Studio, Auth & Dojo`) и загрузка растровых контент-изображений через `upload_assets` были остановлены лимитом вызовов Figma MCP на тарифе Starter. Полный десктопный генератор страниц 00–05 также сохранён в `figma-plugin/code.js`, а обновлённый безличный кадр добавлен в `figma-plugin/assets/hero_kamae_poster.jpg`.

## Обновление 3D-модели (без черт лица)
- В `client/public/models/karateka_fighter_sculpted.blend` скульптурная голова полностью перестроена в гладкий анатомический безличный манекен (удалены глазницы, нос, брови, губы, уши; выровнена геометрия черепа, челюсти и шеи; сохранены UV, веса 51 кости и топология).
- Переэкспортированы и синхронизированы все три GLB-копии (SHA-256 `0CE9E84A8D1BE78C9F087A1C9BC5FA6A8429931F29597C12DD25790F76852C8E`):
  - `client/public/models/karateka_fighter_sculpted.glb`
  - `client/public/models/karateka_mannequin_rigged.glb`
  - `karate_motion_studio/demo_assets/karateka_mannequin_rigged.glb`
- В `client/src/three/budoModelMaterials.js` обновлены PBR-материалы безличного сланцево-обсидианового манекена под палитру Айзоме (чистый белый хлопок каратэги `#EAEDF2`, пояс `#12171F`, манекен `#2D3745`).

## Motion-графика на главной без Three.js (выход в Миги-Камаэ)
- Из обновлённой безличной модели с точными треками `synthesizeKumiteKamaeClips` + `mirrorClipLeftRight` + `retargetClipToMannequin` в **Blender EEVEE** отрендерена HD-последовательность в студии **«Уголь и Нефрит»** (163 кадра, `1280×820`, 24 FPS, AgX, нейтральный угольный фон, нефритовый контровой свет и двойные нефритовые кольца эмбусэн):
  - `client/public/assets/budo/hero_kamae_motion.webm` (390.0 КБ)
  - `client/public/assets/budo/hero_kamae_motion.mp4` (487.8 КБ, H.264 `faststart`)
  - `client/public/assets/budo/hero_kamae_poster.jpg` (56.6 КБ) + кадры `hero_kamae_shizentai.jpg` и `hero_kamae_transition.jpg`
- Новый компонент `client/src/components/motion/HeroKamaeMotion.jsx` объединяет видео с неинтерактивным Canvas 2D слоем (`HeroSumiCanvas.jsx`), синхронизированной 3-фазной шкалой (`01 · 自然体 Сидзэнтай → 02 · 移行 Выход → 03 · 右構え·残心 Камаэ`), кнопками **Пауза/Воспроизвести** и **Повтор** (WCAG 2.2.2) и поддержкой `prefers-reduced-motion`. На маршруте `/` **нет Three.js/WebGL**.

## Доработки интерфейса и AI-лаборатории (`/kata-ai`)
- **`HomePage.jsx`:** заменена статичная картинка прыжка на `HeroKamaeMotion`; исправлена устаревшая формулировка «4 компонента» → **6 компонентов** (`expert_normality`, `template_similarity`, `full_sequence_similarity`, `biomechanics`, `kime`, `movement`) и добавлена компенсация ракурса **±45°**.
- **`KataAiPage.jsx` / `KataAiPage.css`:**
  - живой прогресс этапов анализа по времени (`Видео загружено → Скелет и ракурс ±45° → Сверка с эталонами → Диагностика кимэ и ошибок`);
  - фильтры замечаний по категориям (`Все`, `Схема`, `Кимэ`, `Перемещения`, `Руки`, `Биомеханика`);
  - кнопка «Разобрать другое видео» прямо в заголовке отчёта;
  - `prefers-reduced-motion` для спиннера энсо.
- **`MainLayout.jsx` / `layoutMobile.css`:** исправлен зазор 2 px у `.mobile-drawer` (`top: 70px`), добавлен пункт «Сообщения (Чат)» в мобильное меню.

## Проверка
- `npm run build` в `client/` — проверка продакшен-сборки.
- Визуальная проверка главных экранов (1440×900, 834×1112, 390×844) и 3D-рендера безличной модели.
