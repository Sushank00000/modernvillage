import { useEffect, useState } from 'react';
import { TrendingUp, AlertCircle } from 'lucide-react';
import { parseServerDate } from '@/lib/dateUtils';

// Escalation deadlines in hours per priority. Must match runEscalationCheck in PanchayatDashboard.
const PRIORITY_DEADLINE_HOURS = { critical: 6, high: 24, medium: 72, low: 168 };
const LEVEL_LABELS = [
  { label: 'Panchayat member', color: 'text-green-700', bg: 'bg-green-100', ring: 'border-green-300' },
  { label: 'Manager', color: 'text-orange-700', bg: 'bg-orange-100', ring: 'border-orange-300' },
];

function formatRemaining(ms) {
  if (ms <= 0) return 'Overdue';
  const h = Math.floor(ms / 36e5);
  const m = Math.floor((ms % 36e5) / 6e4);
  if (h >= 24) return `${Math.floor(h / 24)}d ${h % 24}h left`;
  if (h > 0) return `${h}h ${m}m left`;
  return `${m}m left`;
}

// Live escalation countdown and tier view for one report.
export default function EscalationTimer({ report, compact = false }) {
  const [, setTick] = useState(0);

  // Re-render every minute so the countdown stays live.
  useEffect(() => {
    const id = setInterval(() => setTick(t => t + 1), 60000);
    return () => clearInterval(id);
  }, []);

  if (!report || report.status === 'resolved') return null;

  const deadline = PRIORITY_DEADLINE_HOURS[report.priority] || 72;
  const level = report.escalation_level || 0;
  const createdAt = parseServerDate(report.created_date).getTime();
  const hoursOld = (Date.now() - createdAt) / 36e5;

  const nextEscalationAt = deadline * (level + 1);
  const hoursUntilNext = nextEscalationAt - hoursOld;
  const progressPct = Math.min(100, Math.max(0, (hoursOld / nextEscalationAt) * 100));
  const isOverdue = hoursUntilNext <= 0 && level < 1;
  const isMaxed = level >= 1;

  const current = LEVEL_LABELS[level] || LEVEL_LABELS[0];

  if (compact) {
    return (
      <div className="flex items-center gap-1.5 text-[11px]">
        <span className={`rounded border px-1.5 py-0.5 font-medium ${current.bg} ${current.color} ${current.ring}`}>
          L{level}: {current.label}
        </span>
        {!isMaxed && (
          <span className={isOverdue ? 'font-semibold text-red-600' : 'text-muted-foreground'}>
            {isOverdue ? '⏰ overdue' : formatRemaining(hoursUntilNext * 36e5)}
          </span>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-2 rounded-xl border border-border p-3 text-xs">
      <div className="flex items-center justify-between">
        <p className="flex items-center gap-1.5 font-semibold">
          <TrendingUp className="h-3.5 w-3.5 text-primary" /> Escalation Tracker
        </p>
        <span className={`rounded-full border px-2 py-0.5 font-medium ${current.bg} ${current.color} ${current.ring}`}>
          Level {level}: {current.label}
        </span>
      </div>

      <div className="flex items-center gap-1">
        {LEVEL_LABELS.map((l, i) => (
          <div key={i} className="flex flex-1 items-center gap-1">
            <div className={`h-1.5 flex-1 rounded-full ${i <= level ? l.bg : 'bg-muted'}`} />
          </div>
        ))}
      </div>
      <div className="flex justify-between text-[10px] text-muted-foreground">
        {LEVEL_LABELS.map((l, i) => (
          <span key={i} className={i === level ? `${l.color} font-semibold` : ''}>{l.label}</span>
        ))}
      </div>

      {isMaxed ? (
        <p className="flex items-center gap-1.5 font-medium text-red-700">
          <AlertCircle className="h-3.5 w-3.5" /> Forwarded to a manager. Awaiting the manager's action.
        </p>
      ) : (
        <>
          <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
            <div
              className={`h-full rounded-full transition-all ${isOverdue ? 'bg-red-500' : progressPct > 75 ? 'bg-orange-500' : 'bg-primary'}`}
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <p className={isOverdue ? 'font-semibold text-red-600' : 'text-muted-foreground'}>
            {isOverdue
              ? `⏰ Overdue for escalation to ${LEVEL_LABELS[level + 1]?.label}. Auto-escalates on next dashboard load.`
              : `⏳ ${formatRemaining(hoursUntilNext * 36e5)} before escalation to ${LEVEL_LABELS[level + 1]?.label}`}
          </p>
        </>
      )}
    </div>
  );
}
