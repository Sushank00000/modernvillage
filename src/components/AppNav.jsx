import { Link, useLocation } from 'react-router-dom';
import { useState } from 'react';
import { Home, FileText, MessageSquare, Bell, BookOpen, Menu, X, MapPin, ClipboardList, Globe } from 'lucide-react';
import NotificationBell from '@/components/NotificationBell';
import AlertsButton from '@/components/AlertsButton';
import { base44 } from '@/api/base44Client';
import { getCitizen, clearCitizen } from '@/lib/citizenSession';
import { useT, LANGUAGES } from '@/i18n';

export default function AppNav() {
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const { t, lang, setLang } = useT();

  const NAV_ITEMS = [
    { path: '/', label: t('nav.home'), icon: Home },
    { path: '/report', label: t('nav.report'), icon: FileText },
    { path: '/all-reports', label: t('nav.reports'), icon: BookOpen },
    { path: '/my-reports', label: t('nav.myReports'), icon: ClipboardList },
    { path: '/digipin-gallery', label: t('nav.digipin'), icon: MapPin },
    { path: '/chat', label: t('nav.chat'), icon: MessageSquare },
    { path: '/schemes', label: t('nav.schemes'), icon: Bell },
  ];

  const logoutCitizen = async () => {
    try { await base44.citizen.logout(); } catch { /* already logged out on the server */ }
    clearCitizen();
    window.location.href = '/';
  };

  return (
    <>
      <nav className="sticky top-0 z-50 bg-primary text-primary-foreground shadow-lg">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <Link to="/" className="flex items-center gap-2 text-lg font-bold">
            🌿 <span>ModernVillage</span>
          </Link>
          <div className="hidden items-center gap-1 md:flex">
            {NAV_ITEMS.map(item => (
              <Link
                key={item.path}
                to={item.path}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  location.pathname === item.path ? 'bg-white/20' : 'hover:bg-white/10'
                }`}
              >
                <item.icon className="h-4 w-4" />
                {item.label}
              </Link>
            ))}
          </div>
          <div className="flex items-center gap-1">
            <div className="flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1">
              <Globe className="h-4 w-4" aria-hidden="true" />
              <select
                value={lang}
                onChange={(e) => setLang(e.target.value)}
                aria-label={t('nav.language')}
                className="bg-transparent text-sm font-medium focus:outline-none"
              >
                {LANGUAGES.map(l => <option key={l.code} value={l.code} className="text-black">{l.label}</option>)}
              </select>
            </div>
            {getCitizen() && (
              <button onClick={logoutCitizen} className="rounded-lg px-3 py-1.5 text-sm font-medium hover:bg-white/10" title={t('nav.logout')}>
                {t('nav.logout')}
              </button>
            )}
            <AlertsButton />
            <NotificationBell />
            <button className="p-2 md:hidden" onClick={() => setMenuOpen(!menuOpen)} aria-label={t('nav.menu')}>
              {menuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>
        {menuOpen && (
          <div className="flex flex-col gap-1 bg-primary/95 px-4 pb-4 md:hidden">
            {NAV_ITEMS.map(item => (
              <Link
                key={item.path}
                to={item.path}
                onClick={() => setMenuOpen(false)}
                className={`flex items-center gap-2 rounded-lg px-4 py-3 text-sm font-medium ${
                  location.pathname === item.path ? 'bg-white/20' : 'hover:bg-white/10'
                }`}
              >
                <item.icon className="h-4 w-4" />
                {item.label}
              </Link>
            ))}
          </div>
        )}
      </nav>

      {/* Mobile bottom navigation */}
      <div className="fixed bottom-0 left-0 right-0 z-50 flex border-t border-border bg-card md:hidden">
        {NAV_ITEMS.slice(0, 6).map(item => (
          <Link
            key={item.path}
            to={item.path}
            className={`flex flex-1 flex-col items-center gap-1 py-3 text-[11px] transition-colors ${
              location.pathname === item.path ? 'text-primary' : 'text-muted-foreground'
            }`}
          >
            <item.icon className="h-5 w-5" />
            {item.label}
          </Link>
        ))}
      </div>
    </>
  );
}
