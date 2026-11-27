
# Vidya Groups Corporate Website

This is the official corporate website for **Vidya Groups**, serving the Ghaziabad & NCR regions. The project is built using a modern React Static Site Generation (SSG) architecture for ultra-fast performance and top-tier Local SEO.

## 🚀 Tech Stack

- **Framework**: React 18 + Vite
- **Static Site Generation (SSG)**: `vite-react-ssg` (Generates fully static HTML files for every route)
- **Routing**: `react-router-dom`
- **SEO & Meta Tags**: `react-helmet-async` (Injects titles, meta descriptions, and JSON-LD schema)
- **Icons**: `lucide-react`
- **Styling**: Vanilla CSS (Global variables, Glassmorphism, specific themes per vertical)

## 📁 Project Structure & Verticals

Vidya Groups operates in 4 major verticals, each with its own theme and landing page:
1. **Vidya Hostel** (Boys PG & Hostel)
2. **Vidya Mess** (Tiffin & Homely Meals)
3. **Vidya Library** (Premium Reading Space)
4. **Vidya Solar** (Solar Panel Installation & PM Surya Ghar Subsidy)

All pages have been optimized with professional English copy and modern UI components.

## ⚙️ How to Run Locally

To start development and see changes in real-time:

```bash
# 1. Install dependencies
npm install

# 2. Start the development server
npm run dev
```

## 🏗️ How to Build & Deploy

This website is designed to be hosted on any static hosting provider (Vercel, Netlify, Hostinger, Firebase, GitHub Pages).

```bash
# Generate the static HTML/CSS/JS files
npm run build
```
Once the build is complete, simply upload the contents of the **`dist/`** folder to your hosting provider.

## 🛠️ Where to Change Information

If you need to update contact details, phone numbers, or add new cities for SEO in the future, check these files:

- **Phone Numbers & WhatsApp Links**: 
  - `src/components/Navbar.jsx`
  - `src/components/Footer.jsx`
  - `src/components/WhatsAppFloat.jsx`
  - *Individual pages* (`Home.jsx`, `Solar.jsx`, `Hostel.jsx`, etc.) in the Contact section.
- **Local SEO Landing Pages**: 
  - To add a new city (e.g., "Solar Company in Delhi"), simply open `src/routes.jsx` and add a new route using the `LandingPage` component. The system will automatically generate a dedicated HTML page for it!
- **Colors & Themes**:
  - `src/styles/global.css` contains all the `--theme-main` and `--theme-dark` variables for each specific service.

## 🔍 SEO Features (Programmatic SEO)

This codebase dynamically generates location-specific landing pages for target keywords. For example, `src/routes.jsx` tells the SSG builder to generate files like:
- `/hostel-near-abes-college.html`
- `/solar-company-in-ghaziabad.html`
- `/tiffin-service-in-indirapuram.html`

A complete `sitemap.xml` and `robots.txt` are included in the `public/` directory for Google Search Console integration. Google Analytics (GA4) tracking is also injected into `index.html`.

## 📚 Vidya Library Management System (LMS)

Vidya Library includes a built-in Student Registration & Owner Management Dashboard powered by React + Firebase (with automatic Local Mode browser fallback):

- **Online Registration (`/library` & `/library-register`)**: Students fill out their details, select an available seat (`S-01` to `S-50`), view auto-calculated Start & Expiry dates, optionally pay via the Owner's QR code (or choose Pay at Counter), and get an instant printable Registration Pass.
- **Owner Admin Dashboard (`/library-admin`)**:
  - Live metrics for **Active Studying**, **Expiring in 2–3 Days**, **Fee Due / Overdue**, **Left Library**, **Pending Approvals**, and **Monthly Collection**.
  - Interactive **50-Seat Live Map** with 1-click Walk-in admission, Registration approval, Plan renewal, Mark as Left (frees seat), and CSV Export.
  - **QR Code & Settings Tab**: Upload your UPI/Bank QR code image directly from your device, toggle the QR payment step ON/OFF, edit plan fees, and change the dashboard password (default Local Mode password: `Vidya@2026`).
- **Cloud Sync, Vidya Library WhatsApp & Daily Auto-Reminders**:
  - Copy `.env.example` to `.env` and add your Firebase Web App credentials to sync across mobile and laptop in real time.
  - Inside `/library-admin` → **Auto-Reminders** tab, connect your **Vidya Library** WhatsApp Business number (instant 1-click **Send Reminder** with pre-filled QR renewal link `?renew=VL-...`) OR connect **Meta WhatsApp Cloud API / Wati / Interakt** for 1-click & bulk automatic sending.
  - Add `FIREBASE_PROJECT_ID` plus your WhatsApp Cloud API secrets (`WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_ACCESS_TOKEN`, optional `WHATSAPP_TEMPLATE_NAME` or `WHATSAPP_WEBHOOK_URL`) and/or `RESEND_API_KEY` in GitHub Repository Secrets so `.github/workflows/library-reminders.yml` sends automated daily reminders at 9:00 AM IST.

