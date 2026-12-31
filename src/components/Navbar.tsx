import React, { useState } from 'react';
import { Menu, X, Sun, Moon, Search, User, ShieldCheck } from 'lucide-react';
import { BRAND } from '../data/brand';
import type { AppView, ThemeMode } from '../types';

interface NavbarProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onOpenSearch: () => void;
  userEmail?: string | null;
  isAdmin?: boolean;
  announcement?: string;
}

const NAV_LINKS: { label: string; view: AppView }[] = [
  { label: 'Demos', view: 'demos' },
  { label: 'Apps', view: 'apps' },
  { label: 'Customize', view: 'wizard' },
  { label: 'Book Slot', view: 'booking' },
  { label: 'Track', view: 'lookup' },
  { label: 'About', view: 'about' },
];

export const Navbar: React.FC<NavbarProps> = ({
  activeView,
  onNavigate,
  theme,
  onToggleTheme,
  onOpenSearch,
  userEmail,
  isAdmin,
  announcement,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (view: AppView) => {
    onNavigate(view);
    setMobileOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="sticky top-0 z-40">
      {/* Top Spiritual Greeting / Announcement Bar */}
      <div className="bg-[#0B1530] dark:bg-[#070B1A] text-[#E7C983] border-b border-[#D6B36A]/25">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-8 flex items-center justify-between gap-4 text-xs">
          <span className="font-heritage tracking-[0.18em] font-semibold whitespace-nowrap shrink-0">
            {BRAND.greeting}
          </span>
          <p className="hidden md:block truncate text-slate-300 text-[11px]">
            {announcement || BRAND.defaultAnnouncement}
          </p>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onOpenSearch}
              aria-label="Open global search"
              className="flex items-center gap-1 text-slate-200 hover:text-[#E7C983] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Search className="w-3.5 h-3.5" />
              <span className="hidden sm:inline text-[11px]">Search</span>
            </button>
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              className="flex items-center gap-1 text-slate-200 hover:text-[#E7C983] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline text-[11px]">{theme === 'dark' ? 'Light' : 'Dark'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main 3-Zone Header Bar */}
      <header className="nx-glass border-b border-slate-200/80 dark:border-[#D6B36A]/20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-6">
          {/* Zone 1: Single Official Brand Emblem — Original Golden Lotus */}
          <button
            type="button"
            onClick={() => handleNav('home')}
            className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 cursor-pointer group focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#168BFF] rounded-lg"
            aria-label="NEXTRA AI Home"
          >
            <img
              src={BRAND.logoPath}
              alt="NEXTRA AI"
              data-official-logo="navbar"
              className="w-10 h-10 rounded-full object-contain bg-[#050816] ring-1 ring-[#D6B36A]/70 shrink-0 transition-transform duration-200 group-hover:scale-105"
            />
            <div className="leading-none">
              <span className="font-display text-base sm:text-lg font-extrabold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0 block">
                {BRAND.name}
              </span>
              <span className="hidden sm:block text-[9px] tracking-[0.18em] font-semibold text-[#B58B40] dark:text-[#D6B36A] mt-0.5">
                AI PLATFORM
              </span>
            </div>
          </button>

          {/* Zone 2: Clean Single-Line Nav Links */}
          <nav className="hidden lg:flex items-center gap-7" aria-label="Primary Navigation">
            {NAV_LINKS.map((link) => {
              const isActive = activeView === link.view;
              return (
                <button
                  key={link.view}
                  type="button"
                  onClick={() => handleNav(link.view)}
                  className={`text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer pb-0.5 border-b-2 ${
                    isActive
                      ? 'text-[#1769D2] dark:text-[#4DA6FF] border-[#1769D2] dark:border-[#D6B36A]'
                      : 'text-slate-600 dark:text-slate-300 border-transparent hover:text-slate-950 dark:hover:text-white'
                  }`}
                >
                  {link.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Account / Admin + Primary Booking Action */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => handleNav(isAdmin ? 'admin' : 'adminLogin')}
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-semibold rounded-lg text-[#B58B40] dark:text-[#D6B36A] border border-[#D6B36A]/35 hover:bg-[#D6B36A]/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              aria-label={isAdmin ? 'Open Admin Dashboard' : 'Open Admin Login'}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Admin</span>
            </button>

            <button
              type="button"
              onClick={() => handleNav(userEmail ? 'customer' : 'auth')}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              aria-label={userEmail ? 'Customer Dashboard' : 'Sign In'}
            >
              <User className="w-4 h-4" />
              <span>{userEmail ? 'Portal' : 'Sign In'}</span>
            </button>

            <button
              type="button"
              onClick={() => handleNav('booking')}
              className="hidden sm:inline-flex px-4 py-2 text-xs font-semibold rounded-lg text-white bg-[#1769D2] dark:bg-[#168BFF] hover:bg-[#1255AE] dark:hover:bg-[#0E74E0] transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-sm"
            >
              Book Your Website
            </button>

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={mobileOpen}
              className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Navigation */}
        {mobileOpen && (
          <div className="lg:hidden border-t border-slate-200 dark:border-white/10 bg-white dark:bg-[#081026] px-4 py-4 space-y-1">
            {NAV_LINKS.map((link) => (
              <button
                key={link.view}
                type="button"
                onClick={() => handleNav(link.view)}
                className={`block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium ${
                  activeView === link.view
                    ? 'bg-[#1769D2]/10 text-[#1769D2] dark:text-[#4DA6FF]'
                    : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/5'
                }`}
              >
                {link.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => handleNav('contact')}
              className="block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/5"
            >
              Contact
            </button>
            <button
              type="button"
              onClick={() => handleNav(userEmail ? 'customer' : 'auth')}
              className="block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/5"
            >
              {userEmail ? 'Customer Dashboard' : 'Sign In / Sign Up'}
            </button>
            <button
              type="button"
              onClick={() => handleNav(isAdmin ? 'admin' : 'adminLogin')}
              className="block w-full text-left px-3 py-2.5 rounded-lg text-sm font-semibold text-[#B58B40] dark:text-[#D6B36A] hover:bg-slate-100 dark:hover:bg-white/5"
            >
              {isAdmin ? 'Admin Dashboard' : 'Admin Portal'}
            </button>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => handleNav('booking')}
                className="w-full py-2.5 rounded-lg text-sm font-semibold text-white bg-[#1769D2] dark:bg-[#168BFF]"
              >
                Book Your Website
              </button>
            </div>
          </div>
        )}
      </header>
    </div>
  );
};
