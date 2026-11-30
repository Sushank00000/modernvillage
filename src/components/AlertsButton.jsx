import { useState } from 'react';
import { Bell, BellRing } from 'lucide-react';
import { alertsSupported, enableAlerts } from '@/lib/push';
import { getCitizen } from '@/lib/citizenSession';

// Turns on phone alerts. A logged-in citizen's alerts are linked to their account,
// so they also get messages from the panchayat about their own reports.
function isOn() {
  try {
    if (localStorage.getItem('mv_alerts') !== 'on' || Notification.permission !== 'granted') return false;
    const citizen = getCitizen();
    // If logged in, the alert must be linked to this citizen; otherwise they tap once more.
    return !citizen || localStorage.getItem('mv_alerts_citizen') === citizen.id;
  } catch {
    return false;
  }
}

export default function AlertsButton() {
  const [on, setOn] = useState(isOn);
  const [msg, setMsg] = useState('');
  if (!alertsSupported()) return null;

  const turnOn = async () => {
    setMsg('');
    try {
      await enableAlerts();
      setOn(true);
      setMsg(getCitizen()
        ? 'Alerts are on for your account. You will hear about new problems and panchayat messages.'
        : 'Alerts are on. You will hear about new problems.');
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
        <button onClick={turnOn} className="flex items-center gap-1 rounded-lg bg-white/15 px-2 py-1 text-xs font-medium hover:bg-white/25" title="Get phone alerts">
          <Bell className="h-4 w-4" /> {getCitizen() ? 'Link my alerts' : 'Get alerts'}
        </button>
      )}
      {msg && <span className="hidden max-w-xs text-xs text-white/90 md:inline">{msg}</span>}
    </div>
  );
}
