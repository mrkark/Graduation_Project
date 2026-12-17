import { Link } from 'react-router-dom';
import { HankoSeal } from '../components/ui/JapaneseDecor';

export default function NotFoundPage() {
  return (
    <div
      className="container"
      style={{
        minHeight: '62vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        textAlign: 'center',
        gap: '1rem',
        padding: '3rem 1rem',
      }}
    >
      <HankoSeal text="無" size="xl" variant="vermilion" shape="square" title="Пустота · Му" />
      <h1 style={{ fontFamily: 'var(--font-display)', fontSize: '2.5rem', margin: 0, color: 'var(--text-primary)' }}>
        404 · Свиток не найден
      </h1>
      <p style={{ color: 'var(--text-muted)', maxWidth: 480, margin: 0, fontSize: '0.95rem' }}>
        Запрашиваемая страница отсутствует на татами. Вернитесь в главный зал Додзё.
      </p>
      <Link to="/" className="btn btn-primary" style={{ marginTop: '0.5rem' }}>
        Вернуться в Зал Додзё →
      </Link>
    </div>
  );
}
