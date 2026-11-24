import { motion } from 'framer-motion';
import { MapPin, Clock, User } from 'lucide-react';
import { timeAgo } from '@/lib/dateUtils';
import EscalationTimer from '@/components/EscalationTimer';

const STATUS_CONFIG = {
  pending: { label: 'Pending', class: 'bg-gray-100 text-gray-600' },
  in_progress: { label: 'In Progress', class: 'bg-blue-100 text-blue-700' },
  resolved: { label: 'Resolved', class: 'bg-green-100 text-green-700' },
};

const CATEGORY_ICONS = { electrical: '⚡', roads: '🛣️', water: '💧', sanitation: '🧹', public_property: '🏛️', other: '📋' };

export default function ReportCard({ report, selected, onClick, priorityBadge }) {
  const statusCfg = STATUS_CONFIG[report.status] || STATUS_CONFIG.pending;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
      onClick={onClick}
      className={`cursor-pointer rounded-2xl border-2 bg-card p-4 transition-all hover:shadow-md ${selected ? 'border-primary shadow-md' : 'border-border'}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <span className="flex-shrink-0 text-2xl">{CATEGORY_ICONS[report.category] || '📋'}</span>
          <div className="min-w-0">
            <h4 className="truncate text-sm font-semibold leading-tight">{report.title}</h4>
            {report.description && <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{report.description}</p>}
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {report.location && (
                <span className="flex items-center gap-1 text-xs text-muted-foreground"><MapPin className="h-3 w-3" />{report.location}</span>
              )}
              {report.reporter_name && (
                <span className="flex items-center gap-1 text-xs text-muted-foreground"><User className="h-3 w-3" />{report.reporter_name}</span>
              )}
              <span className="flex items-center gap-1 text-xs text-muted-foreground">
                <Clock className="h-3 w-3" />
                {report.created_date ? timeAgo(report.created_date) : 'Unknown'}
              </span>
            </div>
          </div>
        </div>
        <div className="flex flex-shrink-0 flex-col items-end gap-2">
          <span className={`rounded-full border px-2 py-0.5 text-xs font-semibold ${priorityBadge[report.priority] || priorityBadge.medium}`}>
            {report.priority?.toUpperCase()}
          </span>
          <span className={`rounded-full px-2 py-0.5 text-xs ${statusCfg.class}`}>{statusCfg.label}</span>
          {report.status !== 'resolved' && (report.escalation_level || 0) > 0 && (
            <EscalationTimer report={report} compact />
          )}
        </div>
      </div>
    </motion.div>
  );
}
