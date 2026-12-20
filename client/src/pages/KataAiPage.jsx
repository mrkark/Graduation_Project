import { useEffect, useMemo, useRef, useState } from 'react';
import { HankoSeal } from '../components/ui/JapaneseDecor';
import { X } from 'lucide-react';
import './KataAiPage.css';

const KATA_OPTIONS = [
  { value: 'Heian Shodan', label: 'Хэйан Шодан · 平安初段' },
  { value: 'Heian Nidan', label: 'Хэйан Нидан · 平安二段' },
  { value: 'Heian Sandan', label: 'Хэйан Сандан · 平安三段' },
  { value: 'Heian Yondan', label: 'Хэйан Ёндан · 平安四段' },
  { value: 'Heian Godan', label: 'Хэйан Годан · 平安五段' },
  { value: 'Tekki Shodan', label: 'Тэкки Шодан · 鉄騎初段' },
  { value: 'Tekki Nidan', label: 'Тэкки Нидан · 鉄騎二段' },
  { value: 'Tekki Sandan', label: 'Тэкки Сандан · 鉄騎三段' },
  { value: 'Bassai Dai', label: 'Бассай-Дай · 披塞大' },
  { value: 'Bassai Sho', label: 'Бассай-Сё · 披塞小' },
  { value: 'Kanku Dai', label: 'Канку-Дай · 観空大' },
  { value: 'Kanku Sho', label: 'Канку-Сё · 観空小' },
  { value: 'Jion', label: 'Дзион · 慈恩' },
  { value: 'Jiin', label: 'Дзиин · 慈陰' },
  { value: 'Jitte', label: 'Дзиттэ · 十手' },
  { value: 'Empi', label: 'Эмпи · 燕飛' },
  { value: 'Hangetsu', label: 'Хангэцу · 半月' },
  { value: 'Gankaku', label: 'Ганкаку · 岩鶴' },
  { value: 'Sochin', label: 'Сочин · 壯鎭' },
  { value: 'Nijushiho', label: 'Нидзюсихо · 二十四歩' },
  { value: 'Meikyo', label: 'Мэйкё · 明鏡' },
  { value: 'Unsu', label: 'Унсу · 雲手' },
  { value: 'Wankan', label: 'Ванкан · 王冠' },
  { value: 'Gojushiho Dai', label: 'Годзюсихо-Дай · 五十四歩大' },
  { value: 'Gojushiho Sho', label: 'Годзюсихо-Сё · 五十四歩小' },
  { value: 'Chinte', label: 'Чинтэ · 珍手' },
];

const SUBSCORE_META = [
  { key: 'expert_normality', title: 'Экспертная форма', note: 'Ошибка автоэнкодера на экспертной выборке', weight: '30%' },
  { key: 'template_similarity', title: 'Сходство с эталоном', note: 'DTW-близость окон к эталонам ката', weight: '20%' },
  { key: 'full_sequence_similarity', title: 'Целостность схемы', note: 'DTW всей последовательности к шаблону', weight: '10%' },
  { key: 'biomechanics', title: 'Биомеханика', note: 'Стойки, корпус, руки, баланс', weight: '15%' },
  { key: 'kime', title: 'Кимэ', note: 'Резкость акцента, торможение и фиксация формы', weight: '15%' },
  { key: 'movement', title: 'Перемещения и руки', note: 'Амплитуда шагов, устойчивость и траектории рук', weight: '10%' },
];

const SEVERITY_LABEL = { high: 'высокая', medium: 'средняя', low: 'низкая' };
const CATEGORY_LABEL = {
  kime: 'кимэ',
  movement: 'перемещения',
  footwork: 'перемещения',
  arms: 'руки',
  biomech: 'биомеханика',
  motion: 'динамика',
};

function fmtTime(sec) {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function fmtSize(bytes) {
  const mb = (Number(bytes) || 0) / (1024 * 1024);
  if (mb >= 1) return `${mb.toFixed(1)} МБ`;
  return `${Math.max(1, Math.round((Number(bytes) || 0) / 1024))} КБ`;
}

function ScoreRing({ value }) {
  const score = Math.max(0, Math.min(100, Number(value) || 0));
  const r = 62;
  const c = 2 * Math.PI * r;
  const tone = score >= 85 ? 'high' : score >= 70 ? 'good' : score >= 55 ? 'mid' : 'low';
  return (
    <div className={`ax-ring ax-ring--${tone}`}>
      <svg viewBox="0 0 148 148" role="img" aria-label={`Итоговая оценка ${score} из 100`}>
        <circle cx="74" cy="74" r={r} className="ax-ring__track" />
        <circle
          cx="74"
          cy="74"
          r={r}
          className="ax-ring__val"
          strokeDasharray={`${(c * score) / 100} ${c}`}
          transform="rotate(-90 74 74)"
        />
      </svg>
      <div className="ax-ring__label">
        <strong>{Math.round(score * 10) / 10}</strong>
        <span>из 100</span>
      </div>
    </div>
  );
}

function issueMetrics(issue) {
  const m = issue?.metrics || {};
  const parts = [];
  if (m.local_deviation_rel != null) parts.push(`отклонение ×${m.local_deviation_rel}`);
  if (m.peak_local_cost != null) parts.push(`пик ${m.peak_local_cost}`);
  if (m.z_score != null) parts.push(`z = ${m.z_score}`);
  if (m.value != null && m.reference_mean != null) parts.push(`факт ${m.value} / эталон ${m.reference_mean}`);
  if (m.score != null) parts.push(`балл ${m.score}`);
  if (m.dtw_top3_distance != null) parts.push(`DTW ${m.dtw_top3_distance}`);
  if (m.windows_affected != null && m.windows_affected > 1) parts.push(`окон: ${m.windows_affected}`);
  return parts;
}

function IssueCard({ issue, kind }) {
  const sev = issue.severity || 'medium';
  const isScheme = kind === 'scheme';
  const phase = Array.isArray(issue.phase_pct) ? issue.phase_pct : null;
  const metrics = issueMetrics(issue);
  const categoryLabel = isScheme ? 'схема' : (CATEGORY_LABEL[issue.category] || 'исполнение');
  return (
    <article className={`ax-issue ax-issue--${sev}`}>
      <div className="ax-issue__rail" aria-hidden="true" />
      <div className="ax-issue__body">
        <div className="ax-issue__top">
          <div className="ax-issue__chips">
            <span className={`ax-chip ${isScheme ? 'ax-chip--scheme' : 'ax-chip--exec'}`}>
              {categoryLabel}
            </span>
            <span className={`ax-chip ax-chip--sev ax-chip--sev-${sev}`}>{SEVERITY_LABEL[sev] || sev}</span>
          </div>
          <span className="ax-issue__time">
            {Number(issue.start_sec).toFixed(1)}–{Number(issue.end_sec).toFixed(1)} с
            {phase && <em> · фаза {phase[0]}–{phase[1]}%</em>}
          </span>
        </div>
        <p className="ax-issue__msg">{issue.message}</p>
        {issue.recommendation && (
          <p className="ax-issue__rec"><span>Рекомендация</span>{issue.recommendation}</p>
        )}
        {metrics.length > 0 && (
          <div className="ax-issue__metrics">
            {metrics.map((m) => <span key={m}>{m}</span>)}
          </div>
        )}
      </div>
    </article>
  );
}

export default function KataAiPage() {
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [kata, setKata] = useState('');
  const [preset, setPreset] = useState('quality');
  const [maxSeconds, setMaxSeconds] = useState(90);
  const [dragOver, setDragOver] = useState(false);
  const [loading, setLoading] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);
  const [resultInfo, setResultInfo] = useState(null);
  const [issueFilter, setIssueFilter] = useState('all');
  const [health, setHealth] = useState({ state: 'checking', text: 'проверка AI…' });
  const inputRef = useRef(null);
  const timerRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    fetch('/ai-kata/health')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((d) => {
        if (cancelled) return;
        if (d.status === 'ok' && d.model_loaded) setHealth({ state: 'ok', text: `AI готов · ${d.num_katas || 26} ката` });
        else setHealth({ state: 'warn', text: 'AI ограниченно доступен' });
      })
      .catch(() => {
        if (!cancelled) setHealth({ state: 'down', text: 'AI-сервис недоступен' });
      });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previewUrl]);

  useEffect(() => () => { if (timerRef.current) clearInterval(timerRef.current); }, []);

  const issues = useMemo(() => {
    const raw = result?.issues || {};
    return {
      scheme: Array.isArray(raw.scheme) ? raw.scheme : [],
      execution: Array.isArray(raw.execution) ? raw.execution : [],
    };
  }, [result]);

  const issueFilterCounts = useMemo(() => {
    const counts = {
      all: issues.scheme.length + issues.execution.length,
      scheme: issues.scheme.length,
      kime: 0,
      movement: 0,
      arms: 0,
      biomech: 0,
    };
    for (const it of issues.execution) {
      const cat = it.category || 'biomech';
      if (cat === 'kime') counts.kime += 1;
      else if (cat === 'movement' || cat === 'footwork') counts.movement += 1;
      else if (cat === 'arms') counts.arms += 1;
      else counts.biomech += 1;
    }
    return counts;
  }, [issues]);

  const filteredExecutionIssues = useMemo(() => {
    if (issueFilter === 'all') return issues.execution;
    if (issueFilter === 'scheme') return [];
    return issues.execution.filter((it) => {
      const cat = it.category || 'biomech';
      if (issueFilter === 'movement') return cat === 'movement' || cat === 'footwork';
      if (issueFilter === 'biomech') return !['kime', 'movement', 'footwork', 'arms'].includes(cat);
      return cat === issueFilter;
    });
  }, [issues.execution, issueFilter]);

  const loadingStage = elapsed < 2 ? 0 : elapsed < 6 ? 1 : elapsed < 12 ? 2 : 3;

  function pickFile(next) {
    if (!next) return;
    const looksVideo = (next.type && next.type.startsWith('video/')) || /\.(mp4|mov|mkv|avi|webm|m4v)$/i.test(next.name || '');
    if (!looksVideo) {
      setError('Нужен видеофайл: MP4, MOV, MKV, AVI или WebM.');
      return;
    }
    if (next.size > 600 * 1024 * 1024) {
      setError('Файл больше 600 МБ. Обрежьте видео или уменьшите качество.');
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(next);
    setPreviewUrl(URL.createObjectURL(next));
    setResult(null);
    setResultInfo(null);
    setIssueFilter('all');
    setError(null);
    setElapsed(0);
  }

  function clearFile() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(null);
    setPreviewUrl(null);
    setResult(null);
    setResultInfo(null);
    setIssueFilter('all');
    setError(null);
    setElapsed(0);
    if (inputRef.current) inputRef.current.value = '';
  }

  async function runAnalysis() {
    if (!file || loading) {
      if (!file) setError('Сначала выберите видео с исполнением ката.');
      return;
    }
    setError(null);
    setResult(null);
    setResultInfo(null);
    setIssueFilter('all');
    setLoading(true);
    setElapsed(0);
    const started = performance.now();
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setElapsed((performance.now() - started) / 1000);
    }, 250);

    const fast = preset === 'fast';
    const params = new URLSearchParams({
      filename: file.name || 'kata.mp4',
      sample_fps: fast ? '6' : '10',
      max_width: fast ? '480' : '640',
      max_seconds: String(maxSeconds),
    });
    if (kata) params.set('kata', kata);

    try {
      const response = await fetch(`/ai-kata/analyze?${params.toString()}`, {
        method: 'POST',
        headers: { 'Content-Type': file.type || 'video/mp4' },
        body: file,
      });
      let data = null;
      const ctype = response.headers.get('content-type') || '';
      if (ctype.includes('application/json')) {
        data = await response.json().catch(() => null);
      }
      if (!response.ok) {
        const detail = data?.detail;
        const msg = typeof detail === 'string'
          ? detail
          : Array.isArray(detail)
            ? detail.map((d) => d.msg || JSON.stringify(d)).join('; ')
            : `Сервис вернул ошибку ${response.status}`;
        throw new Error(msg);
      }
      const secs = (performance.now() - started) / 1000;
      setResult(data);
      setResultInfo({ elapsed: secs, filename: file.name, size: file.size, preset, maxSeconds });
    } catch (err) {
      setError(err?.message || 'Не удалось выполнить анализ видео.');
    } finally {
      if (timerRef.current) clearInterval(timerRef.current);
      setElapsed((performance.now() - started) / 1000);
      setLoading(false);
    }
  }

  const videoMeta = result?.video || {};
  const subscores = result?.subscores || {};
  const top3 = Array.isArray(result?.kata_top3) ? result.kata_top3 : [];
  const windows = Array.isArray(result?.windows) ? result.windows : [];
  const feedback = Array.isArray(result?.feedback) ? result.feedback : [];

  return (
    <div className="container ax-page">
      <header className="ax-head">
        <div>
          <span className="ax-label">AI · 解析 · разбор техники по видео</span>
          <h1 className="ax-title">AI-лаборатория ката</h1>
          <p className="ax-sub">
            Загрузите видео исполнения с любого ракурса (включая боковую камеру ~45°) — MediaPipe Pose
            извлечёт 3D-скелет, модель скомпенсирует угол камеры и оценит форму, схему, кимэ, перемещения
            и руки. В отчёте: общий балл, 6 компонентов, ошибки схемы и недочёты исполнения с интервалами.
          </p>
        </div>
        <div className="ax-head__side">
          <HankoSeal text="解析" size="md" variant="vermilion" shape="square" />
          <span className={`ax-status ax-status--${health.state}`}>
            <i aria-hidden="true" />
            {health.text}
          </span>
        </div>
      </header>

      <div className="ax-grid">
        {/* ── Upload / config panel ─────────────────────────────────────── */}
        <aside className="ax-panel">
          <div className="ax-panel__head">
            <span className="ax-label">Видео и параметры</span>
            <span className="ax-panel__num">入力</span>
          </div>

          <div
            className={`ax-drop ${dragOver ? 'is-dragover' : ''} ${file ? 'has-file' : ''}`}
            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={(e) => { e.preventDefault(); setDragOver(false); }}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              const dropped = e.dataTransfer?.files?.[0];
              if (dropped) pickFile(dropped);
            }}
          >
            <input
              ref={inputRef}
              id="ax-file-input"
              type="file"
              accept="video/mp4,video/quicktime,video/webm,video/x-matroska,video/avi,.mp4,.mov,.mkv,.avi,.webm,.m4v"
              className="ax-drop__input"
              onChange={(e) => { if (e.target.files?.[0]) pickFile(e.target.files[0]); }}
            />
            {!file ? (
              <div className="ax-drop__empty">
                <span className="ax-drop__kanji" aria-hidden="true">型</span>
                <strong>Перетащите видео сюда</strong>
                <span>или выберите файл с компьютера / телефона</span>
                <button type="button" className="btn btn-subtle btn-sm" onClick={() => inputRef.current?.click()}>
                  Выбрать видео
                </button>
                <em>MP4 · MOV · WebM · до 600 МБ</em>
              </div>
            ) : (
              <div className="ax-file">
                {previewUrl && (
                  <video className="ax-file__preview" src={previewUrl} muted playsInline preload="metadata" controls={false} />
                )}
                <div className="ax-file__meta">
                  <strong title={file.name}>{file.name}</strong>
                  <span>{fmtSize(file.size)} · {previewUrl ? 'готово к разбору' : 'видео выбрано'}</span>
                  <div className="ax-file__actions">
                    <button type="button" className="ax-linkbtn" onClick={() => inputRef.current?.click()}>Заменить</button>
                    <button type="button" className="ax-linkbtn ax-linkbtn--danger" onClick={clearFile}>
                      <X size={12} /> Убрать
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="ax-fields">
            <label className="ax-field">
              <span>Ката</span>
              <select value={kata} onChange={(e) => setKata(e.target.value)}>
                <option value="">Определить автоматически</option>
                {KATA_OPTIONS.map((k) => (
                  <option key={k.value} value={k.value}>{k.label}</option>
                ))}
              </select>
              <small>Если знаете ката — укажите его: распознавание станет точнее, а оценка схемы пойдёт по нужному эталону.</small>
            </label>

            <div className="ax-field">
              <span>Режим анализа</span>
              <div className="ax-segmented" role="group" aria-label="Режим анализа">
                <button
                  type="button"
                  className={preset === 'fast' ? 'is-active' : ''}
                  onClick={() => setPreset('fast')}
                >
                  Быстрый <em>6 FPS · 480p</em>
                </button>
                <button
                  type="button"
                  className={preset === 'quality' ? 'is-active' : ''}
                  onClick={() => setPreset('quality')}
                >
                  Точный <em>10 FPS · 640p</em>
                </button>
              </div>
            </div>

            <label className="ax-field">
              <span>Длительность фрагмента</span>
              <select value={maxSeconds} onChange={(e) => setMaxSeconds(Number(e.target.value))}>
                <option value={45}>До 45 секунд</option>
                <option value={90}>До 90 секунд</option>
                <option value={120}>До 120 секунд</option>
              </select>
              <small>Анализируется начало видео. Для полного ката лучше загрузить ролик целиком до 90–120 секунд.</small>
            </label>
          </div>

          {error && (
            <div className="ax-error" role="alert">
              <strong>Не удалось выполнить разбор</strong>
              <span>{error}</span>
            </div>
          )}

          <button
            type="button"
            className="btn btn-primary ax-run"
            disabled={loading || !file}
            onClick={runAnalysis}
          >
            {loading ? `Анализируем… ${fmtTime(elapsed)}` : 'Разобрать ката'}
            {!loading && <span aria-hidden="true">→</span>}
          </button>

          <p className="ax-panel__note">
            Видео обрабатывается внутри контейнера Bunkai Explorer и не отправляется во внешние сервисы.
          </p>
        </aside>

        {/* ── Stage: empty / loading / result ───────────────────────────── */}
        <section className="ax-stage" aria-live="polite">
          {loading ? (
            <div className="ax-loading">
              <div className="ax-loading__enso" aria-hidden="true" />
              <span className="ax-label">идет разбор · {fmtTime(elapsed)}</span>
              <h2>Читаем форму по кадрам</h2>
              <p>MediaPipe Pose извлекает 33 точки скелета, затем модель сравнивает движение с эталонами Шотокан и биомеханикой ката.</p>
              <div className="ax-loading__steps">
                {[
                  'Видео загружено',
                  'Скелет и ракурс ±45°',
                  'Сверка с эталонами',
                  'Диагностика кимэ и ошибок',
                ].map((label, idx) => (
                  <span
                    key={label}
                    className={idx < loadingStage ? 'is-done' : idx === loadingStage ? 'is-active' : ''}
                  >
                    {idx < loadingStage ? '✓ ' : idx === loadingStage ? '● ' : ''}
                    {label}
                  </span>
                ))}
              </div>
            </div>
          ) : result ? (
            <div className="ax-result">
              <div className="ax-scorecard">
                <div className="ax-scorecard__top">
                  <div>
                    <span className="ax-label">Отчёт AI-анализа</span>
                    <h2 className="ax-scorecard__kata">{result.resolved_kata || 'Ката'}</h2>
                    <div className="ax-scorecard__badges">
                      <span className={`ax-badge ax-badge--grade ax-badge--${result.grade === 'отлично' ? 'high' : result.grade === 'хорошо' ? 'good' : result.grade === 'удовлетворительно' ? 'mid' : 'low'}`}>
                        {result.grade || '—'}
                      </span>
                      {result.kata_source === 'specified' && <span className="ax-badge">ката указано вручную</span>}
                      {result.predicted_kata && result.predicted_kata !== result.resolved_kata && (
                        <span className="ax-badge ax-badge--muted">авто: {result.predicted_kata}</span>
                      )}
                    </div>
                  </div>
                  <div className="ax-scorecard__meta">
                    <button type="button" className="ax-linkbtn" onClick={clearFile}>
                      Разобрать другое видео
                    </button>
                    {resultInfo && (
                      <>
                        <span>{resultInfo.filename}</span>
                        <span>{fmtSize(resultInfo.size)} · {fmtTime(resultInfo.elapsed)}</span>
                      </>
                    )}
                    {videoMeta.duration_s != null && (
                      <span>видео {Number(videoMeta.duration_s).toFixed(1)} с · кадры {videoMeta.frames_processed || 0}</span>
                    )}
                    {videoMeta.view_correction_deg != null && (
                      <span>
                        ракурс: {Math.abs(Number(videoMeta.view_correction_deg)) > 0.1
                          ? `поправка ${Number(videoMeta.view_correction_deg) > 0 ? '+' : ''}${Number(videoMeta.view_correction_deg)}°`
                          : 'камера спереди (0°)'}
                      </span>
                    )}
                  </div>
                </div>

                <div className="ax-scorecard__main">
                  <ScoreRing value={result.overall_score} />
                  <div className="ax-scorecard__summary">
                    <p className="ax-scorecard__verdict">
                      {result.grade === 'отлично'
                        ? 'Техника уверенно близка к экспертному соревновательному паттерну Шотокан.'
                        : result.grade === 'хорошо'
                          ? 'Крепкое исполнение; есть отдельные зоны, где форма расходится с эталоном.'
                          : result.grade === 'удовлетворительно'
                            ? 'База читается, но есть заметные отклонения по схеме или биомеханике.'
                            : 'Исполнение заметно отличается от экспертного паттерна — стоит разобрать ключевые фрагменты.'}
                    </p>
                    {result.kata_source === 'specified' && result.predicted_kata && result.predicted_kata !== result.resolved_kata ? (
                      <div className="ax-top3 ax-top3--note">
                        <span className="ax-top3__label">Ката указано вручную</span>
                        <p>
                          Автоопределение по загруженному фрагменту предположило «{result.predicted_kata}»
                          {' '}({Math.round((Number(result.kata_confidence) || 0) * 100)}%). На коротких клипах оно может
                          ошибаться — оценка идёт по выбранному эталону «{result.resolved_kata}».
                        </p>
                      </div>
                    ) : top3.length > 0 && (
                      <div className="ax-top3">
                        <span className="ax-top3__label">Ближайшие формы</span>
                        <div className="ax-top3__chips">
                          {top3.map((t) => (
                            <span key={t.kata} className={t.kata === result.resolved_kata ? 'is-current' : ''}>
                              {t.kata} <em>{Math.round((Number(t.probability) || 0) * 100)}%</em>
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                    <dl className="ax-video-meta">
                      <div><dt>Детекция</dt><dd>{Math.round((videoMeta.detection_rate || 0) * 100)}%</dd></div>
                      <div><dt>Окна</dt><dd>{result.windows_analyzed || windows.length}</dd></div>
                      <div><dt>Разрешение</dt><dd>{videoMeta.width || '—'}×{videoMeta.height || '—'}</dd></div>
                    </dl>
                  </div>
                </div>
              </div>

              <div className="ax-subscores">
                {SUBSCORE_META.map((s) => {
                  const val = Math.max(0, Math.min(100, Number(subscores[s.key]) || 0));
                  return (
                    <div key={s.key} className="ax-subscore">
                      <div className="ax-subscore__top">
                        <strong>{s.title}</strong>
                        <span className="ax-subscore__val">{Math.round(val * 10) / 10}</span>
                      </div>
                      <div className="ax-subscore__bar"><i style={{ width: `${val}%` }} /></div>
                      <div className="ax-subscore__note"><span>{s.note}</span><em>вес {s.weight}</em></div>
                    </div>
                  );
                })}
              </div>

              {issueFilterCounts.all > 0 && (
                <div className="ax-filter-row" role="tablist" aria-label="Фильтр ошибок по категориям">
                  {[
                    ['all', 'Все', issueFilterCounts.all],
                    ['scheme', 'Схема', issueFilterCounts.scheme],
                    ['kime', 'Кимэ', issueFilterCounts.kime],
                    ['movement', 'Перемещения', issueFilterCounts.movement],
                    ['arms', 'Руки', issueFilterCounts.arms],
                    ['biomech', 'Биомеханика', issueFilterCounts.biomech],
                  ]
                    .filter(([key, , cnt]) => key === 'all' || cnt > 0)
                    .map(([key, label, cnt]) => (
                      <button
                        key={key}
                        type="button"
                        role="tab"
                        aria-selected={issueFilter === key}
                        className={`ax-filter-chip ${issueFilter === key ? 'is-active' : ''}`}
                        onClick={() => setIssueFilter(key)}
                      >
                        {label} <em>{cnt}</em>
                      </button>
                    ))}
                </div>
              )}

              {(issueFilter === 'all' || issueFilter === 'scheme') && (
              <div className="ax-section">
                <div className="ax-section__head">
                  <div>
                    <span className="ax-label">Схема ката · выравнивание с эталоном</span>
                    <h3>Расхождения схемы <span>{issues.scheme.length}</span></h3>
                  </div>
                  {result.scheme_analysis && (
                    <span className="ax-section__hint">
                      DTW {Number(result.scheme_analysis.full_sequence_distance).toFixed(3)} · эталонов: {result.scheme_analysis.templates_compared}
                    </span>
                  )}
                </div>
                {issues.scheme.length === 0 ? (
                  <div className="ax-clean">
                    <span className="ax-clean__mark" aria-hidden="true">✓</span>
                    <div>
                      <strong>Выраженных расхождений схемы не найдено</strong>
                      <p>Последовательность движений близка к эталону выбранной формы. Локальные зоны риска не превысили порог.</p>
                    </div>
                  </div>
                ) : (
                  <div className="ax-issues">
                    {issues.scheme.map((it, i) => <IssueCard key={`${it.code}-${it.start_sec}-${i}`} issue={it} kind="scheme" />)}
                  </div>
                )}
                {result.scheme_analysis?.method && (
                  <p className="ax-footnote">{result.scheme_analysis.method}</p>
                )}
              </div>
              )}

              {issueFilter !== 'scheme' && (
              <div className="ax-section">
                <div className="ax-section__head">
                  <div>
                    <span className="ax-label">Исполнение · биомеханика и динамика</span>
                    <h3>Недочёты исполнения <span>{filteredExecutionIssues.length}</span></h3>
                  </div>
                </div>
                {filteredExecutionIssues.length === 0 ? (
                  <div className="ax-clean">
                    <span className="ax-clean__mark" aria-hidden="true">✓</span>
                    <div>
                      <strong>{issueFilter === 'all' ? 'Существенных недочётов исполнения не найдено' : 'В выбранной категории замечаний нет'}</strong>
                      <p>Ключевые биомеханические показатели близки к экспертной выборке ката.</p>
                    </div>
                  </div>
                ) : (
                  <div className="ax-issues">
                    {filteredExecutionIssues.map((it, i) => <IssueCard key={`${it.code}-${it.start_sec}-${i}`} issue={it} kind="execution" />)}
                  </div>
                )}
              </div>
              )}

              {windows.length > 0 && (
                <div className="ax-section">
                  <div className="ax-section__head">
                    <div>
                      <span className="ax-label">Окна анализа · 6.4 с</span>
                      <h3>Карта формы по времени</h3>
                    </div>
                  </div>
                  <div className="ax-windows">
                    {windows.map((w, i) => {
                      const sc = Number(w?.scores?.overall) || 0;
                      const tone = sc >= 85 ? 'high' : sc >= 70 ? 'good' : sc >= 55 ? 'mid' : 'low';
                      return (
                        <div key={`${w.start_sec}-${i}`} className={`ax-window ax-window--${tone}`}>
                          <div className="ax-window__bar"><i style={{ height: `${Math.max(8, Math.min(100, sc))}%` }} /></div>
                          <strong>{Math.round(sc)}</strong>
                          <span>{Number(w.start_sec).toFixed(0)}–{Number(w.end_sec).toFixed(0)} с</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {feedback.length > 0 && (
                <div className="ax-feedback">
                  <span className="ax-label">Краткий разбор</span>
                  <ul>
                    {feedback.slice(0, 6).map((f, i) => <li key={i}>{f}</li>)}
                  </ul>
                  <p className="ax-footnote">
                    Оценка — техническая мера близости к экспертному соревновательному паттерну, а не официальный судейский балл WKF/JKA.
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div className="ax-placeholder">
              <div className="ax-placeholder__kanji" aria-hidden="true">解析</div>
              <span className="ax-label">как это работает</span>
              <h2>От видео — к карте ошибок</h2>
              <p className="ax-placeholder__lead">
                Выберите ролик с исполнением ката и запустите разбор. Камера может стоять под углом
                (до ±45°): сервис оценит 3D-скелет, подберёт поправку ракурса и разберёт форму, схему,
                кимэ, перемещения и руки. Обработка идёт на CPU внутри отдельного контейнера
                Bunkai Explorer: обычно 10–30 секунд на 30–90 секунд видео.
              </p>
              <ol className="ax-steps">
                <li>
                  <span>01</span>
                  <div>
                    <strong>Скелет и нормализация</strong>
                    <p>MediaPipe Pose извлекает 33 точки, скелет приводится к системе координат тела.</p>
                  </div>
                </li>
                <li>
                  <span>02</span>
                  <div>
                    <strong>Распознавание и сверка с эталоном</strong>
                    <p>DTW-выравнивание по 26 каноническим формам определяет ката и находит расхождения схемы по времени и фазе.</p>
                  </div>
                </li>
                <li>
                  <span>03</span>
                  <div>
                    <strong>Биомеханика, кимэ и перемещения</strong>
                    <p>Стойки, корпус, руки, баланс, резкость акцента с фиксацией формы и амплитуда шагов сравниваются со статистикой ката; формируются интервалы недочётов и рекомендации.</p>
                  </div>
                </li>
              </ol>
              <div className="ax-tip">
                <span aria-hidden="true">◆</span>
                <p>Совет: для уверенного распознавания загружайте полное видео ката. Если форма известна — выберите её в поле «Ката» слева.</p>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
