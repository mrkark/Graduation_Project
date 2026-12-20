import { Link } from 'react-router-dom';

function getBeltColor(kyuLevel) {
  const s = String(kyuLevel || '').toLowerCase();
  if (s.includes('дан') || s.includes('dan') || s.includes('черн')) return '#c8d6e6';
  if (s.includes('корич') || s.includes('1 ') || s.includes('2 ') || s.includes('3 ')) return '#9C6238';
  if (s.includes('син') || s.includes('фиол') || s.includes('4 ') || s.includes('5 ')) return '#4C7BD9';
  if (s.includes('зел') || s.includes('оранж') || s.includes('6 ') || s.includes('7 ')) return '#5da89a';
  return '#E8E3DC';
}

export default function KataCard({ kata }) {
  const beltColor = getBeltColor(kata?.kyuLevel);
  const stepsCount = Array.isArray(kata?.steps) ? kata.steps.length : kata?.stepsCount || 0;

  return (
    <Link to={`/kata/${kata.id}`} className="kata-card">
      <div className="kata-card-obi" style={{ background: beltColor }} />
      <div className="kata-card-thumb" style={{ backgroundImage: `url(${kata.thumbnailUrl || '/assets/budo/kata_gedan.jpg'})` }}>
        <div className="kata-card-scrim" />
        <span className="kata-card-badge">{kata.kyuLevel || 'Шотокан'}</span>
      </div>
      <div className="kata-card-body">
        <div className="kata-card-head">
          <h3 className="kata-card-title">{kata.name}</h3>
          {kata.nameJp && <span className="kata-card-jp">{kata.nameJp}</span>}
        </div>
        <p className="kata-card-meta">
          <span>{kata.style || 'Шотокан'}{stepsCount ? ` · ${stepsCount} шагов` : ''}</span>
          <span className="kata-card-cta">Открыть 3D →</span>
        </p>
      </div>
    </Link>
  );
}
