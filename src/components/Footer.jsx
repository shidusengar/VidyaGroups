import { Link } from 'react-router-dom';
import VidyaLogo from './Logo';

const FOOTER_BRANDS = [
  { color: 'var(--solar-color)',   name: 'Vidya Solar Services' },
  { color: 'var(--hostel-color)',  name: 'Vidya Boys Hostel'    },
  { color: 'var(--mess-color)',    name: 'Vidya Mess'           },
  { color: 'var(--library-color)', name: 'Vidya Library'        },
];

const BIZ_LINKS = [
  { to: '/solar',            label: 'Solar Services'      },
  { to: '/hostel',           label: 'Boys Hostel'         },
  { to: '/mess',             label: 'Vidya Mess'          },
  { to: '/library',          label: 'Vidya Library'       },
  { to: '/library-register', label: 'Online Registration' },
  { to: '/contact',          label: 'Contact Us'          },
];

const SOLAR_LINKS = [
  { to: '/solar',                           label: 'PM Surya Ghar Subsidy'  },
  { to: '/solar-company-in-ghaziabad',      label: 'Solar in Ghaziabad'     },
  { to: '/solar-company-in-noida',          label: 'Solar in Noida'         },
  { to: '/solar-company-in-greater-noida',  label: 'Solar in Greater Noida' },
  { to: '/solar-company-in-hapur',          label: 'Solar in Hapur'         },
  { to: '/solar-company-in-meerut',         label: 'Solar in Meerut'        },
];

const AREA_LINKS = [
  { to: '/hostel-near-abes-college',        label: 'Hostel near ABES College'     },
  { to: '/hostel-in-crossing-republik',     label: 'Hostel in Crossing Republik'  },
  { to: '/library-in-indirapuram',          label: 'Library in Indirapuram'       },
  { to: '/library-in-kaushambi',            label: 'Library in Kaushambi'         },
  { to: '/tiffin-service-in-indirapuram',   label: 'Tiffin in Indirapuram'        },
  { to: '/tiffin-service-in-kaushambi',     label: 'Tiffin in Kaushambi'          },
];

const scrollTop = () => {
  if (typeof window !== 'undefined') {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
};

export default function Footer() {
  return (
    <footer>
      <div className="footer-grid">

        {/* ── Brand ── */}
        <div className="footer-brand">
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 16 }}>
            <VidyaLogo size={72} variant="circle" />

            <div>
              <h3 style={{ margin: 0, lineHeight: 1.2 }}>Vidya Groups</h3>
              <span style={{
                fontSize: 11,
                color: 'var(--gold)',
                fontStyle: 'italic',
                fontFamily: "'Playfair Display', serif",
                letterSpacing: '0.04em',
              }}>
                Growth, Service &amp; Light
              </span>
            </div>
          </div>

          <p>
            A trusted name for students and homeowners in Ghaziabad.
            Quality, care &amp; commitment.
          </p>
          <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.3)', marginTop: 4 }}>
            📍 Ghaziabad, Uttar Pradesh
          </p>

          <div className="footer-logos">
            {FOOTER_BRANDS.map((b) => (
              <div key={b.name} className="footer-logo-item">
                <div className="footer-logo-dot" style={{ background: b.color }} />
                {b.name}
              </div>
            ))}
          </div>
        </div>

        {/* ── Businesses ── */}
        <div className="footer-col">
          <h4>Our Businesses</h4>
          <ul>
            {BIZ_LINKS.map((l) => (
              <li key={l.to}>
                <Link to={l.to} onClick={scrollTop}>{l.label}</Link>
              </li>
            ))}
          </ul>
        </div>

        {/* ── Solar ── */}
        <div className="footer-col">
          <h4>Solar Services</h4>
          <ul>
            {SOLAR_LINKS.map((l) => (
              <li key={l.to}>
                <Link to={l.to} onClick={scrollTop}>{l.label}</Link>
              </li>
            ))}
          </ul>
        </div>

        {/* ── Contact ── */}
        <div className="footer-col">
          <h4>Contact</h4>
          <ul>
            <li><a href="tel:+919999993069">+91 99999 93069</a></li>
            <li><a href="https://wa.me/919999993069">WhatsApp (Hostel / Solar)</a></li>
            <li><a href="https://wa.me/919999893075">WhatsApp (Vidya Library)</a></li>
            <li><a href="mailto:info@vidyagroups.in">info@vidyagroups.in</a></li>
          </ul>
        </div>

      </div>

      {/* ── Crawl-friendly Service Areas Row ── */}
      <div className="footer-areas">
        <span className="footer-areas-label">Popular Locations:</span>
        {AREA_LINKS.map((area) => (
          <Link key={area.to} to={area.to} onClick={scrollTop}>
            {area.label}
          </Link>
        ))}
      </div>

      <div className="footer-bottom">
        <span>© 2026 Vidya Groups, Ghaziabad. All rights reserved.</span>
        <span style={{ color: 'rgba(255,255,255,0.3)' }}>Made with ❤️ in UP</span>
      </div>
    </footer>
  );
}
