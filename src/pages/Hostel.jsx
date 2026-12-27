import { Wifi, Droplet, ShieldCheck, Utensils, BookOpen, Shirt, Bath, GraduationCap, Moon, ShoppingCart, Hospital, Clock, CigaretteOff, VolumeX, Users, Sparkles, ClipboardCheck, Phone, MessageCircle, MapPin, Home as HomeIcon, Bed } from 'lucide-react';
import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';
import StatsBar        from '../components/StatsBar';
import TestimonialCard from '../components/TestimonialCard';
import HostelRegistrationForm from '../components/HostelRegistrationForm';

const HOSTEL_STATS = [
  { num: '2 PGs',    label: 'PG 1 & PG 2 Near ABES'    },
  { num: '55 Rooms', label: '108 Furnished Beds'       },
  { num: 'Attached', label: 'Washroom & Study Setup'   },
  { num: '24×7',     label: 'WiFi, RO & Security'      },
];

const FACILITIES = [
  [<Bath size={24} color='var(--text-muted)' />, 'Attached Washroom',       'Clean attached washrooms available with rooms for daily hygiene & privacy.'        ],
  [<BookOpen size={24} color='var(--text-muted)' />, 'Study Table & Chair',  'Dedicated study table and chair provided for every student inside the room.'       ],
  [<Wifi size={24} color='var(--text-muted)' />, 'High-Speed WiFi',          '24×7 high-speed internet connectivity for studies, coding & online classes.'       ],
  [<Shirt size={24} color='var(--text-muted)' />, 'Sharing Washing Machine', 'Dedicated sharing washing machine facility for easy laundry for all students.'     ],
  [<Droplet size={24} color='var(--text-muted)' />, 'RO Drinking Water',     'Clean, purified RO drinking water available round the clock.'                      ],
  [<ShieldCheck size={24} color='var(--text-muted)' />, '24×7 Security',     'CCTV cameras, main gate security & warden on campus at all times.'                 ],
  [<Utensils size={24} color='var(--text-muted)' />, 'Mess Facility',        'Vidya Mess available — fresh 3-time pure veg home-style food daily.'               ],
  [<HomeIcon size={24} color='var(--text-muted)' />, 'Balcony Rooms',        'Open airy balcony rooms available on PG 2 5th Floor (6 rooms · 2-seater).'         ],
  [<Moon size={24} color='var(--text-muted)' />, 'Hostel Timings',           'Gate closes at 10 PM. Warden available 24×7 for any emergency.'                    ],
];

const NEARBY = [
  [<GraduationCap size={24} color='var(--text-muted)' />, 'Colleges & University', 'Walking distance — 5 to 15 mins'            ],
  [<ShoppingCart size={24} color='var(--text-muted)' />, 'Market & Grocery Shops','2 mins walk'                                  ],
  [<Hospital size={24} color='var(--text-muted)' />, 'Hospital / Medical',    'Nearby — within 10 mins'                      ],
  [<Utensils size={24} color='var(--text-muted)' />, 'Vidya Mess',            'On premises — same campus'                    ],
  [<BookOpen size={24} color='var(--text-muted)' />, 'Vidya Library',         'Nearby — exclusive access for hostel students'],
];

const RULES = [
  [<Clock size={24} color='var(--text-muted)' />, 'Gate Timing: in by 10 PM',    'For safety of all students'                       ],
  [<CigaretteOff size={24} color='var(--text-muted)' />, 'No Smoking / Alcohol',         'Strictly prohibited on premises'                  ],
  [<VolumeX size={24} color='var(--text-muted)' />, 'Quiet Hours: 11 PM – 6 AM',   "Respect fellow students' sleep & study time"      ],
  [<Users size={24} color='var(--text-muted)' />, 'No Outsiders After 8 PM',      'Visitors allowed only in common areas'            ],
  [<Sparkles size={24} color='var(--text-muted)' />, 'Keep Rooms Clean',             'Weekly room inspection by warden'                 ],
  [<ClipboardCheck size={24} color='var(--text-muted)' />, 'ID Proof Required at Admission','Aadhaar + college ID card mandatory'             ],
];

const TESTIMONIALS = [
  { av: 'RK', text: '"Stayed here for 2 years during my B.Tech. The rooms are clean, WiFi is fast, and the mess food is just like home. Highly recommend!"', name: 'Rohit Kumar',  role: 'B.Tech Student, 2023 Passout'   },
  { av: 'AS', text: '"The study room is the best part — open till midnight. Also the security is very good, my parents feel completely safe."',              name: 'Aman Singh',   role: 'Engineering Student, 3rd Year'  },
  { av: 'PG', text: '"As a parent, I was worried about my son staying away. But Vidya Hostel gave me complete peace of mind — clean, safe, and disciplined."', name: 'Pramod Gupta', role: 'Parent of Hostel Student'        },
];

const DOCS = ['Aadhaar Card (student)', 'College ID / Admission letter', "Parent's ID proof", '2 passport size photos'];

const CONTACT_ITEMS = [
  [<Phone size={24} color='var(--text-muted)' />, '+91 99999 93069',                         'Mon–Sat, 9am–7pm'                   ],
  [<MessageCircle size={24} color='var(--text-muted)' />, 'WhatsApp: +91 99999 93069',               '24/7 Available'                     ],
  [<MapPin size={24} color='var(--text-muted)' />, 'Om Vihar Colony, Near ABES College, Ghaziabad', 'Walk-in visits welcome — Mon to Sat'],
];

const SINGLE_FEATURES = [
  'Available in PG 1 (Rooms 105 & 205)',
  'Furnished room (bed, study table, chair)',
  'Attached washroom',
  'High-speed WiFi (24×7)',
  'Sharing washing machine access',
  'RO drinking water & Library access',
];
const DOUBLE_FEATURES = [
  'Available in PG 1 & PG 2 (Rooms, Flats & Balcony)',
  'Furnished room (2 beds, study tables & chairs)',
  'Attached washroom',
  'High-speed WiFi (24×7)',
  'Sharing washing machine access',
  'RO drinking water & Library access',
];

const PG_BUILDINGS = [
  {
    name: 'PG 1',
    subtitle: '13 Rooms · 24 Beds',
    floors: [
      { label: '1st Floor', detail: 'Rooms 101–104 (2-Seater) · Room 105 (1-Seater)' },
      { label: '2nd Floor', detail: 'Rooms 201–204 (2-Seater) · Room 205 (1-Seater)' },
      { label: '3rd Floor', detail: 'Rooms 301–303 (2-Seater)' },
    ],
  },
  {
    name: 'PG 2',
    subtitle: '42 Rooms · 84 Beds',
    floors: [
      { label: 'Ground Floor', detail: 'Rooms 101, 102, 103, 104 (2-Seater)' },
      { label: '1st – 4th Floor', detail: '4 Flats per floor (16 Flats total) · 2 Rooms per flat · 2 Beds per room' },
      { label: '5th Floor', detail: '6 Rooms (2-Seater each) with Balcony' },
    ],
  },
];

const COMMON_AMENITY_TAGS = [
  'Attached Washroom',
  'Study Table & Chair',
  'High-Speed WiFi',
  'Sharing Washing Machine',
  'Balcony (PG 2 · 5th Floor)',
];

export default function Hostel() {
  const scrollToRooms = () =>
    document.getElementById('hostel-rooms')?.scrollIntoView({ behavior: 'smooth' });
  const scrollToAdmission = () =>
    document.getElementById('hostel-admission')?.scrollIntoView({ behavior: 'smooth' });

  return (
    <div>
      <Helmet bodyAttributes={{ class: 'theme-hostel' }}>
        <title>Best Boys PG & Hostel near ABES College, Om Vihar | Vidya Hostel Ghaziabad</title>
        <meta name="description" content="Looking for a boys PG near ABES College, Om Vihar, or Crossings Republik? Vidya Hostel offers safe rooms with home-cooked food in Indirapuram & Kaushambi NCR." />
        <link rel="canonical" href="https://www.vidyagroups.in/hostel" />
        <meta property="og:title" content="Best Boys Hostel near ABES College | Vidya Hostel" />
        <meta property="og:description" content="Clean, safe boys PG near ABES College, Om Vihar & Crossings Republik with home-cooked food." />
        <meta property="og:url" content="https://www.vidyagroups.in/hostel" />
        <meta property="og:image" content="https://www.vidyagroups.in/favicon-192.png" />
        <script type="application/ld+json">
          {`{
            "@context": "https://schema.org",
            "@type": "LodgingBusiness",
            "name": "Vidya Boys Hostel",
            "url": "https://www.vidyagroups.in/hostel",
            "image": "https://www.vidyagroups.in/logo.png",
            "description": "Safe boys PG near ABES College with food.",
            "telephone": "+918178453197",
            "priceRange": "₹₹",
            "address": {
              "@type": "PostalAddress",
              "streetAddress": "Om Vihar Colony, Near ABES College",
              "addressLocality": "Ghaziabad",
              "addressRegion": "UP",
              "addressCountry": "IN"
            }
          }`}
        </script>
        <script type="application/ld+json">
          {`{
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            "itemListElement": [
              { "@type": "ListItem", "position": 1, "name": "Home", "item": "https://www.vidyagroups.in/" },
              { "@type": "ListItem", "position": 2, "name": "Boys Hostel", "item": "https://www.vidyagroups.in/hostel" }
            ]
          }`}
        </script>
        <script type="application/ld+json">
          {`{
            "@context": "https://schema.org",
            "@type": "FAQPage",
            "mainEntity": [
              {
                "@type": "Question",
                "name": "What are the hostel fees in Ghaziabad?",
                "acceptedAnswer": {
                  "@type": "Answer",
                  "text": "Vidya Boys Hostel offers highly affordable fees, which includes daily 3-time healthy home-style food, WiFi, and room cleaning."
                }
              },
              {
                "@type": "Question",
                "name": "Is this hostel near ABES College?",
                "acceptedAnswer": {
                  "@type": "Answer",
                  "text": "Yes, our hostel is at a walking distance from ABES College (Crossings Republik) and Om Vihar. Students yahan se easily auto/paidal aaja sakte hain."
                }
              },
              {
                "@type": "Question",
                "name": "How is the mess food?",
                "acceptedAnswer": {
                  "@type": "Answer",
                  "text": "100% Pure Veg home-style food. Daily fresh vegetables, roti, rice, and special items on weekends."
                }
              }
            ]
          }`}
        </script>
      </Helmet>
      {/* ── Hero ── */}
      <section className="modern-hero" style={{ backgroundImage: "url('https://images.unsplash.com/photo-1555854877-bab0e564b8d5?ixlib=rb-4.0.3&auto=format&fit=crop&w=1200&q=80')" }}>
        <div className="modern-hero-bg" />
        <div className="modern-hero-content">
          <div className="hero-badge" style={{ marginBottom: 16 }}><HomeIcon size={16} /> Boys Hostel &amp; PG · Near ABES College, Ghaziabad</div>
          
          <h1 style={{ fontFamily: "'Playfair Display',serif", fontSize: 'clamp(2rem,4.5vw,3.2rem)', fontWeight: 900, color: 'white', lineHeight: 1.12, marginBottom: 12 }}>
            Best Boys Hostel <em style={{ fontStyle: 'normal', color: 'var(--theme-accent)' }}>Near ABES College</em>
          </h1>
          <p style={{ fontSize: 15, color: 'rgba(255,255,255,0.78)', lineHeight: 1.75, marginBottom: 28 }}>
            Safe, clean &amp; affordable Boys PG in Om Vihar Colony, walking distance from ABES Engineering College &amp; Crossing Republik, Ghaziabad — furnished single/double rooms with 3-time pure veg food &amp; WiFi.
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 28 }}>
            {['✓ WiFi Included','✓ RO Drinking Water','✓ 24×7 Security','✓ Mess Available'].map((b) => (
              <span key={b} className="solar-badge" style={{ background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.2)', color: 'white' }}>{b}</span>
            ))}
          </div>
          <div className="hero-btns">
            <button className="btn-primary" onClick={scrollToRooms}>View Rooms & Pricing ↓</button>
            <button type="button" className="btn-outline" onClick={scrollToAdmission}>
              Book Bed Online →
            </button>
            <a href="https://wa.me/919999993069?text=I%20want%20to%20enquire%20about%20Vidya%20Boys%20Hostel" className="btn-outline">
              <MessageCircle size={18} style={{marginRight: 6}} /> Book a Visit
            </a>
          </div>
        </div>
        
      </section>
      {/* ── Stats ── */}
      <StatsBar stats={HOSTEL_STATS} color="var(--hostel-color)" />

      {/* ── Room Types ── */}
      <section className="section" id="hostel-rooms">
        <div className="section-header">
          <span className="section-tag">Room Types &amp; Pricing</span>
          <h2>Choose Your Room</h2>
          <p>Both room types are fully furnished with all basic amenities.</p>
        </div>
        <div className="grid-2">
          {/* Single */}
          <div style={{ background: 'var(--white)', border: '2px solid var(--hostel-color)', borderRadius: 'var(--radius)', overflow: 'hidden' }}>
            <div style={{ background: 'var(--hostel-color)', padding: '20px 24px', color: 'white' }}>
              <div style={{ fontSize: 28, marginBottom: 8 }}><Bed size={28} /></div>
              <h3 style={{ fontFamily: "'Playfair Display',serif", fontSize: 20, fontWeight: 700 }}>Single Room</h3>
              <p style={{ fontSize: 13, opacity: .85, marginTop: 4 }}>Full privacy · 1 student</p>
            </div>
            <div style={{ padding: 24 }}>
              <div style={{ marginBottom: 20 }}>
                <span style={{ fontFamily: "'Playfair Display',serif", fontSize: 32, fontWeight: 700, color: 'var(--hostel-color)' }}>₹8,500</span>
                <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>/month</span>
                <p style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>* Mess included · No extra charges · Electricity ₹10/unit · Deposit ₹4,000</p>
              </div>
              <ul style={{ listStyle: 'none', marginBottom: 20 }}>
                {SINGLE_FEATURES.map((f) => (
                  <li key={f} style={{ fontSize: 13, color: 'var(--text-mid)', padding: '6px 0', borderBottom: '1px solid var(--border)', display: 'flex', gap: 8 }}>✅ {f}</li>
                ))}
              </ul>
              <a href="https://wa.me/919999993069?text=I%20want%20to%20enquire%20about%20Single%20Room%20in%20Vidya%20Hostel" style={{ display: 'block', background: 'var(--hostel-color)', color: 'white', textAlign: 'center', padding: 12, borderRadius: 40, textDecoration: 'none', fontWeight: 600, fontSize: 14 }}>
                Enquire for Single Room
              </a>
            </div>
          </div>

          {/* Double */}
          <div style={{ background: 'var(--white)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', overflow: 'hidden' }}>
            <div style={{ background: 'var(--hostel-bg)', padding: '20px 24px', color: 'var(--hostel-dark)' }}>
              <div style={{ fontSize: 28, marginBottom: 8 }}><Bed size={28} /><Bed size={28} /></div>
              <h3 style={{ fontFamily: "'Playfair Display',serif", fontSize: 20, fontWeight: 700 }}>Double Room</h3>
              <p style={{ fontSize: 13, opacity: .75, marginTop: 4 }}>Shared · 2 students · Budget-friendly</p>
            </div>
            <div style={{ padding: 24 }}>
              <div style={{ marginBottom: 20 }}>
                <span style={{ fontFamily: "'Playfair Display',serif", fontSize: 32, fontWeight: 700, color: 'var(--hostel-color)' }}>₹8,000</span>
                <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>/month per person</span>
                <p style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>* Mess included · No extra charges · Electricity ₹10/unit · Deposit ₹4,000</p>
              </div>
              <ul style={{ listStyle: 'none', marginBottom: 20 }}>
                {DOUBLE_FEATURES.map((f) => (
                  <li key={f} style={{ fontSize: 13, color: 'var(--text-mid)', padding: '6px 0', borderBottom: '1px solid var(--border)', display: 'flex', gap: 8 }}>✅ {f}</li>
                ))}
              </ul>
              <a href="https://wa.me/919999993069?text=I%20want%20to%20enquire%20about%20Double%20Room%20in%20Vidya%20Hostel" style={{ display: 'block', background: 'var(--hostel-bg)', color: 'var(--hostel-dark)', textAlign: 'center', padding: 12, borderRadius: 40, textDecoration: 'none', fontWeight: 600, fontSize: 14, border: '2px solid var(--hostel-color)' }}>
                Enquire for Double Room
              </a>
            </div>
          </div>
        </div>

        {/* ── Two PG Buildings Breakdown ── */}
        <div style={{ marginTop: 32 }}>
          <div style={{ textAlign: 'center', marginBottom: 18 }}>
            <h3 style={{ fontFamily: "'Playfair Display',serif", fontSize: 22, color: 'var(--text-dark)' }}>
              Our Two PG Buildings — PG 1 &amp; PG 2
            </h3>
            <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>
              Choose between independent 1-seater/2-seater rooms, 2-room flats, or 5th-floor balcony rooms.
            </p>
          </div>
          <div className="grid-2" style={{ gap: 18 }}>
            {PG_BUILDINGS.map((pg) => (
              <div
                key={pg.name}
                style={{
                  background: 'var(--white)',
                  border: '1px solid var(--border)',
                  borderRadius: 'var(--radius)',
                  padding: 20,
                  boxShadow: 'var(--shadow-sm)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span className="hms-pg-badge">{pg.name}</span>
                    <strong style={{ fontFamily: "'Playfair Display',serif", fontSize: 18, color: 'var(--text-dark)' }}>
                      Vidya Boys Hostel — {pg.name}
                    </strong>
                  </div>
                  <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--hostel-color)' }}>
                    {pg.subtitle}
                  </span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {pg.floors.map((fl) => (
                    <div
                      key={fl.label}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        gap: 10,
                        flexWrap: 'wrap',
                        padding: '8px 12px',
                        borderRadius: 8,
                        background: 'var(--off-white)',
                        fontSize: 13,
                      }}
                    >
                      <strong style={{ color: 'var(--hostel-dark)' }}>{fl.label}</strong>
                      <span style={{ color: 'var(--text-mid)' }}>{fl.detail}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginTop: 16 }}>
            {COMMON_AMENITY_TAGS.map((tag) => (
              <span key={tag} className="hms-balcony-badge" style={{ background: 'var(--hostel-bg)', color: 'var(--hostel-dark)', borderColor: '#bfdbfe', padding: '5px 12px', fontSize: 12 }}>
                ✓ {tag}
              </span>
            ))}
          </div>
        </div>

        <p style={{ textAlign: 'center', fontSize: 13, color: 'var(--text-muted)', marginTop: 20 }}>
          Refundable Security Deposit: ₹4,000 · Electricity ₹10/unit · Same rent across PG 1 &amp; PG 2 (Mess included, no extra charges).
        </p>
      </section>

      {/* ── Facilities ── */}
      <section className="section section-alt">
        <div className="section-header">
          <span className="section-tag">Facilities</span>
          <h2>Jo Bhi Chahiye</h2>
          <p>We have ensured students have everything they need to focus on their studies.</p>
        </div>
        <div className="services-grid">
          {FACILITIES.map(([icon, h, p]) => (
            <div key={h} className="service-card">
              <span className="service-icon">{icon}</span>
              <h3>{h}</h3>
              <p>{p}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── Location ── */}
      <section className="section">
        <div className="section-header">
          <span className="section-tag">Location &amp; Nearby</span>
          <h2>Perfect Location pe</h2>
          <p>Ek student ko jo chahiye — sab kuch doorstep pe.</p>
        </div>
        <div className="grid-2" style={{ alignItems: 'start' }}>

          {/* ── Map card ── */}
          <div>
            <div style={{ background: 'var(--white)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', overflow: 'hidden', boxShadow: 'var(--shadow-sm)' }}>

              {/* Google Maps iframe */}
              <div style={{ position: 'relative', width: '100%', height: 260 }}>
                <iframe
                  title="Vidya Boys Hostel Location"
                  src="https://maps.google.com/maps?q=28.6305498,77.4430479&z=18&output=embed"
                  width="100%"
                  height="260"
                  style={{ border: 0, display: 'block' }}
                  allowFullScreen=""
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                />
                {/* Branded pin overlay */}
                <div style={{
                  position: 'absolute', top: 12, left: 12,
                  background: 'var(--hostel-color)', color: 'white',
                  fontSize: 12, fontWeight: 600, padding: '5px 12px',
                  borderRadius: 20, boxShadow: '0 2px 8px rgba(0,0,0,0.18)',
                  display: 'flex', alignItems: 'center', gap: 6,
                  pointerEvents: 'none',
                }}>
                  <HomeIcon size={24} /> Vidya Boys Hostel
                </div>
              </div>

              {/* Address strip */}
              <div style={{ padding: '14px 16px', display: 'flex', alignItems: 'flex-start', gap: 10, borderTop: '1px solid var(--border)' }}>
                <span style={{ fontSize: 18, marginTop: 2 }}>📍</span>
                <div>
                  <p style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-dark)' }}>Vidya Boys Hostel (PG 1 &amp; PG 2 — Nearby Campus)</p>
                  <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                    Om Vihar Colony, Near ABES Engineering College, Ghaziabad, UP (201009)
                  </p>
                  <a
                    href="https://maps.app.goo.gl/o5keUKoczUnceEoG7"
                    target="_blank"
                    rel="noreferrer"
                    style={{
                      display: 'inline-flex', alignItems: 'center', gap: 4,
                      marginTop: 8, fontSize: 12, fontWeight: 600,
                      color: 'var(--hostel-color)', textDecoration: 'none',
                    }}
                  >
                    Get Directions ↗
                  </a>
                </div>
              </div>
            </div>
          </div>
          <div>
            <h3 style={{ fontFamily: "'Playfair Display',serif", fontSize: 18, color: 'var(--text-dark)', marginBottom: 16 }}>What is Nearby</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {NEARBY.map(([icon, h, p]) => (
                <div key={h} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px', background: 'var(--white)', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)' }}>
                  <span style={{ fontSize: 20 }}>{icon}</span>
                  <div>
                    <p style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-dark)' }}>{h}</p>
                    <p style={{ fontSize: 11, color: 'var(--text-muted)' }}>{p}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── Rules ── */}
      <section className="section section-alt">
        <div className="section-header">
          <span className="section-tag">Hostel Rules</span>
          <h2>Safe and Disciplined Environment</h2>
          <p>Simple rules that make the hostel safe and comfortable for everyone.</p>
        </div>
        <div className="grid-2" style={{ gap: 14 }}>
          {RULES.map(([icon, h, p]) => (
            <div key={h} style={{ display: 'flex', gap: 12, padding: '14px 16px', background: 'var(--white)', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', alignItems: 'flex-start' }}>
              <span style={{ fontSize: 18, flexShrink: 0 }}>{icon}</span>
              <div>
                <p style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-dark)' }}>{h}</p>
                <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>{p}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ── Testimonials ── */}
      <section className="section">
        <div className="section-header">
          <span className="section-tag">Student Reviews</span>
          <h2>What Students Say</h2>
        </div>
        <div className="testimonials-grid">
          {TESTIMONIALS.map((t) => <TestimonialCard key={t.name} {...t} />)}
        </div>
      </section>

      {/* ── FAQ Section ── */}
      <section className="section section-alt">
        <div className="section-header">
          <span className="section-tag">Frequently Asked Questions</span>
          <h2>FAQs</h2>
        </div>
        <div className="hostel-faq-list">
          <div style={{ background: 'white', padding: '20px', borderRadius: '10px', border: '1px solid var(--border)' }}>
            <h3 style={{ marginBottom: '10px', fontSize: '1.1rem' }}>What are the hostel fees in Ghaziabad?</h3>
            <p style={{ color: 'var(--text-muted)' }}>Vidya Boys Hostel offers highly affordable fees, which includes daily 3-time healthy home-style food, WiFi, and room cleaning.</p>
          </div>
          <div style={{ background: 'white', padding: '20px', borderRadius: '10px', border: '1px solid var(--border)' }}>
            <h3 style={{ marginBottom: '10px', fontSize: '1.1rem' }}>Is this hostel near ABES College?</h3>
            <p style={{ color: 'var(--text-muted)' }}>Yes, our hostel is at a walking distance from ABES College (Crossings Republik) and Om Vihar. Students yahan se easily auto/paidal aaja sakte hain.</p>
          </div>
          <div style={{ background: 'white', padding: '20px', borderRadius: '10px', border: '1px solid var(--border)' }}>
            <h3 style={{ marginBottom: '10px', fontSize: '1.1rem' }}>How is the mess food?</h3>
            <p style={{ color: 'var(--text-muted)' }}>100% Pure Veg home-style food. Daily fresh vegetables, roti, rice, and special items on weekends.</p>
          </div>
        </div>
      </section>

      {/* ── Online Bed Booking & Admission Portal ── */}
      <section className="section" id="hostel-admission">
        <div className="section-header">
          <span className="section-tag">Smart Hostel Portal</span>
          <h2>Book Your Bed &amp; Online Admission</h2>
          <p>Limited rooms available. Visit or call us anytime, or complete your online bed booking in full screen below.</p>
        </div>
        <div className="hostel-admission-stack">
          <div className="hostel-contact-top">
            <div>
              <h3 style={{ fontFamily: "'Playfair Display', serif", fontSize: 20, color: 'var(--text-dark)', marginBottom: 6 }}>
                Visit or Call Warden Desk
              </h3>
              <p style={{ fontSize: 13, color: 'var(--text-muted)', lineHeight: 1.6 }}>
                Come visit Vidya Boys Hostel in person or book your bed online below in 60 seconds.
              </p>
              <div className="hostel-contact-items-row">
                {CONTACT_ITEMS.map(([icon, main, sub]) => (
                  <div key={main} className="contact-item" style={{ marginBottom: 0 }}>
                    <div className="contact-item-icon">{icon}</div>
                    <div className="contact-item-text">{main}<span>{sub}</span></div>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <div style={{ background: 'var(--hostel-bg)', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', padding: '14px 16px' }}>
                <p style={{ fontSize: 13, fontWeight: 700, color: 'var(--hostel-dark)' }}>📋 Documents Needed at Admission</p>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 16px', marginTop: 8 }}>
                  {DOCS.map((d) => <span key={d} style={{ fontSize: 12, color: 'var(--text-muted)' }}>• {d}</span>)}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 12, alignItems: 'center' }}>
                <Link to="/hostel-register" className="lms-btn lms-btn-outline lms-btn-sm">
                  Full Hostel Portal ↗
                </Link>
                <a
                  href="https://admin.vidyagroups.in/?module=hostel"
                  rel="nofollow noopener noreferrer"
                  className="lms-btn lms-btn-outline lms-btn-sm"
                >
                  <ShieldCheck size={14} /> Warden Dashboard
                </a>
                <Link to="/hostel-near-abes-college" style={{ fontSize: 12, fontWeight: 600, color: 'var(--hostel-color)', textDecoration: 'underline' }}>Hostel near ABES</Link>
                <Link to="/hostel-in-crossing-republik" style={{ fontSize: 12, fontWeight: 600, color: 'var(--hostel-color)', textDecoration: 'underline' }}>Crossing Republik</Link>
                <Link to="/library" style={{ fontSize: 12, fontWeight: 600, color: 'var(--hostel-color)', textDecoration: 'underline' }}>24×7 Study Library</Link>
              </div>
            </div>
          </div>

          <HostelRegistrationForm />
        </div>
      </section>

      {/* ── CTA ── */}
      <section className="cta-banner">
        <h2>Limited Rooms — Book Before They Fill Up!</h2>
        <p style={{ color: 'var(--green-light)' }}>
          Rooms fill up quickly every admission season. WhatsApp us now.
        </p>
        <a href="https://wa.me/919999993069?text=I%20want%20to%20book%20a%20room%20at%20Vidya%20Boys%20Hostel" className="btn-primary">
          💬 Check Room Availability
        </a>
      </section>
    </div>
  );
}
