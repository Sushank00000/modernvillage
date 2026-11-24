import { motion } from 'framer-motion';
import { AlertTriangle, CheckCircle, ShieldAlert, Info } from 'lucide-react';

const PRIORITY_CONFIG = {
  critical: { color: 'bg-red-50 border-red-300', badge: 'bg-red-500 text-white', icon: ShieldAlert, iconColor: 'text-red-500', label: '🚨 CRITICAL' },
  high: { color: 'bg-orange-50 border-orange-300', badge: 'bg-orange-500 text-white', icon: AlertTriangle, iconColor: 'text-orange-500', label: '⚠️ HIGH PRIORITY' },
  medium: { color: 'bg-yellow-50 border-yellow-200', badge: 'bg-yellow-500 text-white', icon: Info, iconColor: 'text-yellow-500', label: '⚡ MEDIUM' },
  low: { color: 'bg-green-50 border-green-200', badge: 'bg-green-500 text-white', icon: CheckCircle, iconColor: 'text-green-500', label: '✅ LOW' },
};

export default function PrecautionCard({ analysis }) {
  const cfg = PRIORITY_CONFIG[analysis?.priority] || PRIORITY_CONFIG.medium;
  const Icon = cfg.icon;

  return (
    <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className={`rounded-2xl border-2 p-6 text-slate-900 ${cfg.color}`}>
      <div className="mb-4 flex items-center gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white shadow-sm">
          <Icon className={`h-7 w-7 ${cfg.iconColor}`} />
        </div>
        <div>
          <span className={`inline-block rounded-full px-3 py-1 text-xs font-bold ${cfg.badge}`}>{cfg.label}</span>
          <p className="mt-1 text-sm text-slate-600">{analysis?.priority_reason}</p>
        </div>
      </div>

      <div className="mb-4 rounded-xl border bg-white p-4">
        <h3 className="mb-3 flex items-center gap-2 text-base font-semibold">
          <ShieldAlert className="h-5 w-5 text-primary" />
          Immediate Safety Precautions
          <span className="ml-auto text-xs text-slate-500">ಸುರಕ್ಷತಾ ಕ್ರಮಗಳು</span>
        </h3>
        <ul className="space-y-2">
          {analysis?.precautions?.map((p, i) => (
            <li key={i} className="flex items-start gap-3 text-sm">
              <span className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">{i + 1}</span>
              <span>{p}</span>
            </li>
          ))}
        </ul>
      </div>

      {analysis?.safe_message && (
        <div className="rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-800">✅ {analysis.safe_message}</div>
      )}

      <div className="mt-4 rounded-xl bg-white/60 p-3 text-center text-xs text-slate-600">
        ✅ Your report has been submitted to the Panchayat · ಪಂಚಾಯತ್‌ಗೆ ಸಲ್ಲಿಸಲಾಗಿದೆ
      </div>
    </motion.div>
  );
}
