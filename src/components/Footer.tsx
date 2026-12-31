import React from 'react';
import { Mail, MessageCircle, Instagram } from 'lucide-react';
import { BRAND, buildWhatsAppUrl } from '../data/brand';
import type { AppView } from '../types';

interface FooterProps {
  onNavigate: (view: AppView) => void;
}

export const Footer: React.FC<FooterProps> = ({ onNavigate }) => {
  const go = (view: AppView) => {
    onNavigate(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="border-t border-slate-200 dark:border-[#D6B36A]/20 bg-[#F3F6FC] dark:bg-[#040713] text-slate-700 dark:text-slate-300">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-14">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10">
          {/* Brand Column */}
          <div className="md:col-span-5 space-y-4">
            <div className="flex items-center gap-3">
              <div>
                <h2 className="font-display text-xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                  {BRAND.name}
                </h2>
                <p className="text-xs tracking-[0.14em] text-[#B58B40] dark:text-[#D6B36A] font-medium">
                  {BRAND.tagline}
                </p>
              </div>
            </div>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400 max-w-sm">
              Next-generation website development platform led by {BRAND.owner}. Explore 450+ unique website designs, customize your features, and reserve your build slot directly.
            </p>
          </div>

          {/* Navigation Column */}
          <div className="md:col-span-3 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Platform</h3>
            <ul className="space-y-2 text-sm">
              {[
                { label: 'Explore 450+ Demos', view: 'demos' as AppView },
                { label: 'Customization Wizard', view: 'wizard' as AppView },
                { label: 'Book Appointment', view: 'booking' as AppView },
                { label: 'Track Booking Status', view: 'lookup' as AppView },
                { label: 'Customer Dashboard', view: 'customer' as AppView },
                { label: 'Admin Portal', view: 'adminLogin' as AppView },
              ].map((item) => (
                <li key={item.view}>
                  <button
                    type="button"
                    onClick={() => go(item.view)}
                    className="hover:text-[#1769D2] dark:hover:text-[#D6B36A] transition-colors cursor-pointer"
                  >
                    {item.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact Column */}
          <div className="md:col-span-4 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Direct Contact</h3>
            <p className="text-sm text-slate-600 dark:text-slate-400">Owner: {BRAND.owner}</p>
            <div className="space-y-2.5 text-sm">
              <a
                href={buildWhatsAppUrl('Hello! I would like to discuss a website development project with NEXTRA AI.')}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2.5 hover:text-[#1769D2] dark:hover:text-[#D6B36A] transition-colors"
              >
                <MessageCircle className="w-4 h-4 shrink-0 text-emerald-500" />
                <span>WhatsApp: +91 {BRAND.whatsappNumber}</span>
              </a>
              <a
                href={`mailto:${BRAND.email}`}
                className="flex items-center gap-2.5 hover:text-[#1769D2] dark:hover:text-[#D6B36A] transition-colors"
              >
                <Mail className="w-4 h-4 shrink-0 text-[#1769D2] dark:text-[#4DA6FF]" />
                <span>{BRAND.email}</span>
              </a>
              <a
                href={BRAND.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2.5 hover:text-[#1769D2] dark:hover:text-[#D6B36A] transition-colors"
              >
                <Instagram className="w-4 h-4 shrink-0 text-[#7544D6] dark:text-[#A78BFA]" />
                <span>Instagram: {BRAND.instagramHandle}</span>
              </a>
            </div>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-slate-200 dark:border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
          <p>© {new Date().getFullYear()} {BRAND.fullTitle}. All rights reserved.</p>
          <div className="flex items-center gap-4">
            <button type="button" onClick={() => go('about')} className="hover:text-slate-900 dark:hover:text-white cursor-pointer">
              About Us
            </button>
            <button type="button" onClick={() => go('contact')} className="hover:text-slate-900 dark:hover:text-white cursor-pointer">
              Contact
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
};
