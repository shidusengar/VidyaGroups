import { useLocation } from 'react-router-dom';

/**
 * WhatsAppFloat — fixed floating WhatsApp button.
 *
 * Props:
 *  phone   {string} – WhatsApp number without "+" (optional override)
 *  message {string} – optional pre-filled message
 */
export default function WhatsAppFloat({
  phone,
  message = '',
}) {
  const location = useLocation();
  const isLibraryRoute = location.pathname.startsWith('/library');
  const effectivePhone = phone || (isLibraryRoute ? '919999893075' : '919999993069');

  const href = message
    ? `https://wa.me/${effectivePhone}?text=${encodeURIComponent(message)}`
    : `https://wa.me/${effectivePhone}`;

  return (
    <a
      href={href}
      className="whatsapp-float"
      title={isLibraryRoute ? 'WhatsApp Vidya Library' : 'WhatsApp Us'}
      target="_blank"
      rel="noreferrer"
    >
      💬
    </a>
  );
}
