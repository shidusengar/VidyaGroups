import { useEffect, useSyncExternalStore } from 'react';
import { Outlet } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import Navbar from './Navbar';
import Footer from './Footer';
import WhatsAppFloat from './WhatsAppFloat';
import LibraryAdmin from '../pages/LibraryAdmin';

const emptySubscribe = () => () => {};

function useIsAdminHost() {
  return useSyncExternalStore(
    emptySubscribe,
    () =>
      typeof window !== 'undefined' &&
      window.location.hostname.toLowerCase().startsWith('admin.'),
    () => false
  );
}

export function AdminRouteGate() {
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const host = window.location.hostname.toLowerCase();
    if (host === 'vidyagroups.in' || host === 'www.vidyagroups.in') {
      window.location.replace('https://admin.vidyagroups.in/');
    }
  }, []);

  return <LibraryAdmin />;
}

export function SiteLayout() {
  const isAdminHost = useIsAdminHost();

  if (isAdminHost) {
    return (
      <HelmetProvider>
        <LibraryAdmin />
      </HelmetProvider>
    );
  }

  return (
    <HelmetProvider>
      <Navbar />
      <Outlet />
      <Footer />
      <WhatsAppFloat />
    </HelmetProvider>
  );
}
