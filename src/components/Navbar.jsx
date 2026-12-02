import { PhoneCall } from 'lucide-react';
import { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import VidyaLogo from './Logo';

const NAV_ITEMS = [
  { id: '/',        label: 'Home',    newTab: false },
  { id: '/solar',   label: 'Solar',   newTab: true  },
  { id: '/hostel',  label: 'Hostel',  newTab: true  },
  { id: '/mess',    label: 'Mess',    newTab: true  },
  { id: '/library', label: 'Library', newTab: true  },
  { id: '/contact', label: 'Contact', newTab: false },
];

export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const navigate = useNavigate();

  const go = (path) => {
    navigate(path);
    setMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavClick = () => {
    setMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <nav>
      {/* ── Logo ── */}
      <div className="nav-logo" onClick={() => go('/')}>
        {/* Circle badge: green-dark→green-main gradient + gold ring + white SVG logo */}
        <VidyaLogo size={44} variant="circle" />

        <div className="nav-logo-text">
          Vidya Groups
          <small>Ghaziabad, UP</small>
        </div>
      </div>

      {/* ── Nav Links ── */}
      <ul className={`nav-center${menuOpen ? ' open' : ''}`}>
        {NAV_ITEMS.map((item) => (
          <li key={item.id}>
            {item.newTab ? (
              <NavLink
                to={item.id}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setMenuOpen(false)}
              >
                {item.label}
              </NavLink>
            ) : (
              <NavLink
                to={item.id}
                onClick={handleNavClick}
              >
                {item.label}
              </NavLink>
            )}
          </li>
        ))}
      </ul>

      {/* ── Right ── */}
      <div className="nav-right">
        <a href="tel:+919999993069" className="btn-call">
          <PhoneCall size={16} style={{ marginRight: 6 }} /> <span>Call Now</span>
        </a>
        <button
          type="button"
          className="hamburger"
          aria-label="Toggle navigation menu"
          onClick={() => setMenuOpen(!menuOpen)}
        >
          <span /><span /><span />
        </button>
      </div>
    </nav>
  );
}
