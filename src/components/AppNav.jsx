import { Link, useLocation } from 'react-router-dom';
import { useState } from 'react';
import { Home, FileText, MessageSquare, Bell, BookOpen, Menu, X, MapPin, ClipboardList } from 'lucide-react';
import NotificationBell from '@/components/NotificationBell';
import { base44 } from '@/api/base44Client';
import { getCitizen, clearCitizen } from '@/lib/citizenSession';

const NAV_ITEMS = [
  { path: '/', label: 'Home', icon: Home },
  { path: '/report', label: 'Report', icon: FileText },
  { path: '/all-reports', label: 'Reports', icon: BookOpen },
  { path: '/my-reports', label: 'My Reports', icon: ClipboardList },
  { path: '/digipin-gallery', label: 'DIGIPIN', icon: MapPin },
  { path: '/chat', label: 'Chat', icon: MessageSquare },
  { path: '/schemes', label: 'Schemes', icon: Bell },
];

export default function AppNav() {
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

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
                className={`flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
                  location.pathname === item.path ? 'bg-white/20' : 'hover:bg-white/10'
                }`}
              >
                <item.icon className="h-4 w-4" />
                {item.label}
              </Link>
            ))}
          </div>
          <div className="flex items-center gap-1">
            {getCitizen() && (
              <button
                onClick={async () => {
                  try { await base44.citizen.logout(); } catch { /* already logged out on the server */ }
                  clearCitizen();
                  window.location.href = '/';
                }}
                className="rounded-lg px-3 py-1.5 text-sm font-medium hover:bg-white/10"
                title="Log out of your account"
              >
                Log out
              </button>
            )}
            <NotificationBell />
            <button className="p-2 md:hidden" onClick={() => setMenuOpen(!menuOpen)} aria-label="Menu">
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
        {NAV_ITEMS.map(item => (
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
