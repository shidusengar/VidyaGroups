import { Helmet } from 'react-helmet-async';
import { Link, useLocation } from 'react-router-dom';
import { ArrowRight, CheckCircle, HelpCircle, MapPin, MessageCircle } from 'lucide-react';
import ContactForm from '../components/ContactForm';

const LOCAL_HIGHLIGHTS = {
  'ABES College': {
    landmarks: 'Om Vihar Colony, NH-24 Bypass, and ABES Engineering College Gate',
    audience: 'B.Tech, MBA, and competitive exam students studying near ABES College',
    connectivity: '2–5 minutes walking distance from ABES Engineering College & Crossing Republik',
  },
  'Crossing Republik': {
    landmarks: 'Crossing Republik Townships, ABESIT, and NH-24 Service Road',
    audience: 'College students and working professionals in Crossing Republik high-rises',
    connectivity: 'Direct NH-24 access within 5 minutes of Om Vihar Colony campus',
  },
  'Indirapuram': {
    landmarks: 'Vaibhav Khand, Shakti Khand, Gyankhand, and Niti Khand, Indirapuram',
    audience: 'UPSC/SSC aspirants, college learners, and professionals across Indirapuram',
    connectivity: 'Convenient access via NH-24 & Vaishali/Electronic City metro corridor',
  },
  'Kaushambi': {
    landmarks: 'Kaushambi Metro Station, Anand Vihar border, and EDM Mall area',
    audience: 'CA, UPSC, SSC students and office-goers commuting via Kaushambi Metro',
    connectivity: 'Easy connectivity along Link Road & NH-24 corridor to our Ghaziabad campus',
  },
  'Ghaziabad': {
    landmarks: 'Raj Nagar, Kavi Nagar, Indirapuram, Vaishali, Vasundhara, and Crossing Republik',
    audience: 'Homeowners, commercial buildings, schools, and factories across Ghaziabad district',
    connectivity: 'Local Ghaziabad site-survey engineers with fast 24-hour inspection turnaround',
  },
  'Noida': {
    landmarks: 'Sector 62, Sector 63, Sector 18, Sector 50, and Noida Expressway sectors',
    audience: 'Independent houses, IT offices, and commercial rooftops across Noida',
    connectivity: 'Dedicated Noida technical & UPPCL/PVVNL net-metering documentation team',
  },
  'Greater Noida': {
    landmarks: 'Alpha, Beta, Gamma Sectors, Pari Chowk, Knowledge Park, and Noida Extension (Greater Noida West)',
    audience: 'Villas, hostels, universities, and industrial units in Greater Noida & Noida Extension',
    connectivity: 'Complete rooftop survey, Tier-1 mono-PERC / bifacial panels & subsidy filing',
  },
  'Hapur': {
    landmarks: 'Hapur City, Garh Road, Modi Nagar Road, and surrounding agricultural/residential zones',
    audience: 'Homes, shops, schools, and cold storages in Hapur looking to slash power bills',
    connectivity: 'Same-week Hapur installation crew & full PM Surya Ghar subsidy support',
  },
  'Meerut': {
    landmarks: 'Shastri Nagar, Modipuram, Pallavpuram, Cantt, and Delhi Road, Meerut',
    audience: 'Residential rooftops, hospitals, coaching centers, and businesses in Meerut',
    connectivity: 'End-to-end engineering, PVVNL net-metering & 25-year panel performance warranty',
  },
};

const DATA = {
  hostel: {
    theme: 'theme-hostel',
    mainPath: '/hostel',
    mainLabel: 'View All Hostel Rooms & Fees',
    secondaryPath: '/mess',
    secondaryLabel: 'See Included Veg Mess Menu',
    img: "url('https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=1200&q=80')",
    badge: 'Premium Boys PG & Hostel',
    getTitle: (loc) => `Best Boys Hostel & PG near ${loc}`,
    desc: (loc, info) =>
      `Looking for a safe, clean, and affordable boys hostel near ${loc}? Vidya Boys Hostel serves students around ${info.landmarks} with furnished single & double rooms, 3-time pure veg home-style food, high-speed WiFi, RO water, and direct access to our 24×7 AC Study Library.`,
    highlightsTitle: (loc) => `Why Students near ${loc} Choose Vidya Boys Hostel`,
    features: ['High-Speed WiFi & Power Backup', 'RO Drinking Water', '24×7 CCTV & Warden Security', 'In-House Pure Veg Mess Included'],
    packageSummary: 'Clean furnished single & double sharing rooms with attached Vidya Mess & optional 24×7 AC Study Library seat.',
    getFaqs: (loc, info) => [
      {
        q: `How far is Vidya Boys Hostel from ${loc}?`,
        a: `Our hostel in Om Vihar Colony offers ${info.connectivity}, making daily college commute effortless.`,
      },
      {
        q: 'Is food included in the monthly hostel fee?',
        a: 'Yes, healthy pure vegetarian Breakfast, Lunch, and Dinner from Vidya Mess are included, along with WiFi, RO water, and 24×7 security.',
      },
      {
        q: 'Can hostel students also use Vidya Library?',
        a: 'Yes, our quiet 24×7 air-conditioned study library is right behind Vidya Boys Hostel so residents can prepare comfortably.',
      },
    ],
    schemaType: 'LodgingBusiness',
  },
  mess: {
    theme: 'theme-mess',
    mainPath: '/mess',
    mainLabel: 'View Mess Timings & Meal Plans',
    secondaryPath: '/hostel',
    secondaryLabel: 'Explore Boys Hostel Accommodation',
    img: "url('https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=1200&q=80')",
    badge: '100% Pure Vegetarian Mess & Tiffin',
    getTitle: (loc) => `Top Tiffin & Mess Service in ${loc}`,
    desc: (loc, info) =>
      `Missing healthy home-cooked food near ${loc}? Vidya Mess prepares fresh, hygienic 100% pure vegetarian Breakfast, Lunch, and Dinner for ${info.audience} around ${info.landmarks} with affordable monthly packages.`,
    highlightsTitle: (loc) => `Pure Veg Homely Meals for ${loc} Students`,
    features: ['100% Pure Vegetarian Kitchen', 'Fresh Seasonal Sabzi & Roti Daily', 'Hygienic Dining & Tiffin Packs', 'Budget Monthly Student Plans'],
    packageSummary: 'Freshly cooked Breakfast (8:00–9:30 AM), Lunch (12:00–2:00 PM), and Dinner (7:30–9:30 PM) with zero recycled oil.',
    getFaqs: (loc) => [
      {
        q: `Does Vidya Mess provide tiffin and dining options for ${loc}?`,
        a: `Yes, students and working professionals from ${loc} can join our monthly dining or tiffin plans with freshly prepared 3-time vegetarian meals.`,
      },
      {
        q: 'Is the food completely vegetarian and hygienic?',
        a: 'Yes, Vidya Mess is 100% pure veg with daily fresh vegetables, filtered RO water cooking, and clean dining hygiene.',
      },
      {
        q: 'What are the daily meal timings?',
        a: 'Breakfast is served 8:00–9:30 AM, Lunch 12:00–2:00 PM, and Dinner 7:30–9:30 PM on all 7 days.',
      },
    ],
    schemaType: 'FoodEstablishment',
  },
  library: {
    theme: 'theme-library',
    mainPath: '/library-register',
    mainLabel: 'Reserve Seat Online (Up to ₹200 Off)',
    secondaryPath: '/library',
    secondaryLabel: 'View All Shift Fees & 80+ Seats',
    img: "url('https://images.unsplash.com/photo-1568667256549-094345857637?auto=format&fit=crop&w=1200&q=80')",
    badge: '24×7 Peaceful AC Study Library',
    getTitle: (loc) => `Best Study Library & Reading Room in ${loc}`,
    desc: (loc, info) =>
      `Looking for a quiet reading hall near ${loc} for UPSC, SSC, Banking, NEET, or semester exams? Vidya Library welcomes ${info.audience} near ${info.landmarks} with pin-drop silence, AC comfort, high-speed WiFi, and flexible 6 Hr, 10 Hr, 12 Hr & 24 Hr shifts.`,
    highlightsTitle: (loc) => `Why ${loc} Aspirants Study at Vidya Library`,
    features: ['80+ Dedicated Cushioned Seats', 'Pin-Drop Silence & Full AC', 'High-Speed Fiber WiFi & Power Backup', 'Flexible 6 Hr, 10 Hr, 12 Hr & 24 Hr Slots'],
    packageSummary: 'Morning shifts (6 Hr / 10 Hr / 12 Hr), Night shift (12 Hr), and Full Day (24 Hr) access — plus instant ₹100–₹200 online registration coupon!',
    getFaqs: (loc, info) => [
      {
        q: `What study shifts are available for aspirants from ${loc}?`,
        a: `You can choose Morning (6 Hr), Morning (10 Hr), Morning (12 Hr), Night (12 Hr), or Full Day (24 Hr) access with ${info.connectivity}.`,
      },
      {
        q: 'How can I reserve my seat online?',
        a: 'Click "Reserve Seat Online" to view live available seat numbers (80+ seats), pick your shift, apply an instant ₹100–₹200 online coupon, and generate your Digital Student ID Card.',
      },
      {
        q: 'Are AC, WiFi, and lockers included?',
        a: 'Yes, air-conditioning, high-speed fiber WiFi, RO water, and 24×7 power backup are included with every membership; dedicated book lockers are available at a nominal fee.',
      },
    ],
    schemaType: 'Library',
  },
  solar: {
    theme: 'theme-solar',
    mainPath: '/solar',
    mainLabel: 'Use Solar Bill & Subsidy Calculator',
    secondaryPath: '/contact',
    secondaryLabel: 'Book Free Rooftop Survey',
    img: "url('/assets/solar-company-hero.jpg')",
    badge: 'PM Surya Ghar Subsidy Partners',
    getTitle: (loc) => `Best Solar Panel Company in ${loc}`,
    desc: (loc, info) =>
      `Cut your electricity bill by up to 90% in ${loc}. Vidya Solar Services provides end-to-end On-Grid, Off-Grid, and Hybrid solar rooftop installations across ${info.landmarks} with Tier-1 panels, net metering, and full PM Surya Ghar Yojana subsidy up to ₹78,000.`,
    highlightsTitle: (loc) => `Complete Solar Installation Service in ${loc}`,
    features: ['Up to ₹78,000 PM Surya Ghar Subsidy', 'DISCOM Net Metering & Paperwork', 'Tier-1 Mono-PERC & Bifacial Panels', '25-Year Performance Warranty'],
    packageSummary: '1kW to 100kW+ Residential & Commercial solar rooftop packages with 5-year free AMC support across NCR & Western UP.',
    getFaqs: (loc, info) => [
      {
        q: `Does Vidya Solar handle PM Surya Ghar subsidy in ${loc}?`,
        a: `Yes! We manage registration, feasibility approval, installation across ${info.landmarks}, net metering, and direct-to-bank subsidy tracking up to ₹78,000.`,
      },
      {
        q: `How quickly can you do a site survey in ${loc}?`,
        a: `${info.connectivity}, so you receive a free rooftop shadow analysis and custom kW quotation within 24 hours.`,
      },
      {
        q: 'What panel warranty and maintenance do you provide?',
        a: 'We install ALMM-approved Tier-1 panels backed by a 25-year performance warranty plus preventive cleaning and AMC support.',
      },
    ],
    schemaType: 'HomeAndConstructionBusiness',
  },
};

const ALL_LOCAL_PAGES = [
  { to: '/library-in-indirapuram', label: 'Library in Indirapuram' },
  { to: '/library-in-kaushambi', label: 'Library in Kaushambi' },
  { to: '/hostel-near-abes-college', label: 'Hostel near ABES College' },
  { to: '/hostel-in-crossing-republik', label: 'Hostel in Crossing Republik' },
  { to: '/tiffin-service-in-indirapuram', label: 'Tiffin in Indirapuram' },
  { to: '/tiffin-service-in-kaushambi', label: 'Tiffin in Kaushambi' },
  { to: '/solar-company-in-ghaziabad', label: 'Solar in Ghaziabad' },
  { to: '/solar-company-in-noida', label: 'Solar in Noida' },
  { to: '/solar-company-in-greater-noida', label: 'Solar in Greater Noida' },
  { to: '/solar-company-in-hapur', label: 'Solar in Hapur' },
  { to: '/solar-company-in-meerut', label: 'Solar in Meerut' },
];

export default function LandingPage({ service, location }) {
  const { pathname } = useLocation();
  const data = DATA[service];
  if (!data) return null;

  const localInfo = LOCAL_HIGHLIGHTS[location] || {
    landmarks: `${location} and nearby Ghaziabad NCR sectors`,
    audience: `Students, families, and businesses in ${location}`,
    connectivity: `Fast support and direct service connectivity for ${location}`,
  };

  const title = data.getTitle(location);
  const desc = data.desc(location, localInfo);
  const faqs = data.getFaqs(location, localInfo);
  const canonicalUrl = `https://www.vidyagroups.in${pathname}`;
  const whatsappDigits = service === 'library' ? '919999893075' : '919999993069';

  const localBusinessSchema = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': data.schemaType,
    name: `Vidya Groups — ${title}`,
    description: desc,
    url: canonicalUrl,
    areaServed: location,
    telephone: `+91-${whatsappDigits.slice(2)}`,
    address: {
      '@type': 'PostalAddress',
      streetAddress: 'Om Vihar Colony, Near ABES Engineering College',
      addressLocality: 'Ghaziabad',
      addressRegion: 'UP',
      postalCode: '201009',
      addressCountry: 'IN',
    },
  });

  const faqSchema = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((item) => ({
      '@type': 'Question',
      name: item.q,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.a,
      },
    })),
  });

  const breadcrumbSchema = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://www.vidyagroups.in/' },
      { '@type': 'ListItem', position: 2, name: data.badge, item: `https://www.vidyagroups.in/${service}` },
      { '@type': 'ListItem', position: 3, name: title, item: canonicalUrl },
    ],
  });

  const siblingPages = ALL_LOCAL_PAGES.filter((p) => p.to !== pathname);

  return (
    <div>
      <Helmet bodyAttributes={{ class: data.theme }}>
        <title>{`${title} | Vidya Groups`}</title>
        <meta name="description" content={desc} />
        <link rel="canonical" href={canonicalUrl} />

        <script type="application/ld+json">{localBusinessSchema}</script>
        <script type="application/ld+json">{faqSchema}</script>
        <script type="application/ld+json">{breadcrumbSchema}</script>
      </Helmet>

      {/* Hero */}
      <section className="modern-hero" style={{ backgroundImage: data.img, minHeight: '62vh', paddingTop: '140px' }}>
        <div className="modern-hero-content glass-panel" style={{ maxWidth: 680 }}>
          <div className="hero-badge" style={{ marginBottom: 16 }}>{data.badge}</div>
          <h1 style={{ fontFamily: "'Playfair Display',serif", fontSize: 'clamp(2rem,4.5vw,3rem)', fontWeight: 900, color: 'white', lineHeight: 1.15, marginBottom: 16 }}>
            {title}
          </h1>
          <p style={{ fontSize: 16, color: 'rgba(255,255,255,0.85)', lineHeight: 1.7, marginBottom: 24 }}>
            {desc}
          </p>
          <div className="hero-btns">
            <Link to={data.mainPath} className="btn-primary">
              {data.mainLabel} <ArrowRight size={16} style={{ marginLeft: 4 }} />
            </Link>
            <a href={`https://wa.me/${whatsappDigits}`} className="btn-outline">
              <MessageCircle size={18} style={{ marginRight: 6 }} /> WhatsApp Us
            </a>
          </div>
        </div>
      </section>

      {/* Local Coverage & Features */}
      <section className="section section-alt">
        <div className="section-header">
          <span className="section-tag">Why Choose Vidya Groups?</span>
          <h2>{data.highlightsTitle(location)}</h2>
          <p>{data.packageSummary}</p>
        </div>
        <div className="grid-4" style={{ maxWidth: 1040, margin: '0 auto 28px' }}>
          {data.features.map((f) => (
            <div key={f} style={{ background: 'var(--white)', padding: '22px', borderRadius: '12px', border: '1px solid var(--border)', textAlign: 'center' }}>
              <CheckCircle size={30} color="var(--theme-main)" style={{ marginBottom: 10 }} />
              <h3 style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-dark)' }}>{f}</h3>
            </div>
          ))}
        </div>

        <div
          style={{
            maxWidth: 1040,
            margin: '0 auto',
            background: 'var(--white)',
            border: '1px solid var(--border)',
            borderRadius: '14px',
            padding: '22px 24px',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
            gap: '18px',
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 700, color: 'var(--theme-main)', marginBottom: 6 }}>
              <MapPin size={16} /> Areas Covered in {location}
            </div>
            <p style={{ fontSize: 13.5, color: 'var(--text-mid)', lineHeight: 1.6 }}>{localInfo.landmarks}</p>
          </div>
          <div>
            <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-dark)', marginBottom: 6 }}>Who We Serve</div>
            <p style={{ fontSize: 13.5, color: 'var(--text-mid)', lineHeight: 1.6 }}>{localInfo.audience}</p>
          </div>
          <div>
            <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-dark)', marginBottom: 6 }}>Quick Access</div>
            <p style={{ fontSize: 13.5, color: 'var(--text-mid)', lineHeight: 1.6, marginBottom: 10 }}>{localInfo.connectivity}</p>
            <Link to={data.secondaryPath} style={{ fontSize: 13, fontWeight: 700, color: 'var(--theme-main)', textDecoration: 'underline' }}>
              {data.secondaryLabel} →
            </Link>
          </div>
        </div>
      </section>

      {/* Local FAQs */}
      <section className="section">
        <div className="section-header">
          <span className="section-tag">FAQs</span>
          <h2>Common Questions in {location}</h2>
        </div>
        <div style={{ maxWidth: 820, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {faqs.map((item) => (
            <div key={item.q} style={{ background: 'var(--white)', padding: '20px 22px', borderRadius: '12px', border: '1px solid var(--border)' }}>
              <h3 style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 16, fontWeight: 700, color: 'var(--text-dark)', marginBottom: 8 }}>
                <HelpCircle size={18} color="var(--theme-main)" style={{ flexShrink: 0 }} /> {item.q}
              </h3>
              <p style={{ fontSize: 14, color: 'var(--text-mid)', lineHeight: 1.65 }}>{item.a}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Contact Form for the specific location */}
      <section className="section section-alt" id="contact">
        <div className="section-header">
          <span className="section-tag">Book Now</span>
          <h2>Get Callback for {location}</h2>
          <p>Leave your details below and our {location} team will call you back.</p>
        </div>
        <div style={{ maxWidth: 600, margin: '0 auto 36px', background: 'var(--white)', padding: '32px', borderRadius: 'var(--radius)', border: '1px solid var(--border)', boxShadow: 'var(--shadow-md)' }}>
          <ContactForm
            fields={[
              { name: 'name', label: 'Name *', type: 'text' },
              { name: 'mobile', label: 'Mobile Number *', type: 'tel' },
              { name: 'query', label: 'Your Requirement', type: 'textarea' },
            ]}
            submitLabel="Submit Request →"
            onSubmit={() => alert('Thank you! Our team will contact you shortly.')}
          />
        </div>

        {/* Related Service Areas (Crawlable Internal Links) */}
        <div style={{ maxWidth: 960, margin: '0 auto', textAlign: 'center' }}>
          <p style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-muted)', marginBottom: 12 }}>
            Explore Other Vidya Groups Locations
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 8 }}>
            {siblingPages.map((p) => (
              <Link
                key={p.to}
                to={p.to}
                style={{
                  fontSize: 12.5,
                  fontWeight: 600,
                  padding: '6px 12px',
                  borderRadius: 999,
                  background: 'var(--white)',
                  border: '1px solid var(--border)',
                  color: 'var(--text-dark)',
                  textDecoration: 'none',
                }}
              >
                {p.label}
              </Link>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
