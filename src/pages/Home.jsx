import { Sun, Home as HomeIcon, Utensils, BookOpen, Handshake, Banknote, PhoneCall, MessageCircle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import StatsBar        from '../components/StatsBar';
import BusinessCard    from '../components/BusinessCard';
import TestimonialCard from '../components/TestimonialCard';

const HOME_FAQS = [
  {
    q: 'Where is Vidya Groups located in Ghaziabad?',
    a: 'Vidya Boys Hostel, Vidya Mess, and Vidya Library are located in Om Vihar Colony, right near ABES Engineering College & Crossing Republik, Ghaziabad (NH-24). Vidya Solar Services covers Ghaziabad, Indirapuram, Kaushambi, Noida, Greater Noida, Hapur, and Meerut.',
  },
  {
    q: 'What are the Vidya Library shift timings and monthly fees?',
    a: 'Vidya Library is open 24×7 with AC, Fiber WiFi, 80+ seats, and power backup. Choose Morning (6 Hr ₹699, 10 Hr ₹899, 12 Hr ₹999), Night (12 Hr ₹699), or Full Day (24 Hr ₹1,399) — and unlock an instant ₹100–₹200 online registration coupon!',
  },
  {
    q: 'Does Vidya Boys Hostel include pure veg mess food?',
    a: 'Yes, hostel packages include 3 fresh pure vegetarian meals daily (Breakfast, Lunch, and Dinner) cooked at Vidya Mess, plus high-speed WiFi, RO water, and 24×7 security.',
  },
  {
    q: 'How much government subsidy does Vidya Solar help with?',
    a: 'Under PM Surya Ghar Muft Bijli Yojana, Vidya Solar handles end-to-end rooftop installation, DISCOM net metering, and subsidy processing up to ₹78,000 directly to your bank account.',
  },
];

const HOME_SCHEMAS = [
  JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'Vidya Groups',
    alternateName: ['Vidya Library', 'Vidya Boys Hostel', 'Vidya Mess', 'Vidya Solar Services'],
    url: 'https://www.vidyagroups.in/',
    logo: 'https://www.vidyagroups.in/logo.png',
    description:
      'Vidya Groups Ghaziabad offers a 24x7 AC Study Library, Boys Hostel near ABES College, Pure Veg Mess & Tiffin Service, and PM Surya Ghar Rooftop Solar Installation across Ghaziabad & NCR.',
    address: {
      '@type': 'PostalAddress',
      streetAddress: 'Om Vihar Colony, Near ABES Engineering College',
      addressLocality: 'Ghaziabad',
      addressRegion: 'UP',
      postalCode: '201009',
      addressCountry: 'IN',
    },
    areaServed: [
      'Ghaziabad',
      'Crossing Republik',
      'Indirapuram',
      'Kaushambi',
      'Noida',
      'Greater Noida',
      'Hapur',
      'Meerut',
    ],
    contactPoint: [
      {
        '@type': 'ContactPoint',
        telephone: '+91-9999993069',
        contactType: 'customer service',
        areaServed: 'IN',
        availableLanguage: ['en', 'hi'],
      },
      {
        '@type': 'ContactPoint',
        telephone: '+91-9999893075',
        contactType: 'reservations',
        areaServed: 'IN',
        availableLanguage: ['en', 'hi'],
      },
    ],
  }),
  JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'Vidya Groups',
    url: 'https://www.vidyagroups.in/',
  }),
  JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: 'Vidya Groups Main Services',
    itemListElement: [
      { '@type': 'SiteNavigationElement', position: 1, name: 'Vidya Library (24x7 AC Study Room)', url: 'https://www.vidyagroups.in/library' },
      { '@type': 'SiteNavigationElement', position: 2, name: 'Library Online Seat Registration', url: 'https://www.vidyagroups.in/library-register' },
      { '@type': 'SiteNavigationElement', position: 3, name: 'Vidya Boys Hostel near ABES College', url: 'https://www.vidyagroups.in/hostel' },
      { '@type': 'SiteNavigationElement', position: 4, name: 'Vidya Mess & Tiffin Service', url: 'https://www.vidyagroups.in/mess' },
      { '@type': 'SiteNavigationElement', position: 5, name: 'Vidya Solar Rooftop Services', url: 'https://www.vidyagroups.in/solar' },
      { '@type': 'SiteNavigationElement', position: 6, name: 'Contact Vidya Groups Ghaziabad', url: 'https://www.vidyagroups.in/contact' },
    ],
  }),
  JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: HOME_FAQS.map((item) => ({
      '@type': 'Question',
      name: item.q,
      acceptedAnswer: { '@type': 'Answer', text: item.a },
    })),
  }),
];

const HOME_STATS = [
  { num: '500+', label: 'Happy Students'        },
  { num: '200+', label: 'Solar Installations'   },
  { num: '6+',   label: 'Years of Trust'        },
  { num: '4',    label: 'Services, One Brand'   },
];

const BIZ_CARDS = [
  {
    id: '/solar', icon: <Sun size={24} />, logoClass: 'logo-solar',
    name: 'Vidya Solar', sub: 'Services',
    accent: 'var(--solar-color)', linkColor: 'var(--solar-dark)',
    desc:  'Zero your electricity bill. Rooftop solar installation, AMC & PM Surya Ghar subsidy assistance across Ghaziabad.',
    linkLabel: 'Learn More',
  },
  {
    id: '/hostel', icon: <HomeIcon size={24} />, logoClass: 'logo-hostel',
    name: 'Vidya Hostel', sub: 'Boys and Girls',
    accent: 'var(--hostel-color)', linkColor: 'var(--hostel-color)',
    desc:  'Clean, safe & affordable hostel for students near colleges in Ghaziabad. Single & double rooms available.',
    linkLabel: 'View Hostel',
  },
  {
    id: '/mess', icon: <Utensils size={24} />, logoClass: 'logo-mess',
    name: 'Vidya Mess', sub: 'Homely Food',
    accent: 'var(--mess-color)', linkColor: 'var(--mess-color)',
    desc:  'Home-cooked meals at honest prices. Breakfast, Lunch & Dinner — open to all. Hostel students get it included in their fees.',
    linkLabel: 'View Menu',
  },
  {
    id: '/library', icon: <BookOpen size={24} />, logoClass: 'logo-library',
    name: 'Vidya Library', sub: 'Study Room',
    accent: 'var(--library-color)', linkColor: 'var(--library-color)',
    desc:  'Perfect study environment for everyone — students, UPSC/SSC aspirants, and professionals. Bring your books, we provide the atmosphere.',
    linkLabel: 'View Memberships',
  },
];

const WHY_ITEMS = [
  { icon: <Handshake size={32} />, title: 'Trusted by 500+ Families',     text: 'Students and families across Ghaziabad trust us, and we take that responsibility seriously.' },
  { icon: <Banknote size={32} />, title: 'Best Value, Zero Hidden Fees', text: 'What we quote is what you pay. Absolutely no hidden charges—ever.' },
  { icon: <PhoneCall size={32} />, title: '24×7 Support',                 text: 'Call or WhatsApp us anytime. Our team is always available to help you.' },
];

const TESTIMONIALS = [
  { av: 'RS', text: '"My electricity bill dropped from ₹2,200 to just ₹350 after Vidya Solar installed our system. Excellent work!"', name: 'Ramesh Sharma', role: 'Solar Customer, Indirapuram'   },
  { av: 'AK', text: '"Stayed at the hostel for 2 years. Clean rooms, great mess food, and the library made exam prep easy."',          name: 'Arjun Kumar',   role: 'Student, B.Tech 3rd Year'     },
  { av: 'MG', text: '"15kW system at my factory — they handled everything including subsidy paperwork. Very professional."',           name: 'Manoj Gupta',  role: 'Business Owner, Kaushambi'   },
];

export default function Home() {
  const navigate = useNavigate();
  const go = (page) => {
    navigate(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const scrollToServices = () =>
    document.getElementById('services-section')?.scrollIntoView({ behavior: 'smooth' });

  return (
    <div>
      <Helmet bodyAttributes={{ class: 'theme-home' }}>
        <title>Vidya Groups Ghaziabad | 24×7 Library, Boys Hostel, Mess &amp; Solar</title>
        <meta name="description" content="Vidya Groups Ghaziabad offers a 24x7 AC Study Library (₹499–₹1399), Boys Hostel & PG near ABES College, Pure Veg Mess, and PM Surya Ghar Solar Rooftop Installation in Ghaziabad, Indirapuram & Noida." />
        <link rel="canonical" href="https://www.vidyagroups.in/" />
        <meta property="og:title" content="Vidya Groups Ghaziabad | Library, Hostel, Mess & Solar" />
        <meta property="og:description" content="24x7 AC Study Library, Boys Hostel near ABES College, Homely Veg Mess & PM Surya Ghar Solar Services in Ghaziabad." />
        <meta property="og:url" content="https://www.vidyagroups.in/" />
        <meta property="og:image" content="https://www.vidyagroups.in/favicon-192.png" />
        <meta name="twitter:card" content="summary_large_image" />
        {HOME_SCHEMAS.map((schema, idx) => (
          <script key={idx} type="application/ld+json">{schema}</script>
        ))}
      </Helmet>
      {/* ── Hero ── */}
      <section className="modern-hero" style={{ backgroundImage: "url('https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1200&q=80')" }}>
        <div className="modern-hero-content glass-panel" style={{ maxWidth: '600px' }}>
          <div className="hero-badge" style={{ marginBottom: 16 }}>Welcome to Vidya Groups</div>
          
          <h1 style={{ fontFamily: "'Playfair Display',serif", fontSize: 'clamp(2.2rem,5vw,3.6rem)', fontWeight: 900, color: 'white', lineHeight: 1.12, marginBottom: 12 }}>
            Growth, Service <em style={{ fontStyle: 'normal', color: 'var(--theme-accent)' }}>& Light</em>
          </h1>
          <p style={{ fontSize: 15, color: 'rgba(255,255,255,0.78)', lineHeight: 1.75, marginBottom: 28 }}>
            Trusted across Ghaziabad, Crossing Republik &amp; ABES College for our 24×7 AC Study Library, Boys Hostel &amp; PG, Pure Veg Tiffin Mess, and PM Surya Ghar Rooftop Solar Installation.
          </p>
          <div className="hero-btns">
            <button className="btn-primary" onClick={scrollToServices}>Explore Our Businesses ↓</button>
            <a href="tel:+919999993069" className="btn-outline">
              <PhoneCall size={18} style={{marginRight: 6}} /> Call Us Now
            </a>
          </div>
        </div>
      </section>

      {/* ── Stats ── */}
      <StatsBar stats={HOME_STATS} />

      {/* ── Business Cards ── */}
      <section className="section" id="services-section">
        <div className="section-header">
          <span className="section-tag">Our Businesses</span>
          <h2>Your Needs, Our Responsibility</h2>
          <p>From students to families — Vidya Groups supports you at every step.</p>
        </div>
        <div className="biz-grid">
          {BIZ_CARDS.map((card) => (
            <BusinessCard key={card.id} to={card.id} {...card} onClick={() => go(card.id)} />
          ))}
        </div>
      </section>

      {/* ── Why Us ── */}
      <section className="section section-alt">
        <div className="section-header">
          <span className="section-tag">Why Vidya Groups?</span>
          <h2>Trust, Quality, and Care</h2>
        </div>
        <div className="why-grid">
          {WHY_ITEMS.map((w) => (
            <div key={w.title} className="why-item">
              <span className="why-icon">{w.icon}</span>
              <h4>{w.title}</h4>
              <p>{w.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── Testimonials ── */}
      <section className="section">
        <div className="section-header">
          <span className="section-tag">Testimonials</span>
          <h2>What People Say</h2>
        </div>
        <div className="testimonials-grid">
          {TESTIMONIALS.map((t) => (
            <TestimonialCard key={t.name} {...t} />
          ))}
        </div>
      </section>

      {/* ── FAQs (Rich Results & Local Keywords) ── */}
      <section className="section section-alt">
        <div className="section-header">
          <span className="section-tag">Frequently Asked Questions</span>
          <h2>About Vidya Groups Ghaziabad</h2>
        </div>
        <div style={{ maxWidth: 820, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {HOME_FAQS.map((item) => (
            <div key={item.q} style={{ background: 'white', padding: '20px 22px', borderRadius: '12px', border: '1px solid var(--border)' }}>
              <h3 style={{ marginBottom: '8px', fontSize: '1.05rem', color: 'var(--text-dark)' }}>{item.q}</h3>
              <p style={{ color: 'var(--text-muted)', fontSize: '14px', lineHeight: 1.65 }}>{item.a}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── CTA ── */}
      <section className="cta-banner">
        <h2>Free Consultation — Zero Obligations</h2>
        <p>Whether it's Solar or Student Services — Call or WhatsApp us today, absolutely free.</p>
        <a href="https://wa.me/919999993069" className="btn-primary">
          <MessageCircle size={18} style={{marginRight: 6}} /> Chat on WhatsApp
        </a>
      </section>
    </div>
  );
}
