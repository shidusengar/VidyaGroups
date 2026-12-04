import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';
import { ArrowLeft, BookOpen, ShieldCheck } from 'lucide-react';
import LibraryRegistrationForm from '../components/LibraryRegistrationForm';

export default function LibraryRegister() {
  return (
    <div>
      <Helmet bodyAttributes={{ class: 'theme-library' }}>
        <title>Online Student Registration | Vidya Library Ghaziabad</title>
        <meta
          name="description"
          content="Register online for Vidya Library 24x7 reading room in Ghaziabad. Pick your study seat, view membership validity, and generate your instant admission pass."
        />
        <link rel="canonical" href="https://www.vidyagroups.in/library-register" />
      </Helmet>

      <section
        className="lib-register-hero"
        style={{
          background: 'linear-gradient(135deg, #7f1d1d 0%, #dc2626 100%)',
          color: 'white',
        }}
      >
        <div style={{ width: '100%', maxWidth: '100%', margin: '0 auto' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
            <Link
              to="/library"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                color: 'rgba(255,255,255,0.9)',
                textDecoration: 'none',
                fontSize: 13,
                fontWeight: 600,
              }}
            >
              <ArrowLeft size={16} /> Back to Vidya Library
            </Link>
            <a
              href="https://admin.vidyagroups.in"
              rel="nofollow noopener noreferrer"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                color: 'white',
                background: 'rgba(255,255,255,0.14)',
                border: '1px solid rgba(255,255,255,0.28)',
                padding: '6px 12px',
                borderRadius: 999,
                textDecoration: 'none',
                fontSize: 12,
                fontWeight: 600,
              }}
            >
              <ShieldCheck size={14} /> Owner Dashboard
            </a>
          </div>

          <div className="hero-badge" style={{ marginBottom: 12 }}>
            <BookOpen size={15} /> Instant Online Seat Reservation
          </div>
          <h1
            style={{
              fontFamily: "'Playfair Display', serif",
              fontSize: 'clamp(1.8rem, 4vw, 2.8rem)',
              fontWeight: 900,
              lineHeight: 1.15,
              marginBottom: 10,
            }}
          >
            Vidya Library Student Registration
          </h1>
          <p style={{ fontSize: 15, color: 'rgba(255,255,255,0.85)', maxWidth: 640, lineHeight: 1.6 }}>
            Fill out your details, select an available seat, and get your digital registration pass in 60 seconds.
          </p>
        </div>
      </section>

      <section className="section lib-register-body">
        <div style={{ width: '100%', maxWidth: '100%', margin: '0 auto' }}>
          <LibraryRegistrationForm />
        </div>
      </section>
    </div>
  );
}
