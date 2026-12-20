# AI Kata Analyzer (kata-ai)

Отдельный AI-сервис в составе `bunkai-explorer` для технического анализа исполнения ката Шотокан (все 26 ката) по видео. Работает в собственном контейнере **`bunkai-explorer-kata-ai`** (сервис `kata-ai` в корневом `docker-compose.yml`), доступен напрямую на `http://localhost:8100` и через прокси `/ai-kata/...` на Nginx (`80`/`8080`), Vite (`5173`) и HTTPS-шлюзе (`8443`).

## Что анализирует

1. **MediaPipe Pose 0.10.21 (pretrained, CPU)** извлекает 33 точки (`x,y,z,visibility`) с частотой до 10 FPS.
2. **Компенсация ракурса камеры.** 3D-скелет (`x,y,z`) поворачивается вокруг вертикальной оси; для видео с камеры под углом перебираются поправки `{-45°, -22.5°, 0°, +22.5°, +45°}` и по DTW-шаблонам выбирается вид, лучше всего совпадающий с эталонами ката. Это позволяет уверенно анализировать боковые/диагональные ракурсы (например, камера под 45°).
3. **Автоопределение ката** по 128-кадровым pose-шаблонам (65 шаблонов из train+val, 26 классов) с опциональной фиксацией `kata`.
4. **6 компонентов общей оценки 0–100:**
   - `expert_normality` (0.30) — ошибка viewpoint-аугментированного MLP-автоэнкодера (`1472 → 96 → 24 → 96 → 1472`, обучен на окнах 0° и ±45° + зеркала);
   - `template_similarity` (0.20) — top-3 DTW-расстояние окон к эталонам своего ката;
   - `full_sequence_similarity` (0.10) — DTW всей последовательности к шаблону ката;
   - `biomechanics` (0.15) — стойки, корпус, руки, равновесие;
   - `kime` (0.15) — резкость акцента, торможение и удержание формы после акцента, фиксация стойки/рук/корпуса в кимэ;
   - `movement` (0.10) — амплитуда шагов и перемещений, боковая устойчивость, скорость/амплитуда/плавность рук, высота кистей.
5. **Ошибки схемы** (`issues.scheme`): локальные интервалы расхождения с эталоном (`start_sec`/`end_sec`), фаза эталона в процентах, severity, рекомендация.
6. **Недочёты исполнения** (`issues.execution`) с категориями `kime / movement / footwork / arms / biomech / motion`: `weak_kime`, `short_footwork`, `excessive_footwork`, `footwork_sway`, `slow_movement`, `slow_arms`, `arm_motion_excessive`, `small_arm_amplitude`, `overextended_arm_amplitude`, `jerky_arm_motion`, `guard_dropped` и биомеханические коды (стойки, локти, кисти, корпус, баланс).

## Обучение и метрики

- Датасет: **91 видео** взрослых соревновательных выступлений Шотокан (WKF World, Karate1 Premier League, JKA/JKS/KWF/SKIF и др.), 3–5 видео на каждое из 26 ката; split по видео: 39 train / 26 val / 26 test.
- Окна 6.4 с (10 FPS, stride 1.6 с), 4224 окна; аугментированное обучение автоэнкодера — 10312 примеров (3 ракурса × mirror).
- На 26 отложенных тестовых видео (по одному на ката):
  - автоопределение ката: **top-1 76.9% (20/26)**, **top-3 80.8% (21/26)**;
  - средняя оценка чистых экспертных окон: **87.7**;
  - ROC-AUC clean vs mixed: **0.937**; clean vs jitter: **0.950**;
  - средний балл при съёмке под **+45°** и **−45°**: точность распознавания **20/26 / 21/26 top-3** (не изменилась), компенсация ракурса точная в **100%** случаев, оценки на контрольной выборке совпадают с 0° до десятых;
- Подробные отчёты: `ai-kata-analyzer/docs/TESTING_ALL_26.md`, `ai-kata-analyzer/docs/viewpoint_robustness.json`.

## API

```bash
GET  /ai-kata/health
GET  /ai-kata/model-info
POST /ai-kata/analyze?filename=kata.mp4&max_seconds=90&kata=Kanku%20Dai
     body: raw binary video (Content-Type: video/mp4)
     query: filename, sample_fps, start_sec, end_sec, max_seconds, max_width, kata
```

Ответ содержит `overall_score`, `grade`, `subscores` (6 компонентов), `issues.scheme`, `issues.execution` (с `category`), `feedback`, `windows`, `view_analysis` (поправка ракурса и кандидаты), `video` (включая `view_correction_deg`).

## Docker

```bash
cd bunkai-explorer
docker compose up -d --build
docker compose ps
curl http://localhost:8100/ai-kata/health
```

`Dockerfile` использует локальный базовый образ `bunkai-explorer-mocap-studio:latest` (MediaPipe 0.10.21, OpenCV, NumPy<2, FastAPI, Uvicorn). Для автономной сборки без базового образа используйте `Dockerfile.standalone`.

> Оценка — техническая мера близости к экспертному соревновательному паттерну, а не официальный судейский балл WKF/JKA.
