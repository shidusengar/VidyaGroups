import { Link, useLocation } from 'react-router-dom';
import { ArrowUpRight, Clock, Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import VidyaLogo from './Logo';

const FOOTER_BRANDS = [
  { to: '/solar',   color: 'var(--solar-color)',   name: 'Vidya Solar Services' },
  { to: '/hostel',  color: 'var(--hostel-color)',  name: 'Vidya Boys Hostel'    },
  { to: '/mess',    color: 'var(--mess-color)',    name: 'Vidya Mess'           },
  { to: '/library', color: 'var(--library-color)', name: 'Vidya Library'        },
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

const LIBRARY_QUICK_LINKS = [
  { to: '/library',                  label: '24×7 AC Study Hall & Shifts' },
  { to: '/library-register',         label: 'Online Seat Booking'         },
  { to: '/library-in-indirapuram',   label: 'Library near Indirapuram'    },
  { to: '/library-in-kaushambi',     label: 'Library near Kaushambi'      },
  { to: '/hostel-near-abes-college', label: 'Boys Hostel near ABES'       },
  { to: '/mess',                     label: 'Pure Veg Student Mess'       },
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
  const { pathname } = useLocation();
  const isLibraryPage = pathname.startsWith('/library');

  const contactEmail = isLibraryPage ? 'vidyalibrary2026@gmail.com' : 'info@vidyagroups.in';
  const primaryPhoneHref = isLibraryPage ? 'tel:+919999893075' : 'tel:+919999993069';
  const primaryPhoneLabel = isLibraryPage ? '+91 99998 93075' : '+91 99999 93069';
  const primaryWhatsappHref = isLibraryPage
    ? 'https://wa.me/919999893075?text=Hello%20Vidya%20Library%2C%20I%20want%20to%20join'
    : 'https://wa.me/919999993069';

  return (
    <footer className="site-footer">
      {/* ── Top Highlight Bar ── */}
      <div className="footer-top-strip">
        <div className="footer-top-brand">
          <VidyaLogo size={58} variant="circle" />
          <div>
            <h3 className="footer-brand-title">
              {isLibraryPage ? 'Vidya Library' : 'Vidya Groups'}
            </h3>
            <span className="footer-brand-tagline">
              {isLibraryPage
                ? '24×7 AC Study Hall · Om Vihar, Near ABES College'
                : 'Growth, Service & Light · Ghaziabad, UP'}
            </span>
          </div>
        </div>

        <div className="footer-top-actions">
          <Link
            to={isLibraryPage ? '/library-register' : '/contact'}
            onClick={scrollTop}
            className="footer-cta-btn"
          >
            {isLibraryPage ? 'Book Study Seat' : 'Enquire Now'} <ArrowUpRight size={15} />
          </Link>
          <a
            href={primaryWhatsappHref}
            target="_blank"
            rel="noreferrer"
            className="footer-wa-btn"
          >
            <MessageCircle size={15} /> WhatsApp
          </a>
        </div>
      </div>

      <div className="footer-grid">
        {/* ── Brand Overview ── */}
        <div className="footer-brand">
          <p>
            {isLibraryPage
              ? 'Peaceful, fully air-conditioned 24×7 reading room in Om Vihar Colony (2 min walk from ABES College) with high-speed WiFi, lockers, and flexible 6/10/12/24 Hr shifts.'
              : 'A trusted name for students and homeowners in Ghaziabad & Delhi NCR — clean hostel, hygienic tiffin mess, 24×7 study library, and PM Surya Ghar rooftop solar.'}
          </p>
          <p className="footer-location-line">
            <MapPin size={14} /> Om Vihar Colony, Near ABES College, Ghaziabad (201009)
          </p>

          <div className="footer-logos">
            {FOOTER_BRANDS.map((b) => (
              <Link
                key={b.name}
                to={b.to}
                onClick={scrollTop}
                className="footer-logo-item"
              >
                <span className="footer-logo-dot" style={{ background: b.color }} />
                <span>{b.name}</span>
              </Link>
            ))}
          </div>
        </div>

        {/* ── Businesses ── */}
        <div className="footer-col">
          <h4>Our Services</h4>
          <ul>
            {BIZ_LINKS.map((l) => (
              <li key={l.to}>
                <Link to={l.to} onClick={scrollTop}>{l.label}</Link>
              </li>
            ))}
          </ul>
        </div>

        {/* ── Context Column (Library Links on Library Pages / Solar Links Elsewhere) ── */}
        <div className="footer-col">
          <h4>{isLibraryPage ? 'Study & Campus Links' : 'Solar Services'}</h4>
          <ul>
            {(isLibraryPage ? LIBRARY_QUICK_LINKS : SOLAR_LINKS).map((l) => (
              <li key={l.to}>
                <Link to={l.to} onClick={scrollTop}>{l.label}</Link>
              </li>
            ))}
          </ul>
        </div>

        {/* ── Contact Card ── */}
        <div className="footer-col">
          <div className="footer-contact-card">
            <h4>{isLibraryPage ? 'Vidya Library Desk' : 'Direct Contact'}</h4>
            <ul className="footer-contact-list">
              <li>
                <a href={primaryPhoneHref}>
                  <Phone size={14} />
                  <span>{primaryPhoneLabel}</span>
                </a>
              </li>
              <li>
                <a href={`mailto:${contactEmail}`}>
                  <Mail size={14} />
                  <span>{contactEmail}</span>
                </a>
              </li>
              {!isLibraryPage && (
                <li>
                  <a href="https://wa.me/919999893075" target="_blank" rel="noreferrer">
                    <MessageCircle size={14} />
                    <span>Library WhatsApp (+91 99998 93075)</span>
                  </a>
                </li>
              )}
              {isLibraryPage && (
                <li>
                  <a href="tel:+919999993069">
                    <Phone size={14} />
                    <span>Hostel / Mess: +91 99999 93069</span>
                  </a>
                </li>
              )}
              <li className="footer-hours-row">
                <Clock size={14} />
                <span>{isLibraryPage ? 'Open 24×7 · All Days' : 'Mon–Sun · Support Available'}</span>
              </li>
            </ul>
          </div>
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
        <span>
          © 2026 {isLibraryPage ? 'Vidya Library · Vidya Groups' : 'Vidya Groups'}, Ghaziabad. All rights reserved.
        </span>
        <span className="footer-bottom-right">Made with ❤️ in Uttar Pradesh</span>
      </div>
    </footer>
  );
}
