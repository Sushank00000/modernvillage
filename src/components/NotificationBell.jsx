import { useState, useEffect, useRef } from 'react';
import { Bell } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { formatDistanceToNow } from 'date-fns';
import { base44 } from '@/api/base44Client';

const CAT_ICONS = { electrical: '⚡', roads: '🛣️', water: '💧', sanitation: '🧹', public_property: '🏛️', other: '📋' };

export default function NotificationBell() {
  const [notifications, setNotifications] = useState([]);
  const [open, setOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const panelRef = useRef(null);

  // Live notifications for newly created reports (same browser / tab group).
  useEffect(() => {
    const unsubscribe = base44.entities.Report.subscribe((event) => {
      if (event.type === 'create') {
        const report = event.data;
        const notif = {
          id: report.id,
          title: report.title,
          category: report.category,
          location: report.location,
          time: new Date(),
        };
        setNotifications(prev => [notif, ...prev].slice(0, 20));
        setUnreadCount(prev => prev + 1);
      }
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const handleClick = (e) => {
      if (panelRef.current && !panelRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const handleOpen = () => {
    setOpen(prev => !prev);
    if (!open) setUnreadCount(0);
  };

  return (
    <div className="relative" ref={panelRef}>
      <button onClick={handleOpen} className="relative rounded-lg p-2 transition-colors hover:bg-white/10" aria-label="Notifications">
        <Bell className="h-5 w-5" />
        {unreadCount > 0 && (
          <span className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
            className="absolute right-0 top-12 z-50 w-80 overflow-hidden rounded-2xl border border-border bg-card text-foreground shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <span className="text-sm font-semibold">Live Notifications</span>
              {notifications.length > 0 && (
                <button onClick={() => setNotifications([])} className="text-xs text-muted-foreground hover:text-red-600">Clear all</button>
              )}
            </div>
            <div className="max-h-80 overflow-y-auto">
              {notifications.length === 0 ? (
                <div className="py-10 text-center text-sm text-muted-foreground">No new notifications</div>
              ) : (
                notifications.map((n, i) => (
                  <div key={i} className="border-b border-border/50 px-4 py-3 last:border-0 hover:bg-muted/40">
                    <div className="flex items-start gap-3">
                      <span className="text-xl">{CAT_ICONS[n.category] || '📋'}</span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{n.title}</p>
                        {n.location && <p className="text-xs text-muted-foreground">📍 {n.location}</p>}
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {formatDistanceToNow(new Date(n.time), { addSuffix: true })}
                        </p>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
