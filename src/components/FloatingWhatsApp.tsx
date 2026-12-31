import React from 'react';
import { MessageCircle, Phone } from 'lucide-react';
import { BRAND, buildWhatsAppUrl } from '../data/brand';

interface FloatingWhatsAppProps {
  bookingRef?: string | null;
}

export const FloatingWhatsApp: React.FC<FloatingWhatsAppProps> = ({ bookingRef }) => {
  const message = bookingRef
    ? `Hello! I would like to discuss my NEXTRA AI website booking (Reference: ${bookingRef}).`
    : 'Hello! I would like assistance with booking a website at NEXTRA AI.';

  return (
    <div className="fixed bottom-4 left-4 z-30 flex items-center gap-2">
      <a
        href={`tel:+${BRAND.whatsappIntl}`}
        aria-label={`Call ${BRAND.owner} at +91 ${BRAND.whatsappNumber}`}
        className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-[#0B1530] hover:bg-[#1769D2] text-white border border-[#D6B36A]/45 shadow-lg transition-transform duration-200 hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#168BFF]"
      >
        <Phone className="w-4 h-4 shrink-0" />
      </a>
      <a
        href={buildWhatsAppUrl(message)}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Contact Kishan Kumar on WhatsApp"
        className="inline-flex items-center justify-center gap-1.5 w-11 h-11 sm:w-auto sm:h-11 sm:px-3.5 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-950/30 transition-transform duration-200 hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400"
      >
        <MessageCircle className="w-4 h-4 shrink-0" />
        <span className="hidden sm:inline text-xs font-semibold whitespace-nowrap">WhatsApp</span>
      </a>
    </div>
  );
};
