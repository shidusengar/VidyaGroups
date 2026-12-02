import { useEffect } from 'react';
import { Outlet } from 'react-router-dom';
import Navbar from './Navbar';
import Footer from './Footer';
import WhatsAppFloat from './WhatsAppFloat';
import AdminPortal from '../pages/AdminPortal';

export function AdminRouteGate({ defaultModule = 'library' }) {
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const host = window.location.hostname.toLowerCase();
    if (host === 'vidyagroups.in' || host === 'www.vidyagroups.in') {
      const target =
        defaultModule === 'hostel'
          ? 'https://admin.vidyagroups.in/?module=hostel'
          : 'https://admin.vidyagroups.in/';
      window.location.replace(target);
    }
  }, [defaultModule]);

  return <AdminPortal defaultModule={defaultModule} />;
}

export function SiteLayout() {
  const isAdminHost =
    typeof window !== 'undefined' &&
    window.location.hostname.toLowerCase().startsWith('admin.');

  if (isAdminHost) {
    return <AdminPortal />;
  }

  return (
    <>
      <Navbar />
      <Outlet />
      <Footer />
      <WhatsAppFloat />
    </>
  );
}
