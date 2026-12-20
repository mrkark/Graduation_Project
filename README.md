# 🥋 Bunkai Explorer · 分解探検家
### Интерактивная веб-платформа для изучения 26 ката Шотокан, 3D-симуляции боевого применения (бункай) и мультикамерного AI-захвата движений

<p align="center">
  <img src="docs/screenshots/01_home_page.png" alt="Главная страница Bunkai Explorer" width="100%" />
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React-18.3-61DAFB?style=for-the-badge&logo=react&logoColor=black" alt="React" />
  <img src="https://img.shields.io/badge/Three.js-0.163-black?style=for-the-badge&logo=three.js&logoColor=white" alt="Three.js" />
  <img src="https://img.shields.io/badge/Node.js-18+-339933?style=for-the-badge&logo=node.js&logoColor=white" alt="Node.js" />
  <img src="https://img.shields.io/badge/Express-4.19-000000?style=for-the-badge&logo=express&logoColor=white" alt="Express" />
  <img src="https://img.shields.io/badge/Microsoft%20SQL%20Server-2025-CC292B?style=for-the-badge&logo=microsoftsqlserver&logoColor=white" alt="MSSQL" />
  <img src="https://img.shields.io/badge/Socket.IO-4.7-010101?style=for-the-badge&logo=socket.io&logoColor=white" alt="Socket.IO" />
  <img src="https://img.shields.io/badge/Python%20AI%20MoCap-MediaPipe-3776AB?style=for-the-badge&logo=python&logoColor=white" alt="Python AI MoCap" />
  <img src="https://img.shields.io/badge/Nginx-Reverse%20Proxy-009639?style=for-the-badge&logo=nginx&logoColor=white" alt="Nginx" />
</p>

---

## 📌 О проекте

**Bunkai Explorer** — программный комплекс для углублённого изучения традиционного каратэ-до Шотокан, объединяющий интерактивную 3D-графику (Three.js / React Three Fiber), биомеханический движок парного взаимодействия, мультикамерный AI-захват движений со смартфонов (MediaPipe + OpenCV) и строгую реляционную архитектуру базы данных на **Microsoft SQL Server** с парадигмой **Zero-SQL**.

Платформа решает ключевую методическую задачу: переход от формального заучивания комплексов (**Ката**) к пониманию их реального прикладного боевого применения (**Бункай**) с точным расчётом боевой дистанции (**Ма-ай**), углов ухода с линии атаки (**Тай-сабаки**) и контакта конечностей без взаимопроникновения 3D-моделей.

> 📄 **Документация и пояснительная записка:** полная пояснительная записка к проекту доступна в репозитории — [`docs/Пояснительная_Записка_Пятько.docx`](docs/Пояснительная_Записка_Пятько.docx).

---

## 🎥 Видео-демонстрация работы 3D-моделей (Ката и Бункай)

### 1. Выполнение Ката «Хэйан Шодан» (Heian Shodan) в 3D Додзё
3D-сенсей последовательно выполняет канонические связки (Гэдан-барай в Дзэнкуцу-дати, развороты по траектории эмбусэн, Ой-цуки тюдан) с синхронным отображением активного шага, стойки, оси эмбусэн и тактического свитка справа.

<p align="center">
  <img src="docs/media/kata_heian_shodan_demo.gif" alt="Демонстрация 3D-анимации Ката Хэйан Шодан" width="100%" />
</p>

🎬 **Видео в HD-качестве (MP4):** [`docs/media/kata_heian_shodan_demo.mp4`](docs/media/kata_heian_shodan_demo.mp4)

---

### 2. Парный разбор Бункай (Тори и Укэ) в 3D
Синхронное взаимодействие атакующего **Тори** (синее доги) и защищающегося **Укэ** (белое доги): сближение на боевую дистанцию Иссоку-итто, уход Тай-сабаки под углом, блок и встречный контрудар Гяку-дзуки / Тэтцуи с динамическим контролем дистанции Ма-ай и автоматическим переключением фаз в режиме «Весь бункай».

<p align="center">
  <img src="docs/media/bunkai_heian_shodan_demo.gif" alt="Демонстрация 3D-симуляции Бункай (Тори и Укэ)" width="100%" />
</p>

🎬 **Видео в HD-качестве (MP4):** [`docs/media/bunkai_heian_shodan_demo.mp4`](docs/media/bunkai_heian_shodan_demo.mp4)

---

## 🖥️ Интерфейс и функциональные модули

### 📚 Атлас 26 канонических Ката Шотокан
* Полный реестр всех 26 официальных ката Шотокан (от *Heian Shodan* до *Unsu* и *Gojushiho Dai*).
* Фильтрация по уровню пояса (*9–8 Кю* … *1+ Дан*), павильонам (*Базовые*, *Главные*, *Высшие*), поиск, сортировка и добавление в *Избранное*.
* Два режима просмотра: динамический атлас и сводный табличный реестр.

<p align="center">
  <img src="docs/screenshots/02_kata_catalog.png" alt="Атлас 26 Ката Шотокан" width="100%" />
</p>

---

### 🥋 3D Арена Ката и пошаговый разбор
* **Процедурное 3D Додзё** (`TraditionalDojo`) с татами, деревянными балками, сёдзи, тенями и канонической траекторией эмбусэн.
* **Скелетная 3D-анимация 60 FPS** на базе библиотеки клипов Шотокан v4 (`karateka_techniques_v4.glb` / `karateka_lowpoly.glb`).
* Режимы **«Пошагово»** (с автопереходом или зацикливанием) и **«Всё ката»** (с таймлайном), выбор скорости (`0.5x`, `1x`, `1.5x`, `2x`), слежение камеры, полноэкранный режим, маркеры **КИАЙ** и встроенные эталонные видео JKS.

<p align="center">
  <img src="docs/screenshots/03_kata_detail.png" alt="3D Арена Ката Хэйан Шодан" width="100%" />
</p>

---

### 📖 Каталог боевых сценариев (Бункай)
* Библиотека практических расшифровок элементов ката (включая канонический пошаговый бункай *Хэйан Шодан*).
* Фильтрация по связанному ката, уровню подготовки (*Базовый / Сэнсэй / Мастер*) и избранному.
* Система обсуждений, комментариев и модерации авторских разборов.

<p align="center">
  <img src="docs/screenshots/04_bunkai_catalog.png" alt="Каталог Бункай" width="100%" />
</p>

---

### ⚔️ 3D-симуляция Бункай (Тори, Укэ и Укэ-2)
* Одновременная симуляция **2 или 3 участников** (*Тори* в синем доги, *Укэ* в белом доги и опциональный фланговый *Укэ-2* в графитовом доги).
* Движок `bunkaiScenarioEngine` + `bodyColliderSystem`: динамический расчёт дистанции **Ма-ай** (*То-ма*, *Иссоку-итто*, *Чика-ма*, партер), анти-проникновение тел и конечностей, непрерывное сохранение координат и ориентации между шагами (*State Persistence*).
* Переключатель режимов **«Пошагово» / «Весь бункай»**, регулировка скорости (`0.5x – 2x`), визуальные индикаторы дистанции и векторов атаки, правый тактический свиток с описанием действий Тори и Укэ.

<p align="center">
  <img src="docs/screenshots/05_bunkai_detail_3d.png" alt="3D Арена Бункай: Тори и Укэ" width="100%" />
</p>

---

### 🛠️ Конструктор Бункай («Студия»)
* Создание собственных боевых сценариев в формате **Дуэт (2 участника)** или **Трио (3 участника)** с возможностью загрузки канонического шаблона.
* Универсальная панель настройки движений (`BunkaiMotionControlPanel`): выбор клипов атак и блоков, начальных и конечных стоек (*Дзэнкуцу*, *Кокуцу*, *Фудо*, *Киба*, *Сико*, *Хэйко*), углов атаки/ухода *Тай-сабаки*, дистанции *Ма-ай*, задержек и скраббинга по фазе шага.

<p align="center">
  <img src="docs/screenshots/06_bunkai_studio.png" alt="Конструктор Бункай" width="100%" />
</p>

---

### 📹 3D Мокап Студия (AI Motion Capture со смартфонов)
* Бесмаркерный захват движений в реальном времени через **1, 2 или 3 смартфона** в канонической **Т-схеме** (фронтальная камера + левый и правый 3D-профили).
* Подключение телефонов по **QR-коду** через локальный защищённый HTTPS-шлюз (порт `8443` / `8088`) в одной Wi-Fi сети или через публичный **Cloudflare Tunnel** (`start_mocap_tunnel`) для работы через 4G/LTE.
* Сервер компьютерного зрения на **FastAPI + MediaPipe + OpenCV**: трекинг скелета и пальцев, защита от анатомических перегибов, живой отклик 3D-аватара и два режима записи (**«Целиком»** или **«По слоям»**: ноги / корпус и руки / кисти).

<p align="center">
  <img src="docs/screenshots/07_mocap_studio.png" alt="3D Мокап Студия" width="100%" />
</p>

---

### 🥋 AI Kata Analyzer (отдельный контейнер `bunkai-explorer-kata-ai`)
* Анализ исполнения ката Шотокан по видео: все **26 ката**, общая техническая оценка 0–100, автоопределение ката (с опциональной фиксацией `kata`), подсказки и структурированные ошибки — расхождения схемы по времени и фазе эталона (`issues.scheme`) и недочёты исполнения (`issues.execution`: стойки, корпус, руки, равновесие, кимэ, перемещения, пластика/тайминг).
* **Устойчивость к ракурсу:** MediaPipe Pose извлекает 3D-скелет (`x,y,z`); модель обучена с 3D-аугментацией по рысканью (0° и ±45°), а при анализе подбирается поправка камеры (кандидаты ±45°, ±22.5°, 0°) по DTW-шаблонам — видео с камеры под углом ~45° компенсируется до фронтального вида.
* **6 компонентов оценки:** `expert_normality` (30%), `template_similarity` (20%), `full_sequence_similarity` (10%), `biomechanics` (15%), `kime` (15% — акцент, торможение и фиксация формы), `movement` (10% — шаги, амплитуда и траектории рук).
* Работает в **отдельном контейнере `bunkai-explorer-kata-ai`** (сервис `kata-ai` в `docker-compose.yml`, FastAPI + MediaPipe + OpenCV): код в `kata-ai/app/` и `kata-ai/main.py`, модели в `kata-ai/models/`.
* API доступен напрямую на порту `8100`, через Vite (`/ai-kata`), Nginx (порты `80`/`8080`) и HTTPS-шлюз (`8443`):
  * `GET /ai-kata/health` — статус моделей;
  * `GET /ai-kata/model-info` — карточки моделей и банка эталонов;
  * `POST /ai-kata/analyze?filename=kata.mp4&max_seconds=90&kata=Kanku%20Dai` — body: raw binary видео (`Content-Type: video/mp4`).

```bash
curl -X POST "http://localhost:8100/ai-kata/analyze?filename=kata.mp4&max_seconds=30&kata=Heian%20Shodan" \
  -H "Content-Type: video/mp4" --data-binary @clip.mp4
```

---

### 💬 Real-Time Сообщество, Соратники и Залы Додзё
* **Общий чат Додзё**, **чаты клубов (Додзё)** и **приватные диалоги 1-на-1** на базе **Socket.IO** с JWT-аутентификацией и индикаторами набора текста.
* **Система соратников (друзей)**: поиск пользователей, отправка/принятие/отклонение заявок, уведомления в реальном времени.
* **Раздел «Додзё»**: создание и вступление в тренировочные клубы с собственными комнатами общения.

<p align="center">
  <img src="docs/screenshots/08_chat_dojo.png" alt="Чат Додзё в реальном времени" width="100%" />
</p>

---

### 🛡️ Панель администратора и модератора
* **4-ролевая модель доступа**: `guest`, `user`, `moderator`, `admin`.
* **Модератор** проверяет и утверждает/отклоняет пользовательские *Ката*, *Бункай* и *Комментарии*.
* **Администратор** дополнительно управляет учётными записями (блокировка/разблокировка, смена ролей), просматривает **Журнал системного аудита** (`ActivityLogs`), отслеживает запросы недостающих 3D-клипов (`Реестр 3D-анимаций`) и создаёт резервные копии БД MSSQL.

<p align="center">
  <img src="docs/screenshots/09_admin_dashboard.png" alt="Панель администратора" width="100%" />
</p>

---

## 🔒 Безопасность и Архитектура Zero-SQL

### Контроль доступа (Guest-Gating & RBAC)
* **Guest-Gating**: неавторизованный посетитель (`guest`) имеет доступ только к страницам `/register`, `/login` и публичным маршрутам студии захвата. Все защищённые API-эндпоинты проверяют JWT и возвращают `401 Unauthorized` без токена.
* **JWT Access + httpOnly Refresh Cookie**: ротация токенов, хеширование паролей `bcryptjs`, защита заголовков через `helmet`.

### Zero-SQL (Microsoft SQL Server 2025)
* **Бэкенд не выполняет сырые SQL-запросы** к таблицам. Вся бизнес-логика, фильтрация видимости по ролям, модерация, аудит, уведомления и каскадные операции инкапсулированы в СУБД.
* **17 таблиц** (`schema.sql`), **71 хранимая процедура** (`procedures.sql`) и **5 триггеров** автообновления (`triggers.sql`).
* Единый мост `execProc.js` транслирует прикладные ошибки из хранимых процедур формата `ERR|<HTTP-код>|<сообщение>` в структурированные ответы REST API.

---

## 🏛️ Архитектура системы

```mermaid
graph TD
    subgraph Client ["Клиент и Прокси"]
        Browser["React 18 SPA + Three.js<br/>(3D Ката, Бункай, Студия, Чат)"]
        Nginx["Nginx Reverse Proxy & Cache<br/>(Порты 80 / 8080, Gzip, SPA)"]
        Phones["Смартфоны (1–3 камеры)<br/>HTTPS Gateway :8443 / :8088"]
    end

    subgraph Backend ["Серверные сервисы"]
        NodeAPI["Node.js + Express 4.19<br/>REST API & JWT/RBAC (:5000)"]
        SocketIO["Socket.IO 4.7<br/>(Чаты Додзё и ЛС)"]
        Repo["Repository Layer + execProc.js"]
        MoCap["Python AI MoCap Studio<br/>FastAPI + MediaPipe + OpenCV (:8000)"]
    end

    subgraph Database ["СУБД Microsoft SQL Server 2025 (:1433)"]
        SP["71 хранимая процедура<br/>(sp_Auth_*, sp_Kata_*, sp_Bunkai_*, sp_Admin_*)"]
        Triggers["5 триггеров & ограничения"]
        Tables[("17 таблиц: Users, Roles, Kata, KataSteps,<br/>Bunkai, Comments, ChatRooms, ChatMessages,<br/>Dojos, Friends, Favorites, Notifications, Logs, Backups")]
    end

    Browser --> Nginx
    Nginx --> NodeAPI
    Nginx <--> SocketIO
    Nginx --> MoCap
    Phones --> MoCap

    NodeAPI --> Repo
    SocketIO --> Repo
    Repo --> SP
    SP --> Tables
    Triggers --> Tables
```

---

## 💻 Технологический стек

| Уровень | Технологии | Назначение |
|---|---|---|
| **Frontend** | React `18.3`, Vite `5.3`, React Router `6.24`, Zustand `4.5`, Framer Motion `11.2`, Lucide React | Модульный SPA-интерфейс, ролевые гарды, ленивая загрузка чанков |
| **3D Графика** | Three.js `0.163`, `@react-three/fiber` `8.16`, `@react-three/drei` `9.109` | 3D Додзё, скелетная анимация 60 FPS, эмбусэн, парная симуляция бункай |
| **Backend** | Node.js `18+`, Express `4.19`, Helmet `7.1`, Morgan, Multer, `bcryptjs`, `jsonwebtoken` | REST API, JWT + httpOnly Refresh, загрузка медиа, проксирование MoCap |
| **Real-Time** | Socket.IO `4.7` (Client & Server) | Общий чат, чаты додзё, приватные диалоги, статусы набора |
| **AI MoCap** | Python, FastAPI / Uvicorn, MediaPipe `0.10.14+`, OpenCV `4.8+`, NumPy | Триангуляция 1–3 видеопотоков смартфонов, трекинг позы и кистей рук |
| **База данных** | Microsoft SQL Server `2025`, `mssql` (`12.7`) | Zero-SQL архитектура: 17 таблиц, 71 хранимая процедура, 5 триггеров |
| **Инфраструктура** | Docker Compose (6 контейнеров), Nginx Alpine, HTTPS Gateway, Cloudflare Tunnel | Оркестрация, Gzip-сжатие, долгосрочное HTTP-кэширование, мобильный доступ |

---

## ⚡ Оптимизация производительности и Nginx

* **Above-the-Fold & `LazySection`**: приоритетный рендеринг первого экрана; отложенная гидратация секций ниже линии сгиба через `IntersectionObserver` и динамический `React.lazy()` для тяжёлых 3D-компонентов (`KataSequencer`, `BunkaiMultiAvatarPlayer`, `ModularMotionMixer`).
* **Оптимизация ассетов**: фоновое изображение мастера сжато на ~80% (с `preload fetchpriority="high"`), исключена избыточная фоновая предзагрузка 3D GLB-моделей при старте приложения.
* **Nginx Reverse Proxy & Cache** (`nginx/conf.d/default.conf`):
  * `/assets/*` — `Cache-Control: public, max-age=31536000, immutable` (1 год);
  * `.glb / .gltf / .json / изображения` — кэширование на 30 дней;
  * `index.html` — `no-cache, no-store, must-revalidate`;
  * Единая точка входа для `/api/`, `/socket.io/` и потоков `/studio`, `/cam1..3`, `/ws`.

---

## 🚀 Быстрый старт

### Требования
* **Docker Desktop** (рекомендуемый запуск всего стека в 6 контейнерах)
* либо локально: **Node.js 18+**, **Python 3.10+**, **Microsoft SQL Server**

### Вариант А: Запуск через Docker Compose (6 контейнеров)

```bash
cd bunkai-explorer
docker compose up -d --build
# или через npm:
npm run docker:up
```

Поднимаются 7 контейнеров:
1. `bunkai-explorer-mssql` — Microsoft SQL Server 2025 (порт `1433`)
2. `bunkai-explorer-server` — Node.js Express + Socket.IO API (порт `5000`)
3. `bunkai-explorer-client` — React + Three.js фронтенд (порт `5173`)
4. `bunkai-explorer-nginx` — Nginx Reverse Proxy & HTTP Cache (порты `80`, `8080`)
5. `bunkai-explorer-gateway` — локальный HTTPS-шлюз для камер смартфонов (порт `8443`)
6. `bunkai-explorer-mocap-studio` — Python AI MoCap Studio (порты `8000`, `8088`)
7. `bunkai-explorer-kata-ai` — отдельный AI Kata Analyzer (порт `8100` → `8000`, также `/ai-kata` через Nginx/Vite/gateway)

* **Основной вход (Nginx Production + Cache):** `http://localhost` (или `http://localhost:8080`)
* **Dev-сервер Vite (HMR):** `http://localhost:5173`
* **AI MoCap Studio:** `http://localhost:8000/studio`

### Вариант Б: Инициализация БД вручную (при локальном MSSQL)

```bash
sqlcmd -S localhost -U sa -P '<пароль>' -Q "CREATE DATABASE BunkaiExplorer"
sqlcmd -S localhost -U sa -P '<пароль>' -d BunkaiExplorer -i database/schema.sql
sqlcmd -S localhost -U sa -P '<пароль>' -d BunkaiExplorer -i database/triggers.sql
sqlcmd -S localhost -U sa -P '<пароль>' -d BunkaiExplorer -i database/procedures.sql
```

И локальный запуск всех сервисов одной командой:

```bash
npm run dev
```

---

## 📁 Структура проекта и документация

```
bunkai-explorer/
├── client/                               # Фронтенд (React 18 + Vite + Three.js)
│   ├── public/
│   │   ├── anims/                        # JSON-клипы скелетных анимаций карате
│   │   ├── images/kata/                  # Постеры и схемы 26 ката
│   │   ├── kata_data/                    # Канонические тайминги и события 26 ката
│   │   └── models/                       # 3D-модели (dojo.glb, karateka_lowpoly.glb, karateka_techniques_v4.glb)
│   └── src/
│       ├── api/                          # Axios-клиент и модули REST API
│       ├── components/                   # Переиспользуемые UI-компоненты (LazySection, JapaneseDecor и др.)
│       ├── hooks/                        # Кастомные хуки (useChatSocket)
│       ├── layouts/                      # MainLayout и RouteGuards (Guest-Gating + RBAC)
│       ├── pages/                        # Страницы: Home, Kata, Bunkai, KarateStudio, Dojos, Chat, Friends, Profile, Admin
│       ├── store/                        # Состояние Zustand (authStore)
│       └── three/                        # 3D-движок: TraditionalDojo, KataSequencer, BunkaiMultiAvatarPlayer, bunkaiScenarioEngine
├── database/                             # База данных Microsoft SQL Server (Zero-SQL)
│   ├── schema.sql                        # 17 таблиц, индексы, внешние ключи
│   ├── triggers.sql                      # 5 триггеров автообновления Updated_At
│   ├── procedures.sql                    # 71 хранимая процедура
│   ├── migrations/                       # SQL-миграции
│   └── seed.template.sql                 # Шаблон начального наполнения
├── docs/                                 # Документация, скриншоты, видео и записка
│   ├── Пояснительная_Записка_Пятько.docx # Полная пояснительная записка к проекту
│   ├── api.md                            # Спецификация REST API и Socket.IO событий
│   ├── HEIAN_SHODAN_BUNKAI_MOTION_SPECIFICATION.md # Биомеханическая спецификация 18 шагов бункай
│   ├── SHOTOKAN_V4_REPORT.md             # Отчёт по библиотеке техник и 26 ката (v4)
│   ├── media/                            # GIF и MP4-демонстрации 3D-анимаций ката и бункай
│   └── screenshots/                      # Актуальные скриншоты интерфейса
├── karate_motion_studio/                 # Python AI MoCap Studio (FastAPI + MediaPipe + OpenCV)
├── nginx/                                # Конфигурация Nginx Reverse Proxy и кэширования
├── scripts/                              # Скрипты запуска, SSL/сети, функциональных тестов и аудита
├── server/                               # Бэкенд (Node.js + Express + Socket.IO + mssql)
│   ├── server.js                         # Точка входа HTTP и WebSocket
│   └── src/                              # controllers, db (execProc + Repos), middlewares, routes, services, sockets
├── docker-compose.yml                    # Стек из 6 сервисов
└── README.md                             # Документация проекта
```

---

## 🧪 Проверка и тестирование

```bash
# Функциональные ролевые тесты (guest, user, moderator, admin) при запущенном стеке:
npm run test:functional

# Аудит производительности первого экрана и конфигурации Nginx:
npm run audit:performance

# Юнит-тесты ядра сервера:
node --test server/tests/server_core.test.js
```
