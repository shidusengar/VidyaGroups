import { ViteReactSSG } from 'vite-react-ssg'
import { routes } from './routes.jsx'
import './index.css'
import './styles/global.css'

// Admin subdomain serves /library-admin.html at "/" while the router matches "/";
// clear SSR hydration marker on admin hosts/paths so React mounts cleanly via createRoot without #418 mismatch.
if (
  typeof document !== 'undefined' &&
  (window.location.hostname.toLowerCase().startsWith('admin.') ||
    window.location.pathname === '/library-admin' ||
    window.location.pathname === '/hostel-admin')
) {
  const rootEl = document.getElementById('root')
  if (rootEl) {
    rootEl.removeAttribute('data-server-rendered')
  }
}

export const createRoot = ViteReactSSG({ routes })
