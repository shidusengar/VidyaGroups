import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';
import { ArrowLeft, Home as HomeIcon, ShieldCheck } from 'lucide-react';
import HostelRegistrationForm from '../components/HostelRegistrationForm';

export default function HostelRegister() {
  return (
    <div>
      <Helmet bodyAttributes={{ class: 'theme-hostel' }}>
        <title>Online Hostel Admission &amp; Student Portal | Vidya Boys Hostel Ghaziabad</title>
        <meta
          name="description"
          content="Book your bed online at Vidya Boys Hostel near ABES College, Ghaziabad. Pay monthly rent, submit maintenance tickets, or request a gate pass."
        />
        <link rel="canonical" href="https://www.vidyagroups.in/hostel-register" />
      </Helmet>

      <section
        className="lib-register-hero"
        style={{
          background: 'linear-gradient(135deg, #1e3a8a 0%, #2563eb 100%)',
          color: 'white',
        }}
      >
        <div style={{ width: '100%', maxWidth: '100%', margin: '0 auto' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
            <Link
              to="/hostel"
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
              <ArrowLeft size={16} /> Back to Vidya Boys Hostel
            </Link>
            <a
              href="https://admin.vidyagroups.in/?module=hostel"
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
              <ShieldCheck size={14} /> Warden Dashboard
            </a>
          </div>

          <div className="hero-badge" style={{ marginBottom: 12 }}>
            <HomeIcon size={15} /> Smart Hostel Self-Service Portal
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
            Vidya Boys Hostel — Admission &amp; Resident Portal
          </h1>
          <p style={{ fontSize: 15, color: 'rgba(255,255,255,0.85)', maxWidth: 680, lineHeight: 1.6 }}>
            Select an available bed by floor, pay monthly rent &amp; electricity dues, raise maintenance complaints, or apply for home leave gate passes.
          </p>
        </div>
      </section>

      <section className="section lib-register-body">
        <div style={{ width: '100%', maxWidth: '100%', margin: '0 auto' }}>
          <HostelRegistrationForm />
        </div>
      </section>
    </div>
  );
}
