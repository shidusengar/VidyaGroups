import { Link } from 'react-router-dom';

/**
 * BusinessCard — clickable card on the Home page grid.
 */
export default function BusinessCard({
  to,
  icon,
  logoClass,
  name,
  sub,
  accent,
  desc,
  linkLabel,
  linkColor,
  onClick,
}) {
  return (
    <div
      className="biz-card"
      style={{ '--card-accent': accent }}
      onClick={onClick}
    >
      <div className="biz-card-header">
        <div className={`biz-logo ${logoClass}`}>
          <div className="biz-logo-mark">{icon}</div>
          <div className="biz-logo-name">
            {name}
            <small>{sub}</small>
          </div>
        </div>
      </div>
      <p>{desc}</p>
      {to ? (
        <Link
          to={to}
          className="biz-card-link"
          style={{ color: linkColor, textDecoration: 'none' }}
          onClick={(e) => {
            e.stopPropagation();
            if (typeof window !== 'undefined') {
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }
          }}
        >
          {linkLabel}
        </Link>
      ) : (
        <span className="biz-card-link" style={{ color: linkColor }}>
          {linkLabel}
        </span>
      )}
    </div>
  );
}
