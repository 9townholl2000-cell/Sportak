import { Link } from 'react-router-dom';

export function Spinner() {
  return <div className="spinner" role="status" aria-label="Загрузка" />;
}

export function SkeletonGrid({ count = 8 }) {
  return (
    <div className="grid">
      {Array.from({ length: count }).map((_, i) => <div key={i} className="card skeleton" />)}
    </div>
  );
}

export function Empty({ icon: Icon, title, text, action }) {
  return (
    <div className="empty">
      {Icon && <div className="empty__icon"><Icon size={34} /></div>}
      <h3>{title}</h3>
      {text && <p className="muted">{text}</p>}
      {action && <Link to={action.to} className="btn btn--dark">{action.label}</Link>}
    </div>
  );
}

export function Alert({ children, tone = 'error' }) {
  if (!children) return null;
  return <div className={`alert alert--${tone}`}>{children}</div>;
}

export function StatusBadge({ status, map }) {
  const s = map[status];
  return <span className={`status status--${s.tone}`}>{s.label}</span>;
}

export function Breadcrumbs({ items }) {
  return (
    <nav className="crumbs">
      <Link to="/">Главная</Link>
      {items.map((it, i) => (
        <span key={i}>
          <span className="crumbs__sep">/</span>
          {it.to ? <Link to={it.to}>{it.label}</Link> : <span>{it.label}</span>}
        </span>
      ))}
    </nav>
  );
}
