import { useState } from 'react';
import { Bell, BellRing } from 'lucide-react';
import { alertsSupported, enableAlerts } from '@/lib/push';

// Lets a person turn on phone alerts for new problem reports (one tap; the browser asks permission once).
export default function AlertsButton() {
  const [on, setOn] = useState(() => {
    try { return localStorage.getItem('mv_alerts') === 'on' && Notification.permission === 'granted'; } catch { return false; }
  });
  const [msg, setMsg] = useState('');
  if (!alertsSupported()) return null;

  const turnOn = async () => {
    setMsg('');
    try {
      await enableAlerts();
      setOn(true);
      setMsg('Alerts are on. You will be notified of new problems.');
    } catch (err) {
      setMsg(err.message);
    }
  };

  return (
    <div className="flex items-center gap-2">
      {on ? (
        <span className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-white/90" title="Phone alerts are on">
          <BellRing className="h-4 w-4" /> Alerts on
        </span>
      ) : (
        <button onClick={turnOn} className="flex items-center gap-1 rounded-lg bg-white/15 px-2 py-1 text-xs font-medium hover:bg-white/25" title="Get phone alerts for new problems">
          <Bell className="h-4 w-4" /> Get alerts
        </button>
      )}
      {msg && <span className="hidden max-w-xs text-xs text-white/90 md:inline">{msg}</span>}
    </div>
  );
}
